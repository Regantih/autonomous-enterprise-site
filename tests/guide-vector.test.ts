import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  GUIDE_EMBED_MODEL,
  GUIDE_VECTOR_DIMENSIONS,
  GUIDE_VECTOR_INDEX,
  GUIDE_VECTOR_METRIC,
  buildIndexRecords,
  hybridMerge,
  makeGuideSearcher,
  passageVectorId,
  searchBookSemantic,
} from '../lib/guide-vector';
import { PASSAGES, runTool, searchBook } from '../lib/guide-tools';

describe('guide Vectorize helpers', () => {
  it('uses bge-base-en-v1.5 dimensions and cosine index name', () => {
    expect(GUIDE_EMBED_MODEL).toBe('@cf/baai/bge-base-en-v1.5');
    expect(GUIDE_VECTOR_DIMENSIONS).toBe(768);
    expect(GUIDE_VECTOR_METRIC).toBe('cosine');
    expect(GUIDE_VECTOR_INDEX).toBe('book-guide');
  });

  it('gives every passage a unique id that depends on its text, not its position', () => {
    expect(new Set(PASSAGES.map(passageVectorId)).size).toBe(PASSAGES.length);
    const p = PASSAGES[3];
    expect(passageVectorId({ ...p, id: 99 } as typeof p)).toBe(passageVectorId(p));
    expect(passageVectorId({ ...p, text: `${p.text} Edited.` })).not.toBe(passageVectorId(p));
  });

  it('the indexing script writes exactly the records the guide looks up', () => {
    const dir = mkdtempSync(join(tmpdir(), 'guide-index-'));
    const out = join(dir, 'v.ndjson');
    try {
      execFileSync(process.execPath, ['scripts/index-guide-vectors.mjs', '--dry-run', `--out=${out}`], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
      expect(readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l))).toEqual(buildIndexRecords());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ignores a vector left over from an older version of the pack', async () => {
    const ai = { run: vi.fn().mockResolvedValue({ data: [Array(GUIDE_VECTOR_DIMENSIONS).fill(0.01)] }) };
    const vectorize = { query: vi.fn().mockResolvedValue({ matches: [{ id: 'p-0000000000000000', score: 0.95 }] }) };
    const q = 'who solves the management problem';
    expect(await searchBookSemantic(q, { ai, vectorize })).toEqual(searchBook(q));
  });

  it('hybrid-merges semantic and keyword ranks without duplicates', () => {
    const kw = searchBook('trust tiers external agents', 4);
    const sem = [PASSAGES.find((p) => p.section.startsWith('Internal vs external'))!, ...kw.slice(0, 2)].filter(Boolean);
    const merged = hybridMerge(sem, kw, 4);
    expect(merged.length).toBeGreaterThan(0);
    expect(merged.length).toBeLessThanOrEqual(4);
    expect(new Set(merged.map((p) => p.id)).size).toBe(merged.length);
  });
});

describe('searchBookSemantic fallbacks', () => {
  it('falls back to keyword search when Vectorize is missing', async () => {
    const hits = await searchBookSemantic('who solves the management problem', { ai: null, vectorize: null });
    expect(hits[0].section).toBe('The management problem, answered');
  });

  it('falls back when Vectorize returns no matches above the score floor', async () => {
    const ai = {
      run: vi.fn().mockResolvedValue({ data: [Array(GUIDE_VECTOR_DIMENSIONS).fill(0.01)] }),
    };
    const vectorize = {
      query: vi.fn().mockResolvedValue({ matches: [{ id: passageVectorId(PASSAGES[0]), score: 0.05 }] }),
    };
    const hits = await searchBookSemantic('who solves the management problem', { ai, vectorize });
    expect(ai.run).toHaveBeenCalledWith(GUIDE_EMBED_MODEL, { text: ['who solves the management problem'] });
    expect(hits[0].section).toBe('The management problem, answered');
  });

  it('falls back when embed or query throws', async () => {
    const ai = { run: vi.fn().mockRejectedValue(new Error('capacity')) };
    const vectorize = { query: vi.fn() };
    const hits = await searchBookSemantic('autonomy is earned', { ai, vectorize });
    expect(hits.length).toBeGreaterThan(0);
    expect(vectorize.query).not.toHaveBeenCalled();
  });

  it('falls back when the embedding or the index never answers', async () => {
    const never = () => new Promise<never>(() => {});
    const ok = { run: vi.fn().mockResolvedValue({ data: [Array(GUIDE_VECTOR_DIMENSIONS).fill(0.01)] }) };
    const q = 'who solves the management problem';
    for (const [ai, vectorize] of [[{ run: never }, { query: vi.fn() }], [ok, { query: never }]] as const) {
      expect(await searchBookSemantic(q, { ai, vectorize, timeoutMs: 20 })).toEqual(searchBook(q));
    }
  });

  it('returns semantic hybrid hits when Vectorize matches well', async () => {
    const target = searchBook('trust tiers external agents', 1)[0];
    const ai = {
      run: vi.fn().mockResolvedValue({ data: [Array(GUIDE_VECTOR_DIMENSIONS).fill(0.02)] }),
    };
    const vectorize = {
      query: vi.fn().mockResolvedValue({
        matches: [
          { id: passageVectorId(target), score: 0.91 },
          { id: passageVectorId(PASSAGES[0]), score: 0.72 },
        ],
      }),
    };
    const hits = await searchBookSemantic('how do we trust outside agents', { ai, vectorize, k: 4 });
    expect(hits.some((h) => h.id === target.id)).toBe(true);
    expect(vectorize.query).toHaveBeenCalled();
  });

  it('makeGuideSearcher wires AI + VECTORIZE and still works without VECTORIZE', async () => {
    const withNone = makeGuideSearcher({});
    expect((await withNone('harness autonomy ceiling'))[0].text.length).toBeGreaterThan(20);

    const target = PASSAGES.find((p) => /kill switch/i.test(p.text)) ?? PASSAGES[3];
    const search = makeGuideSearcher({
      AI: { run: vi.fn().mockResolvedValue({ data: [Array(GUIDE_VECTOR_DIMENSIONS).fill(0.01)] }) },
      VECTORIZE: {
        query: vi.fn().mockResolvedValue({ matches: [{ id: passageVectorId(target), score: 0.88 }] }),
      },
    });
    const hits = await search('kill switch levels');
    expect(hits.some((h) => h.id === target.id)).toBe(true);
  });

  it('runTool uses an injected semantic searcher for non-team queries', async () => {
    const custom = PASSAGES.filter((p) => p.section.startsWith('Glossary')).slice(0, 2);
    const r = await runTool(
      { name: 'search_book', args: { query: 'what is a harness' } },
      '',
      { searchBook: async () => custom },
    );
    expect(r.forModel).toContain('Glossary');
    expect(r.cites?.length).toBeGreaterThan(0);
  });
});
