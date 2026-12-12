import {
  DEEP_FALLBACK_MODEL,
  DEEP_MAX_BODY_BYTES,
  DEEP_PRIMARY_MODEL,
  DEEP_RATE_MAX,
  DEEP_TIMEOUT_MS,
  extractModelText,
  isMemoryRateLimited,
  validateTempPair,
  validateText,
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

async function sampleOnce(ai: AiBinding, prompt: string, temperature: number): Promise<string> {
  const messages = [
    {
      role: 'system',
      content:
        'Answer in 2 to 4 plain English sentences. Stay concrete and concise. Do not quote prices or invent confidential data.',
    },
    { role: 'user', content: prompt },
  ];
  try {
    const res = await withDeadline(
      ai.run(DEEP_PRIMARY_MODEL, { messages, max_tokens: 140, temperature }),
      DEEP_TIMEOUT_MS,
    );
    const text = extractModelText(res);
    if (text) return text;
  } catch {
    // Fall through to fallback model
  }
  const fallback = await withDeadline(
    ai.run(DEEP_FALLBACK_MODEL, { messages, max_tokens: 140, temperature }),
    DEEP_TIMEOUT_MS,
  );
  return extractModelText(fallback);
}

export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  if (!isSameOrigin(request)) {
    return json(403, { ok: false, error: 'Requests must come from this site.' });
  }
  if (!env || !env.AI) {
    return json(503, { ok: false, error: 'The sampling lab is not ready yet. Please try again later.' });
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

  const promptCheck = validateText(body.prompt, 'a prompt');
  if (!promptCheck.ok) {
    return json(400, { ok: false, error: promptCheck.error });
  }
  const tempCheck = validateTempPair(body.lowTemp, body.highTemp);
  if (!tempCheck.ok) {
    return json(400, { ok: false, error: tempCheck.error });
  }

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const salt = env.RATE_LIMIT_SALT ?? 'autonomous-enterprise';
  try {
    const limited = env.DB
      ? await isRateLimited(env.DB, ip, salt, Date.now(), { bucket: 'deep-sample', max: DEEP_RATE_MAX })
      : isMemoryRateLimited(`deep-sample:${ip}`);
    if (limited) {
      return json(
        429,
        { ok: false, error: 'You ran 5 samples in the last hour. Please try again later.' },
        { 'Retry-After': '3600' },
      );
    }
  } catch {
    return json(503, { ok: false, error: 'The sampling lab is not ready yet. Please try again later.' });
  }

  try {
    const [lowText, highText] = await Promise.all([
      sampleOnce(env.AI, promptCheck.value, tempCheck.low),
      sampleOnce(env.AI, promptCheck.value, tempCheck.high),
    ]);
    if (!lowText || !highText) {
      return json(502, { ok: false, error: 'The model returned an empty reply. Please try again.' });
    }
    return json(200, {
      ok: true,
      low: { temperature: tempCheck.low, text: lowText },
      high: { temperature: tempCheck.high, text: highText },
    });
  } catch {
    return json(502, { ok: false, error: 'The model could not complete this sample. Please try again.' });
  }
}

export async function onRequest(): Promise<Response> {
  return json(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'POST' });
}
