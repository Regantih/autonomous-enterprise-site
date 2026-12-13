// Static helpers for the /build/ ("Build your own agent") individual lane.
const esc = (t) =>
  String(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const BUILD_PAGES = [
  {
    num: '01',
    slug: 'first-agent',
    path: '/build/first-agent/',
    short: 'First agent',
    title: 'Your first useful agent',
    summary: 'Pick one boring, repeated task, write a plain completion contract, give the agent only the tools it needs, start read-only, and keep a log.',
    hasLab: false,
  },
  {
    num: '02',
    slug: 'stay-safe',
    path: '/build/stay-safe/',
    short: 'Keep it safe',
    title: 'Keep it safe',
    summary: 'Avoid the lethal trifecta: private data, untrusted content, and a way to send data out must never all sit in one session.',
    hasLab: true,
    labLabel: 'Interactive lethal trifecta checker',
  },
  {
    num: '03',
    slug: 'check-it',
    path: '/build/check-it/',
    short: 'Check it works',
    title: 'Check it works',
    summary: 'A personal version of error analysis: read 30 runs, label every failure, fix the top one first, and re-run.',
    hasLab: true,
    labLabel: 'One-rater failure taxonomy tool',
  },
  {
    num: '04',
    slug: 'take-it-to-work',
    path: '/build/take-it-to-work/',
    short: 'Take it to work',
    title: 'When it becomes a work tool',
    summary: 'Know when your personal helper stays T0 Personal, registers as T1 Team, or moves to T2 Business process.',
    hasLab: true,
    labLabel: 'Interactive T0/T1/T2 tier classifier',
  },
];

export function buildSubnav(currentSlug) {
  const items = BUILD_PAGES.map(
    (p) =>
      `      <li><a href="${p.path}"${p.slug === currentSlug ? ' aria-current="page"' : ''}><span class="dp-sn-num">${p.num}</span> ${esc(p.short)}</a></li>`,
  ).join('\n');
  return `<nav class="dp-subnav" aria-label="Build your own agent guides">
  <div class="container dp-subnav-inner">
    <a class="dp-subnav-home" href="/build/"${currentSlug === 'hub' ? ' aria-current="page"' : ''}>Build your own agent</a>
    <ol class="dp-subnav-list">
${items}
    </ol>
  </div>
</nav>`;
}

export function buildCrumb(slug) {
  const p = BUILD_PAGES.find((x) => x.slug === slug);
  if (!p) return '';
  return `<nav class="dp-crumb" aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Home</a></li>
    <li><a href="/build/">For builders</a></li>
    <li aria-current="page">${p.num}. ${esc(p.short)}</li>
  </ol>
</nav>`;
}

export function buildPager(slug) {
  const idx = BUILD_PAGES.findIndex((x) => x.slug === slug);
  if (idx < 0) return '';
  const prev = idx > 0 ? BUILD_PAGES[idx - 1] : null;
  const next = idx < BUILD_PAGES.length - 1 ? BUILD_PAGES[idx + 1] : null;
  const prevHtml = prev
    ? `<a class="dp-pager-link" href="${prev.path}"><span class="dp-pager-dir">Previous guide</span><strong>${prev.num}. ${esc(prev.short)}</strong></a>`
    : `<a class="dp-pager-link" href="/build/"><span class="dp-pager-dir">Builder lane</span><strong>All guides</strong></a>`;
  const nextHtml = next
    ? `<a class="dp-pager-link dp-pager-next" href="${next.path}"><span class="dp-pager-dir">Next guide</span><strong>${next.num}. ${esc(next.short)}</strong></a>`
    : `<a class="dp-pager-link dp-pager-next" href="/deep/builder-lane/"><span class="dp-pager-dir">Leader view</span><strong>Chapter 11: Your employees are building agents</strong></a>`;
  return `<section class="section section-paper-2 dp-next-band" aria-labelledby="bt-next-title">
  <div class="container narrow">
    <p class="eyebrow">Keep building safely</p>
    <h2 id="bt-next-title" class="h-sm">Next step in the builder lane</h2>
    <p>Move through the four short guides in order, or jump to the leader track if you sign off on company agents.</p>
    <div class="btn-row">
      <a class="btn btn-dark" href="/build/">Builder lane overview</a>
      <a class="btn btn-ghost" href="/deep/">Leader deep dives</a>
    </div>
    <nav class="dp-pager" aria-label="Builder guide navigation">
      ${prevHtml}
      ${nextHtml}
    </nav>
  </div>
</section>`;
}

export function buildCards() {
  return `<ol class="dp-grid">
${BUILD_PAGES.map(
  (p) => `  <li class="dp-card">
    <p class="dp-card-num" aria-hidden="true">${p.num}</p>
    <h3><a href="${p.path}"><span class="visually-hidden">Guide ${p.num}: </span>${esc(p.title)}</a></h3>
    <p>${esc(p.summary)}</p>
    <p class="dp-card-meta"><span>For individual builders</span>${p.hasLab ? `<span class="dp-badge">${esc(p.labLabel)}</span>` : ''}</p>
  </li>`,
).join('\n')}
</ol>`;
}
