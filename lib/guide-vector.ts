import { extractEmbeddings } from './deep';
import { PASSAGES, searchBook, type Passage } from './guide-tools';

/**
 * Semantic retrieval for "Talk to the book": Workers AI embeddings + Cloudflare Vectorize,
 * with keyword search as the always-available fallback (local dev, missing binding, empty hits).
 *
 * Index: book-guide (768 dims, cosine) — matches @cf/baai/bge-base-en-v1.5.
 * Vector ids are "p-{passageId}" so query hits map back to PASSAGES without storing full text.
 */

export const GUIDE_EMBED_MODEL = '@cf/baai/bge-base-en-v1.5';
export const GUIDE_VECTOR_DIMENSIONS = 768;
export const GUIDE_VECTOR_METRIC = 'cosine' as const;
export const GUIDE_VECTOR_INDEX = 'book-guide';
/** Cosine similarity floor; below this we treat Vectorize as a miss and fall back. */
export const GUIDE_VECTOR_MIN_SCORE = 0.35;
export const GUIDE_VECTOR_TOP_K = 8;
export const GUIDE_SEARCH_K = 4;
/** Time allowed for the embedding and the index query together; past it the guide uses keyword search. */
export const GUIDE_VECTOR_TIMEOUT_MS = 4000;

export interface AiEmbedBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

/** Minimal Vectorize surface used by the guide (binding may be absent in local/tests). */
export interface GuideVectorize {
  query(
    vector: number[],
    options?: {
      topK?: number;
      returnMetadata?: boolean | 'none' | 'indexed' | 'all';
    },
  ): Promise<{ matches: Array<{ id: string; score: number; metadata?: Record<string, unknown> }> }>;
}

export function passageVectorId(id: number): string {
  return `p-${id}`;
}

export function passageIdFromVectorId(id: string): number | null {
  const m = /^p-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

/** Text embedded for a passage: section heading plus body. */
export function passageEmbedText(p: Passage): string {
  return `${p.section}: ${p.text}`.slice(0, 2000);
}

/** Metadata stored on each Vectorize vector (ids map back to PASSAGES for full text). */
export function passageMetadata(p: Passage): Record<string, string | number | string[]> {
  return {
    passageId: p.id,
    section: p.section.slice(0, 200),
    cites: p.cites.slice(0, 8),
    preview: p.text.slice(0, 400),
  };
}

/** Records ready for Vectorize upsert once embeddings are attached. */
export function buildIndexRecords(passages: Passage[] = PASSAGES): Array<{
  id: string;
  text: string;
  metadata: Record<string, string | number | string[]>;
}> {
  return passages.map((p) => ({
    id: passageVectorId(p.id),
    text: passageEmbedText(p),
    metadata: passageMetadata(p),
  }));
}

export async function embedTexts(ai: AiEmbedBinding, texts: string[]): Promise<number[][]> {
  if (!texts.length) return [];
  const res = await ai.run(GUIDE_EMBED_MODEL, { text: texts });
  const embs = extractEmbeddings(res);
  if (embs.length !== texts.length) {
    throw new Error(`embedding count mismatch: got ${embs.length}, expected ${texts.length}`);
  }
  return embs;
}

/**
 * Reciprocal-rank fusion of semantic and keyword rankings. Prefer passages that appear in both.
 */
export function hybridMerge(semantic: Passage[], keyword: Passage[], k = GUIDE_SEARCH_K): Passage[] {
  const scores = new Map<number, number>();
  const add = (list: Passage[], weight: number) => {
    list.forEach((p, i) => {
      scores.set(p.id, (scores.get(p.id) ?? 0) + weight / (60 + i));
    });
  };
  add(semantic, 1.2);
  add(keyword, 1);
  const byId = new Map(PASSAGES.map((p) => [p.id, p]));
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, k)
    .map(([id]) => byId.get(id))
    .filter((p): p is Passage => !!p);
}

function passagesFromMatches(
  matches: Array<{ id: string; score: number }>,
  minScore: number,
): Passage[] {
  const byId = new Map(PASSAGES.map((p) => [p.id, p]));
  const out: Passage[] = [];
  for (const m of matches) {
    if (m.score < minScore) continue;
    const pid = passageIdFromVectorId(m.id);
    if (pid === null) continue;
    const p = byId.get(pid);
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<T>((_, rej) => { t = setTimeout(() => rej(new Error('deadline')), ms); })]).finally(() => clearTimeout(t));
}

/**
 * Semantic top-k via Vectorize, hybrid-merged with keyword search.
 * Never throws: any missing binding, embed failure, timeout, empty index, or low scores → keyword-only.
 */
export async function searchBookSemantic(
  query: string,
  opts: {
    ai?: AiEmbedBinding | null;
    vectorize?: GuideVectorize | null;
    k?: number;
    topK?: number;
    minScore?: number;
    timeoutMs?: number;
  } = {},
): Promise<Passage[]> {
  const k = opts.k ?? GUIDE_SEARCH_K;
  const keyword = () => searchBook(query, k);
  const ai = opts.ai;
  const vectorize = opts.vectorize;
  if (!ai || !vectorize || !query.trim()) return keyword();

  try {
    const lookup = async () => {
      const [qVec] = await embedTexts(ai, [query.slice(0, 500)]);
      return vectorize.query(qVec, { topK: opts.topK ?? GUIDE_VECTOR_TOP_K, returnMetadata: 'none' });
    };
    const result = await withDeadline(lookup(), opts.timeoutMs ?? GUIDE_VECTOR_TIMEOUT_MS);
    const semantic = passagesFromMatches(result.matches ?? [], opts.minScore ?? GUIDE_VECTOR_MIN_SCORE);
    if (!semantic.length) return keyword();
    return hybridMerge(semantic, searchBook(query, k), k);
  } catch (err) {
    console.error('guide semantic search failed, using keyword search', err instanceof Error ? err.message : err);
    return keyword();
  }
}

/** Builds a BookSearcher that uses Vectorize when bound, else keyword search. */
export function makeGuideSearcher(env: {
  AI?: AiEmbedBinding | null;
  VECTORIZE?: GuideVectorize | null;
}): (query: string, k?: number) => Promise<Passage[]> {
  return (query, k) =>
    searchBookSemantic(query, {
      ai: env.AI,
      vectorize: env.VECTORIZE,
      k,
    });
}
