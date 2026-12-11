import {
  CONSENT_TEXT,
  buildReport,
  checkDecode,
  checkScore,
  markReportSentAndPurge,
} from '../../lib/report';
import { isRateLimited, isSameOrigin } from './request';

export interface ReportEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface Env {
  DB: D1Database;
  RATE_LIMIT_SALT?: string;
  RESEND_API_KEY?: string;
  REPORT_FROM_EMAIL?: string;
  /** Optional delivery hook (primarily for tests or custom mailers). */
  sendReportEmail?: (mail: ReportEmailPayload) => Promise<boolean>;
}

type Ctx = { request: Request; env: Env };

export const REPORT_MAX_BODY_BYTES = 4096;
export const REPORT_RATE_LIMIT = 5;

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });
}

function clean(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  return s.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

async function sendViaResend(
  apiKey: string,
  from: string,
  mail: ReportEmailPayload,
): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
  });
  return res.ok;
}

export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  if (!isSameOrigin(request)) {
    return json(403, { ok: false, error: 'Requests must come from this site.' });
  }
  if (!env || !env.DB) {
    return json(503, { ok: false, error: 'The report service is not ready yet. Please try again later.' });
  }
  if (Number(request.headers.get('content-length') ?? '0') > REPORT_MAX_BODY_BYTES) {
    return json(413, { ok: false, error: 'Request too large.' });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return json(400, { ok: false, error: 'Bad request.' });
  }
  if (new TextEncoder().encode(raw).length > REPORT_MAX_BODY_BYTES) {
    return json(413, { ok: false, error: 'Request too large.' });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json(400, { ok: false, error: 'Bad request.' });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { ok: false, error: 'Bad request.' });
  }

  // Honeypot: real visitors never see this field. Pretend success, store nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return json(200, { ok: true });
  }

  const email = clean(body.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) || email.length < 6) {
    return json(400, { ok: false, error: 'Please enter a valid email address.' });
  }
  if (body.consent !== true) {
    return json(400, { ok: false, error: 'Please tick the consent box.' });
  }
  const answers = checkDecode(body.answers);
  if (!answers) {
    return json(400, { ok: false, error: 'Your answers are missing. Please take the check again.' });
  }
  const firstName = clean(body.first_name, 60);
  const company = clean(body.company, 100);

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const salt = env.RATE_LIMIT_SALT ?? 'autonomous-enterprise';

  try {
    if (
      await isRateLimited(env.DB, ip, salt, Date.now(), {
        bucket: 'report',
        max: REPORT_RATE_LIMIT,
      })
    ) {
      return json(
        429,
        { ok: false, error: 'Too many requests from your network. Please try again in an hour.' },
        { 'Retry-After': '3600' },
      );
    }

    const r = checkScore(answers);
    const mail = buildReport(r, firstName, company);
    const iso = new Date().toISOString();
    const id = crypto.randomUUID();
    const scores: Record<string, number> = {};
    r.decisions.forEach((d) => {
      scores[d.key] = d.pct;
    });

    await env.DB.prepare(
      'INSERT INTO report_requests (id, created_at, email, first_name, company, answers, level, scores_json, biggest_gap, subject, html, text, consent_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        id,
        iso,
        email,
        firstName || null,
        company || null,
        r.answers,
        r.levelInfo[0],
        JSON.stringify(scores),
        r.gap ? r.gap.key : 'none',
        mail.subject,
        mail.html,
        mail.text,
        CONSENT_TEXT,
      )
      .run();

    // If an email sender is configured, send immediately and delete email + report content right away,
    // leaving only the anonymous sent count in report_stats.
    let delivered = false;
    if (typeof env.sendReportEmail === 'function') {
      try {
        delivered = await env.sendReportEmail({
          to: email,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        });
      } catch (err) {
        console.error('report email send failed', err instanceof Error ? err.message : err);
      }
    } else if (env.RESEND_API_KEY && env.REPORT_FROM_EMAIL) {
      try {
        delivered = await sendViaResend(env.RESEND_API_KEY, env.REPORT_FROM_EMAIL, {
          to: email,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        });
      } catch (err) {
        console.error('resend email send failed', err instanceof Error ? err.message : err);
      }
    }

    if (delivered) {
      await markReportSentAndPurge(env.DB, id);
    }

    return json(200, { ok: true, sent: delivered });
  } catch (err) {
    console.error('report request failed', err instanceof Error ? err.message : err);
    return json(500, { ok: false, error: 'Something went wrong. Please try again in a minute.' });
  }
}

export async function onRequest(): Promise<Response> {
  return json(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'POST' });
}
