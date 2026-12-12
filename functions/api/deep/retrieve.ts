import {
  DEEP_EMBED_MODEL,
  DEEP_MAX_BODY_BYTES,
  DEEP_RATE_MAX,
  DEEP_TIMEOUT_MS,
  chunkKnowledge,
  cosineSimilarity,
  extractEmbeddings,
  isMemoryRateLimited,
  validateText,
  type KnowledgeChunk,
} from '../../../lib/deep';
import { isRateLimited, isSameOrigin } from '../request';

interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface Env {
  DB?: D1Database;
  AI?: AiBinding;
  RATE_LIMIT_SALT?: string;
}

type Ctx = { request: Request; env: Env };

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

// Per-isolate in-memory cache of knowledge chunk embeddings.
let cachedChunks: KnowledgeChunk[] | null = null;
let cachedVectors: number[][] | null = null;

export function resetRetrieveCache(): void {
  cachedChunks = null;
  cachedVectors = null;
}

async function getChunkVectors(ai: AiBinding): Promise<{ chunks: KnowledgeChunk[]; vectors: number[][] }> {
  if (cachedChunks && cachedVectors && cachedChunks.length === cachedVectors.length) {
    return { chunks: cachedChunks, vectors: cachedVectors };
  }
  const chunks = chunkKnowledge();
  const vectors: number[][] = [];
  const batchSize = 20;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const slice = chunks.slice(i, i + batchSize).map((c) => `${c.section}: ${c.text}`);
    const res = await withDeadline(ai.run(DEEP_EMBED_MODEL, { text: slice }), DEEP_TIMEOUT_MS);
    const embs = extractEmbeddings(res);
    if (embs.length !== slice.length) {
      throw new Error('embedding count mismatch');
    }
    vectors.push(...embs);
  }
  cachedChunks = chunks;
  cachedVectors = vectors;
  return { chunks, vectors };
}

export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  if (!isSameOrigin(request)) {
    return json(403, { ok: false, error: 'Requests must come from this site.' });
  }
  if (!env || !env.AI) {
    return json(503, { ok: false, error: 'The retrieval lab is not ready yet. Please try again later.' });
  }
  if (Number(request.headers.get('content-length') ?? '0') > DEEP_MAX_BODY_BYTES) {
    return json(413, { ok: false, error: 'Request too large.' });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return json(400, { ok: false, error: 'Bad request.' });
  }
  if (new TextEncoder().encode(raw).length > DEEP_MAX_BODY_BYTES) {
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

  const queryCheck = validateText(body.query, 'a question');
  if (!queryCheck.ok) {
    return json(400, { ok: false, error: queryCheck.error });
  }
  const topKRaw = body.topK === undefined ? 5 : Number(body.topK);
  const topK = Number.isInteger(topKRaw) && topKRaw >= 1 && topKRaw <= 8 ? topKRaw : 5;

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const salt = env.RATE_LIMIT_SALT ?? 'autonomous-enterprise';
  try {
    const limited = env.DB
      ? await isRateLimited(env.DB, ip, salt, Date.now(), { bucket: 'deep-retrieve', max: DEEP_RATE_MAX })
      : isMemoryRateLimited(`deep-retrieve:${ip}`);
    if (limited) {
      return json(
        429,
        { ok: false, error: 'You ran 5 retrieval queries in the last hour. Please try again later.' },
        { 'Retry-After': '3600' },
      );
    }
  } catch {
    return json(503, { ok: false, error: 'The retrieval lab is not ready yet. Please try again later.' });
  }

  try {
    const [{ chunks, vectors }, queryRes] = await Promise.all([
      getChunkVectors(env.AI),
      withDeadline(env.AI.run(DEEP_EMBED_MODEL, { text: [queryCheck.value] }), DEEP_TIMEOUT_MS),
    ]);
    const qVec = extractEmbeddings(queryRes)[0];
    if (!qVec || qVec.length === 0) {
      return json(502, { ok: false, error: 'Could not embed your question. Please try again.' });
    }
    const scored = chunks
      .map((chunk, i) => ({
        section: chunk.section,
        text: chunk.text,
        score: Math.round(cosineSimilarity(qVec, vectors[i]) * 1000) / 1000,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((item, idx) => ({ rank: idx + 1, ...item }));

    return json(200, {
      ok: true,
      totalChunks: chunks.length,
      results: scored,
    });
  } catch {
    return json(502, { ok: false, error: 'The retrieval lab could not score chunks. Please try again.' });
  }
}

export async function onRequest(): Promise<Response> {
  return json(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'POST' });
}
