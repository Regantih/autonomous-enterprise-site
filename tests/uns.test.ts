import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS build script
import { build } from '../scripts/build.mjs';
import { graphIntent, searchBook, unsIntent } from '../lib/guide-tools';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const src = (p: string) => readFileSync(join(ROOT, 'src', p), 'utf8');
const ctx: { window: Record<string, unknown> } = { window: {} };
vm.createContext(ctx);
vm.runInContext(src('assets/uns-core.js'), ctx);
const U: Any = (ctx.window.AE as Any).uns;
const Q = 'Why is Test stand 3 slow, and what does it affect?';
const LOOP_B = { s: 'stand3', r: 'taps_into', t: 'loopB' };

beforeAll(() => {
  build();
});

describe('namespace and knowledge graph data', () => {
  it('builds one namespace tree with paths, and every typed edge joins known nodes with a known relation', () => {
    expect(U.byId.stand3.path).toBe('meridian/monterrey/test/stand-3');
    expect(U.byId.so20417.path).toBe('erp/so-20417');
    expect(U.inNamespace('so20417')).toBe(false);
    for (const e of U.data.edges) {
      expect(U.byId[e.s], e.s).toBeTruthy();
      expect(U.byId[e.t], e.t).toBeTruthy();
      expect(U.REL[e.r], e.r).toBeTruthy();
    }
    for (const n of U.data.nodes) for (const t of n.tags || []) {
      expect(t.ts, `${n.id}/${t.n}`).toMatch(/^2026-12-04T\d\d:\d\d:\d\d-06:00$/);
      expect(t.l).toBeTruthy();
    }
    const rows = U.order();
    expect(new Set(rows).size).toBe(U.data.nodes.length);
  });

  it('does not contain the edge the stand 3 inlet reading names, so the agent has something to propose', () => {
    expect(U.data.edges.some((e: Any) => e.s === 'stand3' && e.t === 'loopB')).toBe(false);
  });
});

describe('graph-first walk (computed, not scripted)', () => {
  it('finds the asset, stays local to it, and proposes the missing edge instead of following it', () => {
    const r = U.walk(Q);
    expect(r.target).toBe('stand3');
    expect(r.local).toBe(true);
    expect(r.proposals).toEqual([expect.objectContaining(LOOP_B)]);
    expect(r.visited).not.toContain('loopB');
    expect(r.visited).not.toContain('chiller2');
    expect(r.rootCause).toBeNull();
    expect(r.reads.length).toBeLessThan(U.totalTopics);
    expect(r.answer.join(' ')).toMatch(/at risk/);
  });

  it('follows an edge once a person approves it and finds the degraded chiller with its open work order', () => {
    const r = U.walk(Q, { approved: [LOOP_B] });
    expect(r.rootCause).toBe('chiller2');
    expect(r.chain).toEqual(['stand3', 'loopB', 'chiller2']);
    expect(r.context.map((c: Any) => c.id)).toContain('WO-5531');
    expect(r.affected.map((a: Any) => a.id)).toEqual(expect.arrayContaining(['packout', 'so20417', 'line1', 'cnc2']));
    expect(r.followed.some((e: Any) => e.origin === 'approved')).toBe(true);
    expect(r.proposals).toEqual([]);
  });

  it('computes order risk from the ERP record and the pack-out rate', () => {
    const r = U.walk(Q);
    const so = r.affected.find((a: Any) => a.id === 'so20417');
    expect(so.risk).toBe(true);
    expect(r.answer.join(' ')).toContain('90 pumps still to ship, due in 4 h');
    expect(r.answer.join(' ')).toContain('4.7 h');
  });

  it('changes its answer when the data changes, proving the walk reads the graph', () => {
    const chiller = U.byId.chiller2;
    const saved = chiller.tags.map((t: Any) => t.v);
    chiller.tags.find((t: Any) => t.n === 'state').v = 'RUNNING';
    chiller.tags.find((t: Any) => t.n === 'capacity_pct').v = 95;
    try {
      const r = U.walk(Q, { approved: [LOOP_B] });
      expect(r.rootCause).toBe('loopB');
    } finally {
      chiller.tags.forEach((t: Any, i: number) => { t.v = saved[i]; });
    }
  });

  it('refuses reads outside its scope and says so', () => {
    const r = U.walk(Q, { scope: ['test', 'shipping', 'erp'], approved: [LOOP_B] });
    expect(r.denied.map((d: Any) => d.id)).toEqual(expect.arrayContaining(['loopA', 'loopB']));
    expect(r.visited).not.toContain('loopB');
    expect(r.rootCause).toBeNull();
    expect(r.answer.join(' ')).toMatch(/outside this agent.s scope/);
  });

  it('skips uncertain-quality readings and treats a backlog as an effect, pointing downstream for its cause', () => {
    const r = U.walk(Q, { approved: [LOOP_B] });
    expect(r.uncertain.map((u: Any) => u.topic)).toContain('meridian/monterrey/utilities/chiller-2/compressor_temp_c');
    const line = U.walk('Why is Assembly line 1 slow?');
    expect(line.rootCause).toBe('stand3');
  });

  it('answers each preset question and handles an unknown asset', () => {
    for (const q of U.questions) expect(U.walk(q).target, q).toBeTruthy();
    expect(U.walk('What about the weather?').target).toBeNull();
  });
});

describe('page and guide wiring', () => {
  const page = readFileSync(join(ROOT, 'dist', 'blueprints', 'graphs', 'index.html'), 'utf8');
  it('adds the section with credit, illustrative label, no-JS fallback and its own assets', () => {
    expect(page).toContain('id="uns"');
    expect(page).toContain('From namespace to knowledge graph');
    expect(page).toContain('Walker Reynolds');
    expect(page).toContain('December 3, 2026');
    expect(page).toMatch(/demo ran on simulated data/);
    expect(page).toMatch(/illustrative fixed snapshot/);
    expect(page).toContain('<div data-uns></div>');
    expect(page).toMatch(/<script src="\/assets\/uns-core\.js\?v=[0-9a-f]{10}" defer><\/script>/);
    expect(page).toMatch(/<script src="\/assets\/uns\.js\?v=[0-9a-f]{10}" defer><\/script>/);
    expect(page).not.toMatch(/SteelCo|Hark/i);
    expect(page.split('<noscript>').length).toBeGreaterThan(1);
  });
  it('makes no network call from the explainer', () => {
    for (const f of ['assets/uns-core.js', 'assets/uns.js']) expect(src(f)).not.toMatch(/fetch\(|XMLHttpRequest|localStorage|sessionStorage/);
  });
  it('teaches the guide the namespace material and keeps it off the sample payables graph', () => {
    expect(unsIntent('What is a unified namespace?')).toBe(true);
    expect(graphIntent('How does a knowledge graph contain the unified namespace?')).toBe(false);
    expect(graphIntent('Which supplier is riskiest in the sample data?')).toBe(true);
    const hits = searchBook('unified namespace typed edges graph-first agent');
    expect(hits.some((h) => /unified namespace|UNS/.test(h.text))).toBe(true);
    expect(hits[0].cites.length).toBeGreaterThan(0);
  });
});
