import { describe, expect, it } from 'vitest';
import { onRequest, onRequestPost, REPORT_RATE_LIMIT } from '../functions/api/report';
import { buildReport, checkScore, markReportSentAndPurge } from '../lib/report';
import { FakeD1 } from './fake-d1';

const URL_ = 'https://humanledenterprise.com/api/report';

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request(URL_, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'content-type': 'application/json',
      origin: 'https://humanledenterprise.com',
      'cf-connecting-ip': '203.0.113.10',
      ...headers,
    },
  });
}

const VALID = {
  email: 'leader@example.com',
  first_name: 'Alex',
  company: 'Acme Corp',
  consent: true,
  answers: '22132121',
  website: '',
};

const asD1 = (db: FakeD1) => db as unknown as D1Database;

describe('POST /api/report', () => {
  it('rejects non-POST methods with 405', async () => {
    const res = await onRequest();
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('POST');
  });

  it('rejects cross-origin requests with 403', async () => {
    const db = new FakeD1();
    const res = await onRequestPost({ request: post(VALID, { origin: 'https://evil.example' }), env: { DB: asD1(db) } });
    expect(res.status).toBe(403);
    expect(db.reportRequests).toHaveLength(0);
  });

  it('silently accepts honeypot submissions without storing anything', async () => {
    const db = new FakeD1();
    const res = await onRequestPost({ request: post({ ...VALID, website: 'https://spam.example' }), env: { DB: asD1(db) } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(db.reportRequests).toHaveLength(0);
  });

  it('validates email, consent, and 8-digit answers', async () => {
    const db = new FakeD1();
    expect((await onRequestPost({ request: post({ ...VALID, email: 'bad' }), env: { DB: asD1(db) } })).status).toBe(400);
    expect((await onRequestPost({ request: post({ ...VALID, consent: false }), env: { DB: asD1(db) } })).status).toBe(400);
    expect((await onRequestPost({ request: post({ ...VALID, answers: '99999999' }), env: { DB: asD1(db) } })).status).toBe(400);
    expect(db.reportRequests).toHaveLength(0);
  });

  it('stores a pending row in report_requests when no sender is configured, and leaves existing tables untouched', async () => {
    const db = new FakeD1();
    const res = await onRequestPost({ request: post(VALID), env: { DB: asD1(db) } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, sent: false });
    expect(db.reportRequests).toHaveLength(1);
    expect(db.requests).toHaveLength(0);
    const row = db.reportRequests[0];
    expect(row.email).toBe('leader@example.com');
    expect(row.answers).toBe('22132121');
    expect(row.status).toBe('pending');
    expect(row.html).toContain('Hemanth Reganti');
    expect(row.html).toContain('Alumnus of Harvard Business School');
    expect(row.html).not.toMatch(/\b(SAP|MIT|Hark|Apress|GoingVC)\b/);
  });

  it('deletes email and report content immediately after email is sent and keeps only anonymous sent_count', async () => {
    const db = new FakeD1();
    let sentTo = '';
    const res = await onRequestPost({
      request: post(VALID),
      env: {
        DB: asD1(db),
        sendReportEmail: async (mail) => {
          sentTo = mail.to;
          return true;
        },
      },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, sent: true });
    expect(sentTo).toBe('leader@example.com');
    // Email & report content are deleted immediately after sending:
    expect(db.reportRequests).toHaveLength(0);
    // Only anonymous sent_count remains:
    expect(db.reportStats.sent_count).toBe(1);
  });

  it('markReportSentAndPurge removes the row and increments sent_count', async () => {
    const db = new FakeD1();
    await onRequestPost({ request: post(VALID), env: { DB: asD1(db) } });
    expect(db.reportRequests).toHaveLength(1);
    await markReportSentAndPurge(asD1(db), String(db.reportRequests[0].id));
    expect(db.reportRequests).toHaveLength(0);
    expect(db.reportStats.sent_count).toBe(1);
  });

  it('enforces 5 requests per IP per hour', async () => {
    const db = new FakeD1();
    for (let i = 0; i < REPORT_RATE_LIMIT; i++) {
      const r = await onRequestPost({ request: post(VALID), env: { DB: asD1(db) } });
      expect(r.status).toBe(200);
    }
    const blocked = await onRequestPost({ request: post(VALID), env: { DB: asD1(db) } });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('3600');
  });

  it('buildReport credits only Hemanth Reganti, Alumnus of Harvard Business School and links to humanledenterprise.com', () => {
    const r = checkScore([2, 2, 1, 3, 2, 1, 2, 1]);
    const out = buildReport(r, 'Sam', 'Contoso');
    expect(out.subject).toContain('Your agent readiness report:');
    expect(out.html).toContain('https://humanledenterprise.com/findings/#');
    expect(out.html).toContain('delete your email and report from our database as soon as this email is sent');
    expect(out.text).toContain('Alumnus of Harvard Business School');
    expect(out.html + out.text).not.toMatch(/\b(SAP|MIT|Hark|Apress|GoingVC)\b/);
  });
});
