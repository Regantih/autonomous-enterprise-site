import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM build script without types
import { build } from '../scripts/build.mjs';
import { checkDecode as tsCheckDecode, checkScore as tsCheckScore } from '../lib/report';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');

function loadCheckCore() {
  build();
  const dataSrc = readFileSync(join(DIST, 'assets', 'check-data.js'), 'utf8');
  const coreSrc = readFileSync(join(ROOT, 'src', 'assets', 'check-core.js'), 'utf8');
  const ctx: Record<string, unknown> = {};
  vm.runInNewContext(
    `${dataSrc}\n${coreSrc}\nthis.CHECK = CHECK; this.checkDecode = checkDecode; this.checkScore = checkScore; this.GAP_PRIORITY = GAP_PRIORITY;`,
    ctx,
  );
  return ctx as {
    CHECK: { decisions: unknown[] };
    checkDecode: (s: unknown) => number[] | null;
    checkScore: (a: number[]) => {
      answers: string;
      stated: number;
      ceiling: number;
      level: number;
      levelInfo: [string, string, string];
      decisions: { key: string; pct: number }[];
      gap: { key: string } | null;
      gapQuestion: string;
      finding: { slug: string; head: string };
      steps: string[];
      note: string;
    };
  };
}

const { checkDecode, checkScore, CHECK } = loadCheckCore();

