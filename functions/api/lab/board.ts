import {
  LAB_BOARD_LIMIT,
  labCitations,
  labFindingOut,
  labPageOut,
  labPages,
} from '../../../lib/lab';

export interface Env {
  DB?: D1Database;
}

type Ctx = { request: Request; env: Env };

interface LabPostRow {
  id: string;
  created_at: string;
  question: string;
  in_scope: number;
  answer: string;
  steps_json: string;
  cites_json: string;
}

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

function parseJsonArray(raw: string): unknown[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function parseCites(raw: string): { findings: string[]; pages: string[] } {
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return { findings: labCitations(v), pages: [] };
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      return { findings: labCitations(obj.findings), pages: labPages(obj.pages) };
    }
  } catch {
    // ignore
  }
  return { findings: [], pages: [] };
}

export async function onRequestGet({ env }: Ctx): Promise<Response> {
  const cache = { 'Cache-Control': 'public, max-age=60' };
  if (!env || !env.DB) return json(200, { ok: true, items: [] }, cache);
  try {
    const res = await env.DB.prepare(
      "SELECT id, created_at, question, in_scope, answer, steps_json, cites_json FROM lab_posts WHERE status = 'approved' ORDER BY created_at DESC LIMIT ?",
    )
      .bind(LAB_BOARD_LIMIT)
      .all<LabPostRow>();
    const rows = res.results ?? [];
    const items = rows
      .filter((r) => r && typeof r.question === 'string' && typeof r.answer === 'string')
      .map((r) => {
        const cites = parseCites(r.cites_json);
        return {
          id: String(r.id || '').slice(0, 8),
          created_at: r.created_at,
          question: r.question,
          in_scope: r.in_scope === 1,
          answer: r.answer,
          steps: parseJsonArray(r.steps_json).filter((s): s is string => typeof s === 'string'),
          findings: cites.findings.map(labFindingOut),
          pages: cites.pages.map(labPageOut).filter((p): p is NonNullable<typeof p> => p !== null),
        };
      });
    return json(200, { ok: true, items }, cache);
  } catch (err) {
    console.error('lab board read failed', err instanceof Error ? err.message : err);
    return json(200, { ok: true, items: [] }, { 'Cache-Control': 'no-store' });
  }
}

export async function onRequest(): Promise<Response> {
  return json(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'GET' });
}
