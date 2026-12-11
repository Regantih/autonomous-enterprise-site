import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM build script without types
import { build } from '../scripts/build.mjs';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');

const DELETE_LINE =
  'We delete your information after your conversation is over. If you ask for a report, we delete your email as soon as it is sent. Published Lab posts stay public only if you choose to publish them.';

beforeAll(() => {
  build();
});

describe('/findings/, /check/, /lab/ pages, migration, privacy, and nudge', () => {
  it('builds /findings/ with all 8 numbered findings and exact figures, with no banned names', () => {
    const h = readFileSync(join(DIST, 'findings', 'index.html'), 'utf8');
    for (const n of ['01', '02', '03', '04', '05', '06', '07', '08']) {
      expect(h).toContain(`Finding ${n}:`);
    }
    for (const slug of [
      'five-decisions',
      'autonomy-levels',
      'harness',
      'agents-decide',
      'weakest-link',
      'decision-in-a-task',
      'kill-switch',
      'whether-it-pays',
    ]) {
      expect(h).toContain(`id="${slug}"`);
    }
    // Spot-check key figures preserved verbatim
    expect(h).toContain('620');
    expect(h).toContain('93');
    expect(h).toContain('USD 520,000');
    expect(h).toContain('30%');
    expect(h).toContain('Alumnus of Harvard Business School');
    expect(h).not.toMatch(/\b(SAP|MIT|Hark|Apress|GoingVC)\b/);
  });

  it('builds /check/ and /lab/ with their scripts, styles, and no banned names', () => {
    const checkHtml = readFileSync(join(DIST, 'check', 'index.html'), 'utf8');
    expect(checkHtml).toContain('/assets/check.css');
    expect(checkHtml).toContain('/assets/check-data.js');
    expect(checkHtml).toContain('/assets/check-core.js');
    expect(checkHtml).toContain('/assets/check-ui.js');
    expect(checkHtml).toContain(DELETE_LINE);
    expect(checkHtml).not.toMatch(/\b(SAP|MIT|Hark|Apress|GoingVC)\b/);

    const labHtml = readFileSync(join(DIST, 'lab', 'index.html'), 'utf8');
    expect(labHtml).toContain('/assets/lab.css');
    expect(labHtml).toContain('/assets/lab-ui.js');
    expect(labHtml).toContain('id="lab-board"');
    expect(labHtml).not.toMatch(/\b(SAP|MIT|Hark|Apress|GoingVC)\b/);
  });

  it('shows the exact data-deletion line near every input and in the footer', () => {
    const files = [
      join(ROOT, 'src/partials/footer.html'),
      join(ROOT, 'src/pages/talk.html'),
      join(ROOT, 'src/pages/check.html'),
      join(ROOT, 'src/assets/check-ui.js'),
      join(ROOT, 'src/assets/lab-ui.js'),
      join(ROOT, 'src/assets/guide.js'),
      join(ROOT, 'src/assets/intake.js'),
    ];
    for (const f of files) {
      expect(readFileSync(f, 'utf8'), f).toContain(DELETE_LINE);
    }
  });

  it('speaking copy says in person anywhere or virtual and never Dallas-Fort Worth', () => {
    const knowledge = readFileSync(join(ROOT, 'content/agent-knowledge.md'), 'utf8');
    expect(knowledge).toContain('in person anywhere or virtual');
    expect(knowledge).not.toMatch(/Dallas[\u2013-]Fort Worth/);
  });

  it('migration 0003 creates report_requests, report_stats, and lab_posts without modifying existing tables', () => {
    const sql = readFileSync(join(ROOT, 'migrations/0003_check_and_lab.sql'), 'utf8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS report_requests');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS report_stats');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS lab_posts');
    expect(sql).not.toMatch(/ALTER TABLE\s+(requests|rate_limits)/i);
    expect(sql).not.toMatch(/DROP TABLE/i);
  });

  it('slide-in nudge fires once per session via sessionStorage after 40% scroll or 25s, never on /check/, respects reduced motion', () => {
    const css = readFileSync(join(ROOT, 'src/assets/styles.css'), 'utf8');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('.nudge { transform: none; transition: none; }');

    const src = readFileSync(join(ROOT, 'src/assets/site.js'), 'utf8');

    function runNudge(pathname: string, initialStore: Record<string, string> = {}) {
      const store = { ...initialStore };
      let appended: unknown[] = [];
      let scheduled: (() => void) | null = null;
      let scrollHandler: (() => void) | null = null;
      const doc = {
        documentElement: { classList: { add: () => {} }, clientWidth: 1200, scrollHeight: 2000 },
        body: { appendChild: (el: unknown) => { appended.push(el); } },
        activeElement: null,
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {},
        getElementById: () => null,
        createElement: () => ({
          className: '',
          innerHTML: '',
          setAttribute: () => {},
          classList: { add: () => {} },
          querySelector: () => ({ addEventListener: () => {} }),
          remove: () => {},
        }),
      };
      const win: Record<string, unknown> = {
        innerHeight: 600,
        pageYOffset: 0,
        document: doc,
        addEventListener: (t: string, f: () => void) => {
          if (t === 'scroll') scrollHandler = f;
        },
        removeEventListener: () => {},
        requestAnimationFrame: (f: () => void) => f(),
      };
      win.window = win;
      vm.runInNewContext(src, {
        window: win,
        document: doc,
        location: { pathname },
        navigator: {},
        sessionStorage: {
          getItem: (k: string) => (k in store ? store[k] : null),
          setItem: (k: string, v: string) => { store[k] = v; },
        },
        setTimeout: (f: () => void, ms?: number) => {
          if (ms === 25000) scheduled = f;
          return 1;
        },
        clearTimeout: () => {},
        WeakSet,
        URL,
      });
      return { appended, store, fireTimer: () => scheduled?.(), scrollTo: (y: number) => { win.pageYOffset = y; scrollHandler?.(); } };
    }

    // Never on /check/
    const onCheck = runNudge('/check/');
    onCheck.fireTimer();
    onCheck.scrollTo(1000);
    expect(onCheck.appended).toHaveLength(0);

    // Fires after 40% scroll (600 + 250 = 850 / 2000 = 42.5%) and records sessionStorage
    const onHome = runNudge('/');
    onHome.scrollTo(100); // 700 / 2000 = 35% -> not yet
    expect(onHome.appended).toHaveLength(0);
    onHome.scrollTo(250); // 850 / 2000 = 42.5% -> fires
    expect(onHome.appended).toHaveLength(1);
    expect(onHome.store['hle-nudge-v1']).toBe('1');

    // Does not fire again in the same session
    const secondPage = runNudge('/book/', onHome.store);
    secondPage.fireTimer();
    secondPage.scrollTo(1000);
    expect(secondPage.appended).toHaveLength(0);

    // Fires after 25s timer if user hasn't scrolled
    const onTimer = runNudge('/ideas/');
    expect(onTimer.appended).toHaveLength(0);
    onTimer.fireTimer();
    expect(onTimer.appended).toHaveLength(1);
  });
});
