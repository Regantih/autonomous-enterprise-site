#!/usr/bin/env node
/**
 * Index "Talk to the book" passages into Cloudflare Vectorize.
 *
 * One-time (or after knowledge pack changes):
 *   npx wrangler vectorize create book-guide --dimensions=768 --metric=cosine
 *   npm run index:guide
 *
 * Uses the same passage split as lib/guide-tools.ts (from lib/knowledge.generated.ts),
 * embeds with @cf/baai/bge-base-en-v1.5 (768-d), upserts into index book-guide.
 *
 * Auth: CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID (or a logged-in wrangler session for upsert).
 *
 * Flags:
 *   --dry-run     Build passages and write NDJSON without embeddings or upsert
 *   --embed-only  Embed and write NDJSON; skip wrangler upsert
 *   --out=PATH    NDJSON output path (default: .cache/guide-vectors.ndjson)
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = 'book-guide';
const MODEL = '@cf/baai/bge-base-en-v1.5';
const BATCH = 20;
const DEFAULT_OUT = join(ROOT, '.cache', 'guide-vectors.ndjson');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const embedOnly = args.includes('--embed-only');
const outArg = args.find((a) => a.startsWith('--out='));
const outPath = outArg ? outArg.slice('--out='.length) : DEFAULT_OUT;

function loadKnowledge() {
  const src = readFileSync(join(ROOT, 'lib', 'knowledge.generated.ts'), 'utf8');
  const m = src.match(/export const KNOWLEDGE = (".*");\s*$/s);
  if (!m) throw new Error('Could not parse lib/knowledge.generated.ts — run npm run build first');
  return JSON.parse(m[1]);
}

const pad = (n) => n.padStart(2, '0');

function chapterTags(text) {
  const out = [];
  for (const m of text.matchAll(/\bCh\s+(\d{1,2}(?:\s*[–-]\s*\d{1,2})?(?:\s*,\s*(?:Ch\s+)?\d{1,2}(?:\s*[–-]\s*\d{1,2})?)*)/g)) {
    for (const part of m[1].split(/\s*,\s*/)) {
      const p = part.replace(/^Ch\s+/, '');
      const r = p.match(/^(\d{1,2})\s*[–-]\s*(\d{1,2})$/);
      const label = r ? `Ch ${pad(r[1])}–${pad(r[2])}` : `Ch ${pad(p)}`;
      if (!out.includes(label)) out.push(label);
    }
  }
  return out;
}

/** Mirrors lib/guide-tools.ts buildPassages; tests/guide-vector.test.ts compares the output. */
function buildPassages(md) {
  const out = [];
  const parts = md.split(/\n## /).slice(1);
  for (const part of parts) {
    const [heading, ...lines] = part.split('\n');
    const sectionTags = chapterTags(heading);
    const section = heading.replace(/\s*\((?:Book, )?[^)]*Ch [^)]*\)\s*$/, '').trim();
    for (const line of lines) {
      const text = line.replace(/^(?:-|\d+\.)\s+/, '').trim();
      if (!text) continue;
      const own = chapterTags(text);
      out.push({ id: out.length, section, text, cites: own.length ? own : sectionTags });
    }
  }
  return out;
}

/** Same hash as passageVectorId in lib/guide-vector.ts. */
function passageVectorId(p) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  const s = `${p.section}\n${p.text}`;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `p-${(b >>> 0).toString(16).padStart(8, '0')}${(a >>> 0).toString(16).padStart(8, '0')}`;
}

function passageEmbedText(p) {
  return `${p.section}: ${p.text}`.slice(0, 2000);
}

function passageMetadata(p) {
  return {
    section: p.section.slice(0, 200),
    cites: p.cites.slice(0, 8),
    preview: p.text.slice(0, 400),
  };
}

function resolveAccountId() {
  if (process.env.CLOUDFLARE_ACCOUNT_ID) return process.env.CLOUDFLARE_ACCOUNT_ID;
  const who = spawnSync('npx', ['wrangler', 'whoami'], { encoding: 'utf8', cwd: ROOT });
  const m = (who.stdout + who.stderr).match(/Account ID\s*[|:]\s*([a-f0-9]{32})/i)
    || (who.stdout + who.stderr).match(/\b([a-f0-9]{32})\b/);
  if (m) return m[1];
  throw new Error('Set CLOUDFLARE_ACCOUNT_ID or run npx wrangler login');
}

function resolveToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN;
  // Wrangler upsert can use the OAuth login; embeddings still need a token for the AI REST API.
  throw new Error(
    'Set CLOUDFLARE_API_TOKEN with Workers AI access (Account → API Tokens). Wrangler login alone is not enough for embeddings.',
  );
}

async function embedBatch(accountId, token, texts) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: texts }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Workers AI embed failed (${res.status}): ${JSON.stringify(body).slice(0, 400)}`);
  }
  const data = body?.result?.data ?? body?.data;
  if (!Array.isArray(data) || data.length !== texts.length) {
    throw new Error(`Unexpected embed response shape (got ${Array.isArray(data) ? data.length : 0}, expected ${texts.length})`);
  }
  return data;
}

async function main() {
  const knowledge = loadKnowledge();
  const passages = buildPassages(knowledge);
  console.log(`Passages: ${passages.length} (from knowledge.generated.ts)`);

  mkdirSync(dirname(outPath), { recursive: true });

  if (dryRun) {
    const lines = passages.map((p) =>
      JSON.stringify({
        id: passageVectorId(p),
        metadata: passageMetadata(p),
        text: passageEmbedText(p),
      }),
    );
    writeFileSync(outPath, `${lines.join('\n')}\n`);
    console.log(`Dry run: wrote ${passages.length} records (no vectors) to ${outPath}`);
    console.log(`Next: npm run index:guide`);
    return;
  }

  const accountId = resolveAccountId();
  const token = resolveToken();
  console.log(`Embedding with ${MODEL} (account ${accountId.slice(0, 6)}…)`);

  const records = [];
  for (let i = 0; i < passages.length; i += BATCH) {
    const slice = passages.slice(i, i + BATCH);
    const texts = slice.map(passageEmbedText);
    const vectors = await embedBatch(accountId, token, texts);
    for (let j = 0; j < slice.length; j++) {
      const p = slice[j];
      records.push({
        id: passageVectorId(p),
        values: vectors[j],
        metadata: passageMetadata(p),
      });
    }
    console.log(`  embedded ${Math.min(i + BATCH, passages.length)}/${passages.length}`);
  }

  writeFileSync(outPath, `${records.map((r) => JSON.stringify(r)).join('\n')}\n`);
  console.log(`Wrote ${records.length} vectors to ${outPath}`);

  if (embedOnly) {
    console.log(`Embed-only: upsert with:\n  npx wrangler vectorize upsert ${INDEX} --file=${outPath}`);
    return;
  }

  console.log(`Upserting into Vectorize index "${INDEX}"…`);
  const upsert = spawnSync(
    'npx',
    ['wrangler', 'vectorize', 'upsert', INDEX, `--file=${outPath}`],
    { cwd: ROOT, encoding: 'utf8', stdio: 'inherit' },
  );
  if (upsert.status !== 0) {
    throw new Error(`wrangler vectorize upsert failed (exit ${upsert.status})`);
  }
  console.log('Done. Semantic search is ready once the Pages project has the VECTORIZE binding (wrangler.toml).');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
