import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const BANNED_NAMES = [
  'SAP',
  'MIT',
  'Sloan',
  'Apress',
  'GoingVC',
  'Hark',
  'Copilot',
  'OpenAI',
  'Anthropic',
  'Claude',
  'ChatGPT',
  'Gemini',
  'Salesforce',
  'ServiceNow',
  'Workday',
  'Oracle',
  'Databricks',
  'Snowflake',
  'Microsoft',
  'Google',
  'AWS',
  'Azure',
  'Vizuara',
  'Maven',
  'Gen Academy',
];

// Numbers that appear in specific cited primary sources linked on the page's Sources section.
// Each key matches a substring of a cited source URL/name on that page.
export const SOURCE_NUMBER_ALLOWLIST = {
  'hbs.edu': ['12.2', '25.1', '40', '19', '2023'],
  '1706.03762': ['2017'],
  '1508.07909': ['2016'],
  '2211.05102': ['2022', '2023', '2'],
  '1904.09751': ['2020'],
  '1706.04599': ['2017'],
  '2005.11401': ['2020'],
  '2307.03172': ['2023', '2024'],
  '2003.02320': ['2021'],
  '2309.07597': ['2023', '768'],
  'modelcontextprotocol.io': ['2.0'],
  'rfc8693': ['8693', '2020'],
  'rfc9110': ['9110', '403', '429', '503', '504', '2022'],
  'jsonrpc.org': ['2.0'],
  '2210.03629': ['2023'],
  '2309.02427': ['2024'],
  'cloudevents.io': ['1.0'],
  'trace-context': ['2021'],
  'opentelemetry.io': ['1.0'],
  '2306.05685': ['2023'],
  'nist.gov': ['1.0', '2023', '2025'],
  'owasp.org': ['01', '06', '10'],
  '2302.12173': ['2023'],
  '100/2': ['100', '2', '2025'],
  'global.oup.com': ['1981'],
  '0090-2616': ['1984'],
  'penguinrandomhouse.com': ['1970'],
  '2106.09685': ['2106.09685', '2021', '10000', '3', '175'],
  '2305.14314': ['2305.14314', '2023', '4', '16', '48', '65', '65536', '0.127', '104', '40', '80'],
  '1503.02531': ['1503.02531', '2015'],
  '2408.00118': ['2408.00118', '2024', '2', '9'],
  'reported course example': ['16', '20.8', '0.9', '1.4', '40', '14048'],
  'cohen': ['1960', '20', '1'],
  'hamel.dev': ['100'],
  'simonwillison.net': ['2025'],
};

// Small structural/ordinal/example integers and ratios that are not empirical claims
// (e.g. chapter numbers 01..08, 0..10 steps/layers/levels, 0.0..1.0 probabilities/temps,
// illustrative Meridian case identifiers like INV-2026-4418 / PO-88210 / GR-7741 / 120 / 115 / 5).
const STRUCTURAL_ALLOWLIST = new Set([
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '12',
  '01', '02', '03', '04', '05', '06', '07', '08', '09',
  '0.0', '0.1', '0.2', '0.5', '0.7', '0.8', '0.9', '1.0', '2.0',
  '100', '115', '120', '150', '500', '2026',
  // Chapter/section references from The Autonomous Enterprise (31 chapters)
  '11', '13', '14', '15', '16', '17', '18', '19', '20',
  '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31',
  '04.3', '04.10', '04.12', '05.4', '05.6', '05.7', '05.8', '05.11', '10.13',
  '4.3', '4.10', '4.12', '5.4', '5.6', '5.7', '10.13', '03.14.3',
  '1.5',
]);

export function extractNumbers(text) {
  const cleaned = text.replace(/,/g, '');
  const matches = cleaned.match(/\b\d+(?:\.\d+)?\b/g) || [];
  return matches;
}

export function extractKnowledgeNumbers(knowledgeText) {
  const nums = new Set(extractNumbers(knowledgeText));
  // Explicitly disallow 742 even though it appears in the knowledge file header.
  nums.delete('742');
  return nums;
}