describe('checkDecode (ported from ae-ideas-site/tests/check-core.test.mjs)', () => {
  it('decodes valid 8-digit answer strings', () => {
    expect(Array.from(checkDecode('00000000')!)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(Array.from(checkDecode('53333333')!)).toEqual([5, 3, 3, 3, 3, 3, 3, 3]);
    expect(Array.from(checkDecode('22132121')!)).toEqual([2, 2, 1, 3, 2, 1, 2, 1]);
  });

  it('rejects non-strings, wrong lengths, and out-of-range digits', () => {
    const invalid = [
      null,
      undefined,
      22132121,
      {},
      [],
      '',
      '0000000',
      '000000000',
      '60000000',
      '90000000',
      '04000000',
      '00000004',
      '00000005',
      'a0000000',
      '-1000000',
      ' 00000000',
      '00000000 ',
    ];
    for (const bad of invalid) {
      expect(checkDecode(bad), JSON.stringify(bad)).toBeNull();
      expect(tsCheckDecode(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('checkScore (ported from ae-ideas-site/tests/check-core.test.mjs)', () => {
  it('handles all-zero answers (L0 stated, L1 ceiling)', () => {
    const r = checkScore([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(r.answers).toBe('00000000');
    expect(r.stated).toBe(0);
    expect(r.ceiling).toBe(1);
    expect(r.level).toBe(0);
    expect(r.levelInfo[0]).toBe('L0');
    expect(r.decisions.map((d) => [d.key, d.pct])).toEqual([
      ['where', 0],
      ['trust', 0],
      ['who', 0],
      ['stop', 0],
      ['pays', 0],
    ]);
    expect(r.gap?.key).toBe('stop');
    expect(r.gapQuestion).toBe('stop');
    expect(r.finding.slug).toBe('kill-switch');
    expect(r.note).toMatch(/have not put agents into real work yet.*support L1/);
  });

  it('caps L5 stated answers at L4 ceiling and appends L5 boundary note', () => {
    const r = checkScore([5, 3, 3, 3, 3, 3, 3, 3]);
    expect(r.stated).toBe(5);
    expect(r.ceiling).toBe(4);
    expect(r.level).toBe(4);
    expect(r.levelInfo[0]).toBe('L4');
    expect(r.gap).toBeNull();
    expect(r.gapQuestion).toBe('none');
    expect(r.finding.slug).toBe('autonomy-levels');
    expect(r.decisions.every((d) => d.pct === 100)).toBe(true);
    expect(r.note).toMatch(/works at L5, but your controls support L4/);
    expect(r.note).toMatch(/L5 as a boundary, not a target/);
  });

  it('reports matching controls when stated equals ceiling (L1..L4)', () => {
    const r = checkScore([4, 3, 3, 3, 3, 3, 3, 3]);
    expect(r.stated).toBe(4);
    expect(r.ceiling).toBe(4);
    expect(r.level).toBe(4);
    expect(r.note).toBe('Your controls match the level your agents work at today.');
    expect(r.gap).toBeNull();
  });

  it('reports headroom when stated is below ceiling', () => {
    const r = checkScore([1, 3, 3, 3, 3, 3, 3, 3]);
    expect(r.stated).toBe(1);
    expect(r.ceiling).toBe(4);
    expect(r.level).toBe(1);
    expect(r.note).toMatch(/would support L4\. Move up one level at a time/);
  });

  it('enforces average-score ceiling thresholds (0.75, 1.5, 2.25)', () => {
    expect(checkScore([4, 0, 0, 1, 1, 1, 1, 1]).ceiling).toBe(1);
    expect(checkScore([4, 1, 0, 1, 1, 1, 1, 1]).ceiling).toBe(2);
    expect(checkScore([4, 0, 0, 2, 2, 2, 2, 2]).ceiling).toBe(2);
    expect(checkScore([4, 1, 0, 2, 2, 2, 2, 2]).ceiling).toBe(3);
    expect(checkScore([4, 0, 0, 3, 3, 3, 3, 3]).ceiling).toBe(3);
    expect(checkScore([4, 1, 0, 3, 3, 3, 3, 3]).ceiling).toBe(4);
  });

  it('caps ceiling at 1 + min(limits, owner, money, stop)', () => {
    expect(checkScore([4, 3, 3, 0, 3, 3, 3, 3]).ceiling).toBe(1);
    expect(checkScore([4, 3, 3, 3, 0, 3, 3, 3]).ceiling).toBe(1);
    expect(checkScore([4, 3, 3, 3, 3, 0, 3, 3]).ceiling).toBe(1);
    expect(checkScore([4, 3, 3, 3, 3, 3, 0, 3]).ceiling).toBe(1);

    expect(checkScore([4, 0, 3, 3, 3, 3, 3, 3]).ceiling).toBe(4);
    expect(checkScore([4, 3, 0, 3, 3, 3, 3, 3]).ceiling).toBe(4);
    expect(checkScore([4, 3, 3, 3, 3, 3, 3, 0]).ceiling).toBe(4);
  });

  it('breaks biggest-gap ties in order: stop > trust > who > where > pays', () => {
    expect(checkScore([2, 0, 0, 0, 0, 0, 0, 0]).gap?.key).toBe('stop');
    expect(checkScore([2, 0, 0, 0, 0, 0, 3, 0]).gap?.key).toBe('trust');
    expect(checkScore([2, 0, 0, 3, 0, 0, 3, 0]).gap?.key).toBe('who');
    expect(checkScore([2, 0, 0, 3, 3, 3, 3, 0]).gap?.key).toBe('where');
    expect(checkScore([2, 3, 3, 3, 3, 3, 3, 0]).gap?.key).toBe('pays');
  });

  it('picks the weakest question within multi-question decisions and links its finding', () => {
    const rData = checkScore([2, 2, 1, 3, 3, 3, 3, 3]);
    expect(rData.gap?.key).toBe('where');
    expect(rData.gapQuestion).toBe('data');
    expect(rData.finding.slug).toBe('weakest-link');

    const rUnitTie = checkScore([2, 1, 1, 3, 3, 3, 3, 3]);
    expect(rUnitTie.gapQuestion).toBe('unit');
    expect(rUnitTie.finding.slug).toBe('decision-in-a-task');

    const rMoney = checkScore([2, 3, 3, 3, 2, 1, 3, 3]);
    expect(rMoney.gap?.key).toBe('who');
    expect(rMoney.gapQuestion).toBe('money');
    expect(rMoney.finding.slug).toBe('agents-decide');
  });

  it('matches server-side lib/report.ts checkScore on every sample', () => {
    const samples = ['00000000', '22132121', '31201201', '53333333', '43333330'];
    for (const code of samples) {
      const a = checkDecode(code)!;
      const browser = checkScore(a);
      const server = tsCheckScore(a);
      expect(browser.decisions.length).toBe(CHECK.decisions.length);
      expect(server.level).toBe(browser.level);
      expect(server.ceiling).toBe(browser.ceiling);
      expect(server.gapQuestion).toBe(browser.gapQuestion);
      expect(server.finding.slug).toBe(browser.finding.slug);
      expect(server.note).toBe(browser.note);
      expect(server.decisions.map((d) => d.pct)).toEqual(browser.decisions.map((d) => d.pct));
    }
  });
});
