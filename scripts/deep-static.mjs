// Static helpers for the /deep/ ("Agents in production") learning track.
const esc = (t) =>
  String(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const DEEP_CHAPTERS = [
  {
    num: '01',
    slug: 'big-picture',
    path: '/deep/big-picture/',
    short: 'Big picture',
    title: 'From demo to production: the big picture',
    summary: 'Why demos fail in real companies, the five leadership decisions no framework makes, and Meridian Industries as our running case.',
    bookBase: 'Ch 01, 21, 24, 25, 26',
    hasLab: false,
  },
  {
    num: '02',
    slug: 'inside-an-llm',
    path: '/deep/inside-an-llm/',
    short: 'Inside an LLM',
    title: 'Inside an LLM: tokens, attention, memory and sampling',
    summary: 'How language models turn text into tokens, attend across context, store the KV cache, sample words, and state guesses with confidence.',
    bookBase: 'Ch 04.3, 04.12',
    hasLab: true,
    labLabel: 'Interactive tokenizer + live temperature lab',
  },
  {
    num: '03',
    slug: 'knowledge',
    path: '/deep/knowledge/',
    short: 'Knowledge',
    title: 'Knowledge: retrieval, curated wikis and knowledge graphs',
    summary: 'When to retrieve chunks on demand, when to maintain a curated knowledge base, when to walk a knowledge graph, and why more context can hurt.',
    bookBase: 'Ch 05.4, 08, 09',
    hasLab: true,
    labLabel: 'Live Workers AI semantic retrieval lab',
  },
  {
    num: '04',
    slug: 'tools-and-mcp',
    path: '/deep/tools-and-mcp/',
    short: 'Tools & MCP',
    title: 'Tools and MCP: production interfaces and delegated identity',
    summary: 'How agents call enterprise systems safely using tool contracts, the Model Context Protocol, delegated tokens, idempotency keys and bounded retries.',
    bookBase: 'Ch 05.7, 10.13, 02, 03',
    hasLab: false,
  },
  {
    num: '05',
    slug: 'memory-workflows-triggers',
    path: '/deep/memory-workflows-triggers/',
    short: 'Memory & loops',
    title: 'Memory, workflows and triggers',
    summary: 'How agents keep working state, run the four loops inside a completion contract, coordinate across patterns, and wake on events or schedules.',
    bookBase: 'Ch 05.4–05.6',
    hasLab: false,
  },
  {
    num: '06',
    slug: 'observability-and-evals',
    path: '/deep/observability-and-evals/',
    short: 'Observability & evals',
    title: 'Observability and evals: proving an agent is ready',
    summary: 'Decision traces, golden sets, trajectory checks, adversarial suites, the production readiness gate, live production evals and AgentOps.',
    bookBase: 'Ch 06, 04.10, 25',
    hasLab: false,
  },
  {
    num: '07',
    slug: 'guardrails-and-red-teaming',
    path: '/deep/guardrails-and-red-teaming/',
    short: 'Guardrails & red-teaming',
    title: 'Guardrails, prompt injection and red-teaming',
    summary: 'The controls every agent runs inside, how a poisoned invoice hijacks an unguarded agent, runtime monitoring, the kill switch, and a four-step red-teaming method.',
    bookBase: 'Ch 22, 23, 06',
    hasLab: true,
    labLabel: 'Live prompt-injection & output-guard lab',
  },
  {
    num: '08',
    slug: 'build-the-harness',
    path: '/deep/build-the-harness/',
    short: 'Build the harness',
    title: 'Build the harness: ten parts, registry and working TypeScript',
    summary: 'The ten-part enterprise harness, build-versus-buy trade-offs, the agent registry and contract, and a readable TypeScript harness you can inspect line by line.',
    bookBase: 'Ch 05, 22, 25, 29',
    hasLab: false,
  },
  {
    num: '09',
    slug: 'unlearning',
    path: '/deep/unlearning/',
    short: 'Unlearning',
    title: 'What leaders must unlearn',
    summary: 'Why unlearning beats learning in an agent-run company, nine legacy habits that break with agents, a five-step team method, and an eight-statement self-check.',
    bookBase: 'Ch 01, 04, 06, 21, 24, 25',
    hasLab: true,
    labLabel: '8-statement unlearning self-check',
  },
  {
    num: '10',
    slug: 'small-models',
    path: '/deep/small-models/',
    short: 'Small models',
    title: 'Tune a small model, from scratch',
    summary: 'Weights, LoRA, QLoRA, and distillation from first principles, a live browser memory calculator, the true ownership cost, and the leader rule for when to tune.',
    bookBase: 'Ch 04, 06, 22, 23, 25',
    hasLab: true,
    labLabel: 'LoRA/QLoRA memory calculator + self-check',
  },
  {
    num: '11',
    slug: 'builder-lane',
    path: '/deep/builder-lane/',
    short: 'Builder lane',
    title: 'Your employees are building agents',
    summary: 'A three-tier lane (T0 Personal, T1 Team, T2 Business process), objective T2 triggers, the owner-exit pause rule, discovery that offers a tier, and a live tier classifier.',
    bookBase: 'Ch 05, 08, 22, 23, 24, 25',
    hasLab: true,
    labLabel: 'Interactive T0/T1/T2 tier classifier',
  },
  {
    num: '12',
    slug: 'evals-from-errors',
    path: '/deep/evals-from-errors/',
    short: 'Evals from errors',
    title: 'Build evals from your errors',
    summary: 'Open and axial coding on real traces, cheap checks before LLM judges, Cohen’s kappa for rater agreement, document parsing gates, and an interactive taxonomy and kappa lab.',
    bookBase: 'Ch 04, 06, 25',
    hasLab: true,
    labLabel: 'Interactive taxonomy & Cohen’s kappa lab',
  },
];

export const FINDING_DEEP_MAP = {
  'five-decisions': { path: '/deep/big-picture/', label: 'Chapter 01: From demo to production' },
  'autonomy-levels': { path: '/deep/inside-an-llm/', label: 'Chapter 02: Inside an LLM' },
  'harness': { path: '/deep/build-the-harness/', label: 'Chapter 08: Build the harness' },
  'agents-decide': { path: '/deep/tools-and-mcp/', label: 'Chapter 04: Tools and MCP' },
  'weakest-link': { path: '/deep/knowledge/', label: 'Chapter 03: Knowledge' },
  'decision-in-a-task': { path: '/deep/memory-workflows-triggers/', label: 'Chapter 05: Memory, workflows and triggers' },
  'kill-switch': { path: '/deep/guardrails-and-red-teaming/', label: 'Chapter 07: Guardrails and red-teaming' },
  'whether-it-pays': { path: '/deep/observability-and-evals/', label: 'Chapter 06: Observability and evals' },
};

export function deepSubnav(currentSlug) {
  const items = DEEP_CHAPTERS.map(
    (c) =>
      `      <li><a href="${c.path}"${c.slug === currentSlug ? ' aria-current="page"' : ''}><span class="dp-sn-num">${c.num}</span> ${esc(c.short)}</a></li>`,
  ).join('\n');
  return `<nav class="dp-subnav" aria-label="Agents in production chapters">
  <div class="container dp-subnav-inner">
    <a class="dp-subnav-home" href="/deep/"${currentSlug === 'hub' ? ' aria-current="page"' : ''}>Agents in production</a>
    <ol class="dp-subnav-list">
${items}
    </ol>
  </div>
</nav>`;
}

export function deepCrumb(slug) {
  const ch = DEEP_CHAPTERS.find((c) => c.slug === slug);
  if (!ch) return '';
  return `<nav class="dp-crumb" aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Home</a></li>
    <li><a href="/deep/">Deep dives</a></li>
    <li aria-current="page">Chapter ${ch.num}: ${esc(ch.short)}</li>
  </ol>
</nav>`;
}

export function deepPager(slug) {
  const idx = DEEP_CHAPTERS.findIndex((c) => c.slug === slug);
  if (idx < 0) return '';
  const prev = idx > 0 ? DEEP_CHAPTERS[idx - 1] : null;
  const next = idx < DEEP_CHAPTERS.length - 1 ? DEEP_CHAPTERS[idx + 1] : null;
  const prevHtml = prev
    ? `<a class="dp-pager-link" href="${prev.path}"><span class="dp-pager-dir">Previous chapter</span><strong>${prev.num}. ${esc(prev.short)}</strong></a>`
    : `<a class="dp-pager-link" href="/deep/"><span class="dp-pager-dir">Track overview</span><strong>All 12 chapters</strong></a>`;
  const nextHtml = next
    ? `<a class="dp-pager-link dp-pager-next" href="${next.path}"><span class="dp-pager-dir">Next chapter</span><strong>${next.num}. ${esc(next.short)}</strong></a>`
    : `<a class="dp-pager-link dp-pager-next" href="/check/"><span class="dp-pager-dir">Apply what you learned</span><strong>Take the 2-minute check</strong></a>`;
  return `<section class="section section-paper-2 dp-next-band" aria-labelledby="dp-next-title">
  <div class="container narrow">
    <p class="eyebrow">Put this chapter to work</p>
    <h2 id="dp-next-title" class="h-sm">Continue the track or test your own company</h2>
    <p>Score your company on the five decisions in two minutes, or ask the Research Lab a question grounded in the book.</p>
    <div class="btn-row">
      <a class="btn btn-primary" href="/check/">Take the 2-minute check</a>
      <a class="btn btn-dark" href="/lab/">Open Research Lab</a>
      <a class="btn btn-ghost" href="/deep/">All deep dives</a>
    </div>
    <nav class="dp-pager" aria-label="Chapter navigation">
      ${prevHtml}
      ${nextHtml}
    </nav>
  </div>
</section>`;
}

export function deepCards() {
  return `<ol class="dp-grid">
${DEEP_CHAPTERS.map(
  (c) => `  <li class="dp-card">
    <p class="dp-card-num" aria-hidden="true">${c.num}</p>
    <h3><a href="${c.path}"><span class="visually-hidden">Chapter ${c.num}: </span>${esc(c.title)}</a></h3>
    <p>${esc(c.summary)}</p>
    <p class="dp-card-meta"><span>Book: ${esc(c.bookBase)}</span>${c.hasLab ? `<span class="dp-badge">${esc(c.labLabel)}</span>` : ''}</p>
  </li>`,
).join('\n')}
</ol>`;
}