export function stripForProseAnalysis(html) {
  // Isolate <main> if present so nav/footer boilerplate is excluded.
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const body = mainMatch ? mainMatch[1] : html;
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<code[\s\S]*?<\/code>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ');
}

export function countChapterWords(html) {
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  let body = mainMatch ? mainMatch[1] : html;
  // Remove subnav and pager so we measure actual chapter content.
  body = body
    .replace(/<nav\b[^>]*class="[^"]*dp-subnav[^"]*"[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<nav\b[^>]*class="[^"]*dp-pager[^"]*"[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ');
  return body.trim().split(/\s+/).filter(Boolean).length;
}

export function extractSourceAllowlist(html) {
  const allowed = new Set();
  const srcMatch = html.match(/<section[^>]*data-deep-sources[^>]*>([\s\S]*?)<\/section>/i);
  if (!srcMatch) return allowed;
  const srcHtml = srcMatch[1];
  for (const [key, nums] of Object.entries(SOURCE_NUMBER_ALLOWLIST)) {
    if (srcHtml.toLowerCase().includes(key.toLowerCase())) {
      for (const n of nums) allowed.add(n);
    }
  }
  return allowed;
}

export function validateDeepHtml(html, opts) {
  const { slug, knowledgeNumbers, isChapter = true } = opts;
  const errors = [];

  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const fullMainText = (mainMatch ? mainMatch[1] : html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ');

  // 1. No "742" or page counts anywhere in /deep/ pages.
  if (/\b742\b/.test(fullMainText)) {
    errors.push(`${slug}: contains forbidden "742"`);
  }
  if (/\b\d+\s+pages?\b/i.test(fullMainText)) {
    errors.push(`${slug}: contains a page count`);
  }

  // 2. No prices anywhere (currency symbol + number, or USD/EUR/GBP + number).
  const priceMatch = fullMainText.match(/(?:[$€£¥]\s*\d|\b(?:USD|EUR|GBP)\s*\d|\b\d+(?:\.\d+)?\s*(?:dollars?|cents?|USD|EUR|GBP)\b)/i);
  if (priceMatch) {
    errors.push(`${slug}: contains price "${priceMatch[0]}"`);
  }

  // 3. No banned names anywhere.
  for (const name of BANNED_NAMES) {
    const re = new RegExp(`\\b${name}\\b`, 'i');
    if (re.test(fullMainText)) {
      errors.push(`${slug}: contains banned name "${name}"`);
    }
  }

  // 4. Numbers in prose must be backed by knowledge file, page's Sources allowlist, or structural allowlist.
  // Remove the Sources section element before stripping tags so words like "resources" never truncate prose.
  const htmlWithoutSources = html.replace(/<section[^>]*data-deep-sources[^>]*>[\s\S]*?<\/section>/gi, ' ');
  const proseWithoutSources = stripForProseAnalysis(htmlWithoutSources);
  const sourceAllowed = extractSourceAllowlist(html);
  const proseNumbers = extractNumbers(proseWithoutSources);
  const unbacked = new Set();
  for (const num of proseNumbers) {
    if (
      !knowledgeNumbers.has(num) &&
      !sourceAllowed.has(num) &&
      !STRUCTURAL_ALLOWLIST.has(num)
    ) {
      unbacked.add(num);
    }
  }
  if (unbacked.size > 0) {
    errors.push(`${slug}: unbacked numbers not in knowledge file or Sources allowlist: ${[...unbacked].join(', ')}`);
  }

  // 5. Chapter structural & word-count checks.
  if (isChapter) {
    const words = countChapterWords(html);
    if (words < 1800 || words > 3000) {
      errors.push(`${slug}: word count ${words} outside 1800-3000`);
    }
    if (!/<svg\b/i.test(html)) {
      errors.push(`${slug}: missing inline SVG storyboard`);
    }
    if (!/Key takeaways/i.test(html)) {
      errors.push(`${slug}: missing Key takeaways section`);
    }
    if (!/In the book/i.test(html)) {
      errors.push(`${slug}: missing In the book section`);
    }
    if (!/data-deep-sources/i.test(html)) {
      errors.push(`${slug}: missing Sources section`);
    }
    if (!/href="\/lab\/"/.test(html) || !/href="\/check\/"/.test(html)) {
      errors.push(`${slug}: missing link to /lab/ or /check/`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function checkDeepDist(
  distDir = path.join(ROOT, 'dist'),
  knowledgePath = path.join(ROOT, 'content', 'agent-knowledge.md'),
) {
  let primaryText = fs.readFileSync(knowledgePath, 'utf8');
  // Existing non-deep site pages (and their static data) are also primary sources.
  for (const rel of [
    'dist/findings/index.html',
    'dist/organization/index.html',
    'dist/frameworks/index.html',
    'src/assets/frameworks.js',
  ]) {
    const p = path.join(ROOT, rel);
    if (fs.existsSync(p)) primaryText += '\n' + fs.readFileSync(p, 'utf8');
  }
  const pagesDir = path.join(ROOT, 'src', 'pages');
  if (fs.existsSync(pagesDir)) {
    for (const file of fs.readdirSync(pagesDir)) {
      if (file.endsWith('.html') && !file.startsWith('deep')) {
        primaryText += '\n' + fs.readFileSync(path.join(pagesDir, file), 'utf8');
      }
    }
  }
  const knowledgeNumbers = extractKnowledgeNumbers(primaryText);
  const deepDir = path.join(distDir, 'deep');
  if (!fs.existsSync(deepDir)) {
    throw new Error(`Missing ${deepDir}`);
  }

  const allErrors = [];
  const report = [];

  // Hub page
  const hubFile = path.join(deepDir, 'index.html');
  if (fs.existsSync(hubFile)) {
    const html = fs.readFileSync(hubFile, 'utf8');
    const res = validateDeepHtml(html, { slug: '/deep/', knowledgeNumbers, isChapter: false });
    if (!res.ok) allErrors.push(...res.errors);
  }

  // Chapter pages
  for (const entry of fs.readdirSync(deepDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(deepDir, entry.name, 'index.html');
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    const slug = `/deep/${entry.name}/`;
    const words = countChapterWords(html);
    const res = validateDeepHtml(html, { slug, knowledgeNumbers, isChapter: true });
    report.push({ slug, words, ok: res.ok });
    if (!res.ok) allErrors.push(...res.errors);
  }

  if (allErrors.length > 0) {
    throw new Error(`Deep content check failed:\n- ${allErrors.join('\n- ')}`);
  }
  return report;
}

export function checkBuildDist(
  distDir = path.join(ROOT, 'dist'),
  knowledgePath = path.join(ROOT, 'content', 'agent-knowledge.md'),
) {
  const knowledgeNumbers = extractKnowledgeNumbers(fs.readFileSync(knowledgePath, 'utf8'));
  const buildDir = path.join(distDir, 'build');
  if (!fs.existsSync(buildDir)) {
    throw new Error(`Missing ${buildDir}`);
  }
  const allErrors = [];
  const report = [];

  const hubFile = path.join(buildDir, 'index.html');
  if (fs.existsSync(hubFile)) {
    const html = fs.readFileSync(hubFile, 'utf8');
    const res = validateDeepHtml(html, { slug: '/build/', knowledgeNumbers, isChapter: false });
    report.push({ slug: '/build/', ok: res.ok });
    if (!res.ok) allErrors.push(...res.errors);
  }

  for (const entry of fs.readdirSync(buildDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(buildDir, entry.name, 'index.html');
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    const slug = `/build/${entry.name}/`;
    const res = validateDeepHtml(html, { slug, knowledgeNumbers, isChapter: false });
    if (!/<svg\b/i.test(html)) {
      res.ok = false;
      res.errors.push(`${slug}: missing inline SVG storyboard`);
    }
    report.push({ slug, ok: res.ok });
    if (!res.ok) allErrors.push(...res.errors);
  }

  if (allErrors.length > 0) {
    throw new Error(`Build-lane content check failed:\n- ${allErrors.join('\n- ')}`);
  }
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const report = checkDeepDist();
  for (const r of report) {
    console.log(`${r.slug.padEnd(36)} ${String(r.words).padStart(5)} words  OK`);
  }
}
