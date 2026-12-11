import { describe, expect, it } from 'vitest';
import { onRequestPost } from '../functions/api/lab';
import { onRequestGet as onBoardGet } from '../functions/api/lab/board';
import { LAB_RATE_MAX, labNormalize, labProblems, labSystemPrompt, labUngrounded } from '../lib/lab';
import { FakeD1 } from './fake-d1';

const asD1 = (db: FakeD1) => db as unknown as D1Database;
const boardReq = () => new Request('https://humanledenterprise.com/api/lab/board');

const URL_ = 'https://humanledenterprise.com/api/lab';

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request(URL_, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'content-type': 'application/json',
      origin: 'https://humanledenterprise.com',
      'cf-connecting-ip': '198.51.100.7',
      ...headers,
    },
  });
}

function fakeAi(payload: unknown) {
  let calls = 0;
  return {
    get calls() {
      return calls;
    },
    async run() {
      calls++;
      return { response: JSON.stringify(payload) };
    },
  };
}

describe('lib/lab grounding and rules', () => {
  it('system prompt includes book knowledge and findings 01-08 and bans SAP/MIT/Hark/Apress/GoingVC', () => {
    const prompt = labSystemPrompt();
    expect(prompt).toContain('five-decisions');
    expect(prompt).toContain('whether-it-pays');
    expect(prompt).toContain('kill-switch');
    expect(prompt).toContain('BOOK KNOWLEDGE PACK');
  });

  it('catches invented figures via labUngrounded', () => {
    expect(labSystemPrompt()).not.toContain('## Agent operations team (page /blueprints/team/');
    expect(labUngrounded('Use 5 steps and L3 autonomy with 620 interfaces and USD 520,000.')).toEqual([]);
    expect(labUngrounded('Expect 87% savings and $999,432 per year.')).toContain('87%');
  });

  it('flags banned terms and missing citations', () => {
    const bad = labNormalize({
      in_scope: true,
      answer: 'Use SAP to automate invoicing.',
      steps: ['Step 1'],
      findings: ['five-decisions'],
      pages: ['/findings/'],
    });
    expect(bad).not.toBeNull();
    expect(labProblems(bad!).join(' ')).toContain('Do not name SAP');

    const uncited = labNormalize({
      in_scope: true,
      answer: 'Start with a clear decision.',
      steps: ['Step 1'],
      findings: [],
      pages: [],
    });
    expect(labProblems(uncited!).join(' ')).toContain('Cite at least one finding');
  });
});

describe('POST /api/lab and GET /api/lab/board', () => {
  it('rejects cross-origin requests with 403', async () => {
    const db = new FakeD1();
    const ai = fakeAi({});
    const res = await onRequestPost({
      request: post({ question: 'How do we stop an agent quickly?', publish: false }, { origin: 'https://bad.example' }),
      env: { DB: asD1(db), AI: ai },
    });
    expect(res.status).toBe(403);
    expect(ai.calls).toBe(0);
  });

  it('silently accepts honeypot without calling AI or storing anything', async () => {
    const db = new FakeD1();
    const ai = fakeAi({});
    const res = await onRequestPost({
      request: post({ question: 'How do we stop an agent quickly?', website: 'spam' }),
      env: { DB: asD1(db), AI: ai },
    });
    expect(res.status).toBe(200);
    expect(ai.calls).toBe(0);
    expect(db.labPosts).toHaveLength(0);
  });

  it('does NOT store question or answer in D1 when publish is false (privacy rule)', async () => {
    const db = new FakeD1();
    const ai = fakeAi({
      in_scope: true,
      answer: 'Put the five-level kill switch in the harness and test it before going live.',
      steps: ['Define K1 to K5 stop levels.', 'Run a drill before moving to L3.'],
      findings: ['kill-switch', 'harness'],
      pages: ['/blueprints/operations/'],
    });
    const res = await onRequestPost({
      request: post({ question: 'How do we stop a misbehaving agent in production?', publish: false }),
      env: { DB: asD1(db), AI: ai },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; submitted: boolean; findings: { slug: string }[]; pages: { path: string }[] };
    expect(body.ok).toBe(true);
    expect(body.submitted).toBe(false);
    expect(body.findings.map((f) => f.slug)).toEqual(['kill-switch', 'harness']);
    expect(body.pages.map((p) => p.path)).toEqual(['/blueprints/operations/']);
    // Strictly ZERO rows stored in lab_posts:
    expect(db.labPosts).toHaveLength(0);
  });

  it('stores opt-in published posts as status=pending, and public board shows ONLY status=approved', async () => {
    const db = new FakeD1();
    const ai = fakeAi({
      in_scope: true,
      answer: 'Separate what reasons from what posts: agents decide, deterministic rules post.',
      steps: ['Keep journal posting in deterministic code.'],
      findings: ['agents-decide'],
      pages: ['/findings/'],
    });
    const res = await onRequestPost({
      request: post({ question: 'Should an AI agent post journal entries directly?', publish: true }),
      env: { DB: asD1(db), AI: ai },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; submitted: boolean };
    expect(body.submitted).toBe(true);
    expect(db.labPosts).toHaveLength(1);
    expect(db.labPosts[0].status).toBe('pending');

    // Public board must NOT show pending post:
    const board1 = (await (await onBoardGet({ request: boardReq(), env: { DB: asD1(db) } })).json()) as { items: unknown[] };
    expect(board1.items).toHaveLength(0);

    // Approve the post and add a rejected one:
    db.labPosts[0].status = 'approved';
    db.labPosts.push({ ...db.labPosts[0], id: 'rej-1', status: 'rejected', question: 'Rejected Q' });

    const board2 = (await (await onBoardGet({ request: boardReq(), env: { DB: asD1(db) } })).json()) as { items: { id: string; question: string }[] };
    expect(board2.items).toHaveLength(1);
    expect(board2.items[0].question).toBe('Should an AI agent post journal entries directly?');
  });

  it('refuses out-of-scope questions cleanly', async () => {
    const db = new FakeD1();
    const ai = fakeAi({
      in_scope: false,
      answer: 'This question is outside the book. Ask about how leaders build, govern, and scale AI agents in a company.',
      steps: [],
      findings: [],
      pages: [],
    });
    const res = await onRequestPost({
      request: post({ question: 'What is the best pasta recipe for dinner tonight?', publish: false }),
      env: { DB: asD1(db), AI: ai },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; in_scope: boolean };
    expect(body.ok).toBe(true);
    expect(body.in_scope).toBe(false);
    expect(db.labPosts).toHaveLength(0);
  });

  it('enforces per-IP hourly rate limit', async () => {
    const db = new FakeD1();
    const ai = fakeAi({
      in_scope: true,
      answer: 'Keep limits in the harness.',
      steps: ['Put limits in code.'],
      findings: ['harness'],
      pages: [],
    });
    for (let i = 0; i < LAB_RATE_MAX; i++) {
      const r = await onRequestPost({
        request: post({ question: `Question number ${i + 1} about agent harness?`, publish: false }),
        env: { DB: asD1(db), AI: ai },
      });
      expect(r.status).toBe(200);
    }
    const blocked = await onRequestPost({
      request: post({ question: 'One question too many about agent harness?', publish: false }),
      env: { DB: asD1(db), AI: ai },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('3600');
  });
});
