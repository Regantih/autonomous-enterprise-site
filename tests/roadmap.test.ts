import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS build script
import { PAGES, SITE_URL, build } from '../scripts/build.mjs';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
type Page = { out: string; path: string; sitemap?: boolean };
const pages = PAGES as Page[];
const read = (out: string) => readFileSync(join(DIST, out), 'utf8');
const page = () => read('roadmap/index.html');
const main = () => page().split('<main')[1].split('</main>')[0];

beforeAll(() => {
  build();
});

describe('/roadmap: the roadmap as a transit map (Ch 26)', () => {
  it('is a sitemap page that loads its own CSS and JS only on /roadmap', () => {
    expect(pages.find((p) => p.out === 'roadmap/index.html')).toMatchObject({ path: '/roadmap/', sitemap: true });
    expect(read('sitemap.xml')).toContain(`<loc>${SITE_URL}/roadmap/</loc>`);
    expect(page()).toMatch(/<link rel="stylesheet" href="\/assets\/roadmap\.css\?v=[0-9a-f]{10}">/);
    expect(page()).toMatch(/<script src="\/assets\/roadmap\.js\?v=[0-9a-f]{10}" defer><\/script>/);
    for (const p of pages.filter((x) => x.out !== 'roadmap/index.html')) {
      expect(read(p.out), p.out).not.toContain('roadmap.js');
      expect(read(p.out), p.out).not.toContain('roadmap.css');
    }
  });

  it('opens with a hook and mounts the map with a panel, a legend and a motion toggle', () => {
    const m = main();
    expect(m).toContain('Your AI roadmap is a transit map. Agents ride last.');
    expect(m).toContain('<div class="rm-svg" id="rm-svg" data-roadmap>');
    expect(m).toContain('id="rm-panel" aria-live="polite"');
    expect(m).toContain('id="rm-motion" aria-pressed="false"');
    for (const k of ['Stop.', 'Interchange.', 'Work moving through.', 'Readiness rule.']) expect(m).toContain(`<b>${k}</b>`);
    expect(m).toContain('<noscript>');
  });

  it('lists five gates G0-G4, each with its decision, minimum evidence (Table 26.5) and a value, risk and drag reading (Table 26.6)', () => {
    const blocks = main().split('<article class="rm-gate"').slice(1).map((b) => b.split('</article>')[0]);
    expect(blocks).toHaveLength(5);
    const decisions = ['Commit to the 30-month plan', 'Release wave 1 cutover', 'Close Phase 2; release wave 2', 'Declare scale complete', 'Hand over'];
    const months = ['month 3', 'month 13', 'month 19', 'month 30', 'month 33'];
    blocks.forEach((b, i) => {
      expect(b).toContain(`id="gate-g${i}" data-gate="${i}"`);
      expect(b).toContain(`<span class="rm-gid">G${i}</span> ${decisions[i]}`);
      expect(b).toContain(months[i]);
      expect(b).toContain('Illustrative (Meridian)');
      expect(b).toContain('Minimum evidence <span class="rm-cite">Table 26.5</span>');
      expect(b).toContain('Flywheel reading <span class="rm-cite">Table 26.6</span>');
      for (const k of ['Value', 'Risk', 'Drag']) expect(b).toContain(`<dt>${k}</dt>`);
      expect((b.match(/<li>/g) ?? []).length).toBeGreaterThanOrEqual(3);
    });
  });

  it('draws four lines (change, agents, harness, data) with their cost lines, and every stop has a phase 0-4 and a cite', () => {
    const m = main();
    const lines = [...m.matchAll(/<div class="rm-line rm-line-(\w+)" data-line="\1" data-name="(\w+)" data-code="(\w)" data-funds="([^"]+)">/g)].map((x) => [x[1], x[4]]);
    expect(lines).toEqual([['change', 'C10'], ['agents', 'C7'], ['harness', 'C4, C8, C9, C11'], ['data', 'C2, C6']]);
    const stops = [...m.matchAll(/<li data-phase="(\d)"><b>([^<]+)<\/b> <span>([^<]+)<\/span> <cite>([^<]+)<\/cite><\/li>/g)];
    expect(stops.length).toBeGreaterThanOrEqual(20);
    for (const s of stops) {
      expect(+s[1]).toBeLessThanOrEqual(4);
      expect(s[2].length, s[2]).toBeLessThanOrEqual(34);
      expect(s[4]).toMatch(/^((?:&sect;|§)26\.\d\.\d|Table 26\.\d)$/);
    }
    for (const ph of [0, 1, 2, 3, 4]) expect(m).toContain(`data-phase="${ph}"`);
  });

  it('states both funding rules and the gate rules in the book’s words', () => {
    const m = main();
    expect(m).toContain('A layer&rsquo;s share grows only when the layer beneath it passes its readiness evidence at the gate.');
    expect(m).toContain('Change is never the line that absorbs an overrun.');
    expect(m).toContain('A gate is a decision, not a meeting: go, go with dated conditions, or stop.');
    expect(m).toContain('No gate passes on delivery milestones alone.');
    expect(m).toContain('&ldquo;A board that funds agents first and data second pays twice.&rdquo;');
  });

  it('adds no figures beyond the book and names no ERP product, price or other credit', () => {
    const m = main().replace(/<[^>]+>/g, ' ');
    expect(m).not.toMatch(/\b(ECC|EBS|S\/4HANA|Business Central|BizTalk|36 initiatives|230k|12x)\b/);
    expect(m).not.toMatch(/\$|USD|€/);
    expect(m).toContain('Hemanth Reganti, Alumnus of Harvard Business School');
    const nums = [...m.matchAll(/\b\d+(?:[.,]\d+)?%?/g)].map((x) => x[0]);
    const allowed = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '19', '20', '21', '25%', '26', '26.1', '26.2', '26.3', '26.4', '26.5', '26.6', '30', '31', '33', '93', '110', '129', '620', '2027', '2028', '2029']);
    for (const n of nums) expect(allowed.has(n), n).toBe(true);
  });

  it('is linked from /atlas (under the film) and /blueprints, and links to the film chapter', () => {
    expect(read('atlas/index.html')).toContain('<a href="/roadmap/">Explore the roadmap map</a>');
    expect(read('blueprints/index.html')).toContain('href="/roadmap/">Explore the roadmap map</a>');
    expect(main()).toContain('href="/atlas/#roadmap_v2"');
  });

  it('keeps the map script static: no network, storage or cookies, and honours reduced motion', () => {
    const js = read('assets/roadmap.js');
    expect(js).not.toMatch(/fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie|indexedDB/);
    expect(js).toContain('prefers-reduced-motion: reduce');
    expect(js).toContain('w < 640');
    expect(read('assets/roadmap.css')).toContain('prefers-reduced-motion');
  });
});
