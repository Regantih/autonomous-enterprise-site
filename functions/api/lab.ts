import {
  LAB_FALLBACK_MODEL,
  LAB_MAX_CHARS,
  LAB_MIN_CHARS,
  LAB_PRIMARY_MODEL,
  LAB_RATE_MAX,
  LAB_SCHEMA,
  labCleanQuestion,
  labDropUngrounded,
  labFindingOut,
  labNormalize,
  labPageOut,
  labParse,
  labProblems,
  labSystemPrompt,
  labUserPrompt,
  type LabAnswer,
} from '../../lib/lab';
import { isRateLimited, isSameOrigin } from './request';

interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface Env {
  DB: D1Database;
  AI: AiBinding;
  RATE_LIMIT_SALT?: string;
  LAB_MODEL?: string;
}

type Ctx = { request: Request; env: Env };

export const LAB_MAX_BODY_BYTES = 8192;
export const LAB_TIMEOUT_MS = 25000;

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });
}

function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<T>((_, rej) => {
      t = setTimeout(() => rej(new Error('deadline')), ms);
    }),
  ]).finally(() => clearTimeout(t));
}

async function runModel(
  ai: AiBinding,
  model: string,
  messages: { role: string; content: string }[],
): Promise<unknown> {
  try {
    return await withDeadline(
      ai.run(model, {
        messages,
        max_tokens: 900,
        temperature: 0.2,
        response_format: { type: 'json_schema', json_schema: LAB_SCHEMA },
      }),
      LAB_TIMEOUT_MS,
    );
  } catch {
    if (model !== LAB_FALLBACK_MODEL) {
      return await withDeadline(
        ai.run(LAB_FALLBACK_MODEL, {
          messages,
          max_tokens: 900,
          temperature: 0.2,
        }),
        LAB_TIMEOUT_MS,
      );
    }
    throw new Error('model failed');
  }
}

async function labAsk(env: Env, q: string): Promise<{ answer: LabAnswer; model: string } | null> {
  const model = env.LAB_MODEL || LAB_PRIMARY_MODEL;
  let messages: { role: string; content: string }[] = [
    { role: 'system', content: labSystemPrompt() },
    { role: 'user', content: labUserPrompt(q) },
  ];
  let last: LabAnswer | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await runModel(env.AI, model, messages);
    const a = labNormalize(labParse(res));
    const problems = a
      ? labProblems(a)
      : ['Return one valid JSON object with the keys in_scope, answer, steps, findings and pages.'];
    if (a) last = a;
    if (!problems.length && a) return { answer: a, model };
    const rawResp =
      res && typeof res === 'object' && 'response' in (res as Record<string, unknown>)
        ? (res as Record<string, unknown>).response
        : {};
    messages = messages.concat([
      {
        role: 'assistant',
        content: typeof rawResp === 'string' ? rawResp : JSON.stringify(rawResp ?? {}),
      },
      {
        role: 'user',
        content: 'Fix these problems and return the full JSON object again: ' + problems.join(' '),
      },
    ]);
  }
  if (!last) return null;
  last = labDropUngrounded(last);
  if (!last.answer || (last.in_scope && !last.findings.length && !last.pages.length)) return null;
  return { answer: last, model };
}

export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  if (!isSameOrigin(request)) {
    return json(403, { ok: false, error: 'Requests must come from this site.' });
  }
  if (!env || !env.AI || !env.DB) {
    return json(503, { ok: false, error: 'The Lab is not ready yet. Please try again later.' });
  }
  if (Number(request.headers.get('content-length') ?? '0') > LAB_MAX_BODY_BYTES) {
    return json(413, { ok: false, error: 'Request too large.' });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return json(400, { ok: false, error: 'Bad request.' });
  }
  if (new TextEncoder().encode(raw).length > LAB_MAX_BODY_BYTES) {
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

  // Honeypot: real visitors never see this field. Pretend success, call nothing, store nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return json(200, { ok: true });
  }

  if (typeof body.question !== 'string') {
    return json(400, { ok: false, error: 'Please type a question.' });
  }
  const q = labCleanQuestion(body.question);
  if (q.length > LAB_MAX_CHARS) {
    return json(400, { ok: false, error: 'Your question is too long. Use 1,000 characters or fewer.' });
  }
  if (q.length < LAB_MIN_CHARS) {
    return json(400, { ok: false, error: 'Please type a full question.' });
  }
  const publish = body.publish === true;

  // Rate limit: 5 questions per hashed IP per rolling hour (1-hour expiry in rate_limits).
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const salt = env.RATE_LIMIT_SALT ?? 'autonomous-enterprise';
  try {
    if (
      await isRateLimited(env.DB, ip, salt, Date.now(), {
        bucket: 'lab',
        max: LAB_RATE_MAX,
      })
    ) {
      return json(
        429,
        { ok: false, error: 'You asked 5 questions in the last hour. Please try again later.' },
        { 'Retry-After': '3600' },
      );
    }
  } catch (err) {
    console.error('lab rate limit failed', err instanceof Error ? err.message : err);
    return json(503, { ok: false, error: 'The Lab is not ready yet. Please try again later.' });
  }

  let out: { answer: LabAnswer; model: string } | null = null;
  try {
    out = await labAsk(env, q);
  } catch (err) {
    console.error('lab model failed', err instanceof Error ? err.message : err);
    out = null;
  }
  if (!out) {
    return json(502, {
      ok: false,
      error: 'The Lab could not write a grounded answer. Please try again in a minute.',
    });
  }

  const a = out.answer;
  const findingsOut = a.findings.map(labFindingOut);
  const pagesOut = a.pages.map(labPageOut).filter((p): p is NonNullable<typeof p> => p !== null);

  // Privacy rule: do NOT store the question or answer at all unless the visitor ticked publish.
  let submitted = false;
  if (publish) {
    const id = crypto.randomUUID();
    const iso = new Date().toISOString();
    const citesPayload = { findings: a.findings, pages: a.pages };
    try {
      await env.DB.prepare(
        'INSERT INTO lab_posts (id, created_at, question, in_scope, answer, steps_json, cites_json, model, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, \'pending\')',
      )
        .bind(
          id,
          iso,
          q,
          a.in_scope ? 1 : 0,
          a.answer,
          JSON.stringify(a.steps),
          JSON.stringify(citesPayload),
          out.model,
        )
        .run();
      submitted = true;
    } catch (err) {
      console.error('lab publish insert failed', err instanceof Error ? err.message : err);
      return json(500, {
        ok: false,
        error: 'We answered your question, but could not submit it to the board. Please try again.',
      });
    }
  }

  return json(200, {
    ok: true,
    in_scope: a.in_scope,
    answer: a.answer,
    steps: a.steps,
    findings: findingsOut,
    pages: pagesOut,
    submitted,
  });
}

export async function onRequest(): Promise<Response> {
  return json(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'POST' });
}
