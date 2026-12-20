// Builds the static site from src/ into dist/. No dependencies; deterministic output.
// SITE_URL sets canonical/Open Graph/sitemap URLs (default: https://humanledenterprise.com).
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BP_DATA_FILES, blueprintVars, breadcrumb, pager, subnav } from './blueprints-static.mjs';
import { graphsVars } from './graphs-static.mjs';
import { unsVars } from './uns-static.mjs';
import { TEAM_DATA_FILE, loadTeam, teamKnowledge, teamVars } from './team-static.mjs';
import { DEEP_CHAPTERS, FINDING_DEEP_MAP, deepCards, deepCrumb, deepPager, deepSubnav } from './deep-static.mjs';
import { BUILD_PAGES, buildCards, buildCrumb, buildPager, buildSubnav } from './build-track-static.mjs';
import { checkDeepDist } from './check-deep.mjs';
import { buildGraphs, writeGraphs } from '../tools/build-graphs.mjs';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
export const SITE_URL = (process.env.SITE_URL || 'https://humanledenterprise.com').replace(/\/+$/, '');

const AMAZON_PAPERBACK = 'https://www.amazon.com/dp/B0HS8HG6DP';
const AMAZON_KINDLE = 'https://www.amazon.com/dp/B0HS8C4WLL';
const LINKEDIN = 'https://www.linkedin.com/in/hemanth-reganti-147153178/';
export const SITE_NAME = 'Human-Led Enterprise';
export const LINKEDIN_SHARE = 'https://www.linkedin.com/sharing/share-offsite/?url=https://humanledenterprise.com/ideas';

// Verbatim from the book. QUOTES[0] is the thesis; STRIP picks the home-page strip.
export const QUOTES = [
  'Autonomy is earned when value compounds faster than risk.',
  'The harness, not the model, sets the autonomy ceiling.',
  'Agents decide; deterministic rules post.',
  'Human-led, agent-operated: people set intent, own outcomes and decide where not to automate.',
  'A board that funds agents first and data second pays twice.',
  'A modest model inside a strong harness can run a narrow step at L3 safely.',
  'The model is the most flexible part and the least trusted; the safety controller is the least flexible and the most trusted.',
  'An agent optimizes its target harder and more literally than a person.',
  'An agent can act thousands of times before a monthly review.',
  'The unit that moves to an agent is a decision inside a task.',
  'The agent removes the investigation, not the person.',
  'The weakest maturity dimension caps the autonomy allowed.',
  "The person who approves an agent's actions may not change the agent's limits, instructions or tools.",
];
const STRIP = [3, 4, 8, 10, 11];

// Book-focused bios (owner, Nov 25, 2026: keep focus on the book).
export const BIO_SHORT =
  'Hemanth Reganti is the author of The Autonomous Enterprise: How Leaders Build, Govern, and Scale the Agent-Run Company, a field guide for leaders deciding where AI agents can act, who owns decisions and how autonomy is earned. He writes, speaks and advises on the human-led, agent-operated enterprise. He is an alumnus of Harvard Business School.';
export const BIO_LONG =
  'Hemanth Reganti is the author of The Autonomous Enterprise: How Leaders Build, Govern, and Scale the Agent-Run Company (first edition, November 2026). The book is a vendor-neutral field guide for leaders who must decide where AI agents can act, how far they are trusted and who is accountable when they get it wrong. Its central idea is human-led, agent-operated: people set intent and own outcomes, agents do the work inside limits people control, and autonomy is earned when value compounds faster than risk. Hemanth speaks to boards and leadership teams and advises companies starting or scaling AI agents on governance, guardrails and the operating model they need. He is an alumnus of Harvard Business School.';
export const wordCount = (t) => t.split(/\s+/).filter(Boolean).length;

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&rsquo;');

function quoteCard(i, { tag = 'li' } = {}) {
  return `<${tag} class="quote-card${i === 0 ? ' quote-thesis' : ''}">
        <figure>
          <blockquote><p>${esc(QUOTES[i])}</p></blockquote>
          <figcaption>&mdash; <cite>The Autonomous Enterprise</cite></figcaption>
        </figure>
        <a class="share" href="${LINKEDIN_SHARE}" rel="noopener" target="_blank">Share on LinkedIn<span class="visually-hidden">: &ldquo;${esc(QUOTES[i])}&rdquo; (opens in a new tab)</span></a>
      </${tag}>`;
}

const BASE_DESCRIPTION =
  'The Autonomous Enterprise by Hemanth Reganti: how leaders build, govern, and scale the agent-run company. Human-led, agent-operated.';

export const PAGES = [
  {
    src: 'index.html', out: 'index.html', path: '/', vz: true,
    title: 'The Autonomous Enterprise | How Leaders Build, Govern, and Scale the Agent-Run Company',
    ogTitle: 'The Autonomous Enterprise by Hemanth Reganti',
    description:
      'Frameworks solve the engineering problem of AI agents. This book solves the management problem: autonomy levels, guardrails, governance and a roadmap for the agent-run company.',
    ogType: 'book', jsonld: true, sitemap: true, priority: '1.0',
  },
  {
    src: 'speaking.html', out: 'speaking/index.html', path: '/speaking/', nav: 'SPEAKING',
    title: 'Speaking & Advisory | Hemanth Reganti | Human-Led Enterprise',
    description:
      'Book Hemanth Reganti for a keynote, panel, fireside chat or workshop, or bring him in to advise your leadership team on starting or scaling AI agents. In person anywhere, or virtual.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'frameworks.html', out: 'frameworks/index.html', path: '/frameworks/', nav: 'BOOK', vz: true,
    title: 'Frameworks from The Autonomous Enterprise | Human-Led Enterprise',
    description:
      'The core frameworks of The Autonomous Enterprise explained: the L0 to L5 autonomy scale, the harness, the weakest-link rule, cost per completed outcome, when not to automate and the 30-month plan.',
    sitemap: true, priority: '0.9',
  },
  {
    src: 'blueprints.html', out: 'blueprints/index.html', path: '/blueprints/', nav: 'BLUEPRINTS', bp: 'hub',
    title: 'Blueprints for the Human-Led, Agent-Operated Enterprise | Human-Led Enterprise',
    description:
      'Blueprints to reimagine enterprise work with AI agents: a reference architecture, workflow swimlanes, a controls library and a designer, all aligned across every layer.',
    sitemap: true, priority: '0.9',
  },
  {
    src: 'deep.html', out: 'deep/index.html', path: '/deep/', nav: 'DEEP', deep: 'hub',
    title: 'Agents in Production: Twelve Deep Dives | Human-Led Enterprise',
    description:
      'A twelve-chapter learning track for leaders and architects on how enterprise AI agents work from demo to production, including small-model tuning, employee builder lanes, and error-driven evals.',
    sitemap: true, priority: '0.9',
  },
  ...DEEP_CHAPTERS.map((ch) => ({
    src: `deep-${ch.slug}.html`,
    out: `deep/${ch.slug}/index.html`,
    path: ch.path,
    nav: 'DEEP',
    deep: ch.slug,
    title: `${ch.num}. ${ch.title} | Agents in Production | Human-Led Enterprise`,
    description: ch.summary,
    sitemap: true,
    priority: '0.8',
  })),
  {
    src: 'build.html', out: 'build/index.html', path: '/build/', nav: 'BUILD', buildTrack: 'hub',
    title: 'Build Your Own Agent: A Lane for Individual Builders | Human-Led Enterprise',
    description:
      'A practical lane for one person building AI agents for their own work: first agent, staying safe from the lethal trifecta, checking 30 runs, and knowing when it becomes a work tool.',
    sitemap: true, priority: '0.9',
  },
  ...BUILD_PAGES.map((bp) => ({
    src: `build-${bp.slug}.html`,
    out: `build/${bp.slug}/index.html`,
    path: bp.path,
    nav: 'BUILD',
    buildTrack: bp.slug,
    title: `${bp.num}. ${bp.title} | Build Your Own Agent | Human-Led Enterprise`,
    description: bp.summary,
    sitemap: true,
    priority: '0.8',
  })),
  {
    src: 'reimagine.html', out: 'reimagine/index.html', path: '/reimagine/', nav: 'BLUEPRINTS', vz: true,
    title: 'Reimagine Your Operations: Apply the Book to Your Estate | Human-Led Enterprise',
    description:
      'Describe your core systems, value streams and readiness. The rules of The Autonomous Enterprise show your archetype, foundations gate, engine routing, phases, first pilots and top risks.',
    sitemap: true, priority: '0.9',
  },
  {
    src: 'atlas.html', out: 'atlas/index.html', path: '/atlas/', nav: 'BLUEPRINTS',
    title: 'The Enterprise Atlas Film: Every Function, One Case Each | Human-Led Enterprise',
    description:
      'One film with chapters: record to report, invoice to cash, procurement, supply, service, people, IT, tax, EHS, partners and more. Agents act inside limits; people decide.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'roadmap.html', out: 'roadmap/index.html', path: '/roadmap/', nav: 'BLUEPRINTS',
    title: 'The Roadmap as a Transit Map: Four Lines, Five Gates | Human-Led Enterprise',
    description:
      'An interactive transit map of the 30-month plan from Chapter 26: data, harness, agents and change run across five phases, and every gate is an interchange where all four lines meet.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'architecture.html', out: 'architecture/index.html', path: '/architecture/', nav: 'BLUEPRINTS', bp: 'architecture',
    title: 'Reference Architecture for Agent-Operated Work | Human-Led Enterprise',
    description:
      'An interactive layered reference architecture: channels, human command, orchestration, agents, the model portfolio, the ten-part harness, tools, data and assurance.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'workflows.html', out: 'workflows/index.html', path: '/workflows/', nav: 'BLUEPRINTS', bp: 'workflows', vz: true,
    title: 'Reimagined Workflows as Swimlanes | Human-Led Enterprise',
    description:
      'Nine enterprise workflows reimagined for agents: today versus reimagined swimlanes with autonomy levels, models, embedded controls and failure injection.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'controls.html', out: 'controls/index.html', path: '/controls/', nav: 'BLUEPRINTS', bp: 'controls',
    title: 'Controls Library for AI Agents | Human-Led Enterprise',
    description:
      'A filterable library of controls for AI agents, voice, IoT and physical AI, mapped to NIST AI RMF, the EU AI Act, OWASP LLM Top 10, SOX ITGC, ISO/IEC 42001, IEC 62443 and ISO 10218.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'designer.html', out: 'designer/index.html', path: '/designer/', nav: 'BLUEPRINTS', bp: 'designer',
    title: 'Workflow Designer: Autonomy Ceilings and Controls | Human-Led Enterprise',
    description:
      'Design an agentic workflow step by step: get the autonomy ceiling per step, the weakest link, the required controls, a swimlane and an exportable blueprint.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'trace.html', out: 'blueprints/trace/index.html', path: '/blueprints/trace/', nav: 'BLUEPRINTS', bp: 'trace',
    title: 'Decision Trace Viewer for Multi-Agent Work | Human-Led Enterprise',
    description:
      'Explore an illustrative multi-agent decision trace: which agent acted, which control fired, what went to a person. Compare a baseline with a fault-injected run, or load your own trace.',
    sitemap: true, priority: '0.7',
  },
  {
    src: 'loops.html', out: 'blueprints/loops/index.html', path: '/blueprints/loops/', nav: 'BLUEPRINTS', bp: 'loops',
    title: 'Self-Improving Loops for Agents and Workflows | Human-Led Enterprise',
    description:
      'How a human-led, agent-operated enterprise improves its own agents safely: expand, guard, decide, measure, contract, reframe. A live operations room where you make the calls.',
    sitemap: true, priority: '0.7',
  },
  {
    src: 'graphs.html', out: 'blueprints/graphs/index.html', path: '/blueprints/graphs/', nav: 'BLUEPRINTS', bp: 'graphs',
    title: 'Knowledge Graph, Skill Graph and the Enterprise Brain | Human-Led Enterprise',
    description:
      'A real knowledge graph built from sample AP data, a skill graph of what each agent may do, an enterprise brain, and how a plant namespace grows into a knowledge graph agents walk graph-first.',
    sitemap: true, priority: '0.7',
  },
  {
    src: 'models.html', out: 'blueprints/models/index.html', path: '/blueprints/models/', nav: 'BLUEPRINTS', bp: 'models', vz: true,
    title: 'Models: GPT-class, Tabular, Voice, Vision and Physical AI in the Solution Framework | Human-Led Enterprise',
    description:
      'Every model family an agent-operated enterprise uses, from the book: what each is good at, an example, its autonomy level, how it is evaluated and where it sits in the architecture.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'design.html', out: 'blueprints/design/index.html', path: '/blueprints/design/', nav: 'BLUEPRINTS', bp: 'design', vz: true,
    title: 'Design Choices: Tabular Models, Retrieval, Evals, Security, Inference and Thresholds | Human-Led Enterprise',
    description:
      'Six design choices from the book: tabular foundation models, retrieval and grounding, evals and audit trails, agent security, inference routing and budgets, and which steps go to models or rules.',
    sitemap: true, priority: '0.7',
  },
  {
    src: 'organization.html', out: 'blueprints/organization/index.html', path: '/blueprints/organization/', nav: 'BLUEPRINTS', bp: 'organization', vz: true,
    title: 'Organization: Humans and Agents, Delegation and the Capability Matrix | Human-Led Enterprise',
    description:
      'How the org changes when agents do the work, from the book: roles, pods, decision rights, autonomy levels, incomplete information, who does what, and trust in internal and external agents.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'operations.html', out: 'blueprints/operations/index.html', path: '/blueprints/operations/', nav: 'BLUEPRINTS', bp: 'operations', vz: true,
    title: 'Operating Agents: Audits, Observability, Reliability and Pipelines | Human-Led Enterprise',
    description:
      'Running agents in production, from the book: what to trace, dashboards, the agent registry, audits, guardian agents, the kill switch, SLOs, incidents, demotion, and the skill, agent and release pipelines.',
    sitemap: true, priority: '0.7',
  },
  {
    src: 'team.html', out: 'blueprints/team/index.html', path: '/blueprints/team/', nav: 'BLUEPRINTS',
    title: 'Agent Operations Team: Every Agent by Department, with Autonomy Levels | Human-Led Enterprise',
    description:
      'Every agent the book names, in eleven departments from finance to safety: what each does, its limits, owner, KPIs, exception path and each task with its autonomy level.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'leaders.html', out: 'leaders/index.html', path: '/leaders/',
    title: 'Questions Leaders Ask About AI Agents | Human-Led Enterprise',
    description:
      'Practical answers for leaders: how much to fund, what to fund first, how to govern, hire and upskill, how far to trust an agent and how to stay in control. With tools.',
    sitemap: true, priority: '0.9',
  },
  {
    src: 'ideas.html', out: 'ideas/index.html', path: '/ideas/', nav: 'IDEAS',
    title: 'Ideas from The Autonomous Enterprise | Human-Led Enterprise',
    description:
      'Ideas from The Autonomous Enterprise by Hemanth Reganti: autonomy is earned when value compounds faster than risk. Human-led, agent-operated.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'findings.html', out: 'findings/index.html', path: '/findings/', nav: 'IDEAS',
    title: 'Eight Findings from The Autonomous Enterprise | Human-Led Enterprise',
    description:
      'Eight numbered findings from The Autonomous Enterprise by Hemanth Reganti: the five decisions, L0 to L5 autonomy, the harness, the weakest link, the kill switch and whether it pays.',
    sitemap: true, priority: '0.8',
  },
  {
    src: 'check.html', out: 'check/index.html', path: '/check/', nav: 'CHECK',
    title: '2-Minute Readiness Check | The Autonomous Enterprise | Human-Led Enterprise',
    description:
      'Eight questions based on The Autonomous Enterprise. Find your operating level on the L0 to L5 scale and your biggest gap in two minutes.',
    sitemap: true, priority: '0.9',
  },
  {
    src: 'lab.html', out: 'lab/index.html', path: '/lab/', nav: 'LAB',
    title: 'Research Lab | The Autonomous Enterprise | Human-Led Enterprise',
    description:
      'Ask a question about running a company with AI agents. Workers AI proposes a solution grounded only in The Autonomous Enterprise and its eight findings, with citations.',
    sitemap: true, priority: '0.9',
  },
  {
    src: 'contact.html', out: 'contact/index.html', path: '/contact/',
    title: 'Contact | Hemanth Reganti | Human-Led Enterprise',
    description: 'Book a talk, request advisory, or arrange a media or podcast interview with Hemanth Reganti, author of The Autonomous Enterprise. Press kit and bios.',
    sitemap: true, priority: '0.6',
  },
  {
    src: 'book.html', out: 'book/index.html', path: '/book/', nav: 'BOOK', vz: true,
    title: 'The Book | The Autonomous Enterprise by Hemanth Reganti',
    description:
      'Inside The Autonomous Enterprise: the L0 to L5 autonomy scale, guardrails, domain chapters, business case and a 30-month roadmap. Who it is for and where to buy.',
    sitemap: true, priority: '0.9',
  },
  {
    src: 'about.html', out: 'about/index.html', path: '/about/', nav: 'ABOUT',
    title: 'About Hemanth Reganti | Human-Led Enterprise',
    description:
      'Hemanth Reganti: author of The Autonomous Enterprise, speaker and advisor on human-led, agent-operated enterprises.',
    sitemap: true, priority: '0.7',
  },
  {
    src: 'talk.html', out: 'talk/index.html', path: '/talk/', nav: 'TALK',
    title: 'Talk to the Book | The Autonomous Enterprise',
    description:
      'Ask The Autonomous Enterprise in your own words. An agent searches the book, cites chapters, suggests pages and shows every step it takes.',
    sitemap: true, priority: '0.7',
  },
  {
    src: 'thanks.html', out: 'thanks/index.html', path: '/thanks/',
    title: 'Thank you | Human-Led Enterprise', description: BASE_DESCRIPTION, robots: 'noindex, follow',
  },
  {
    src: '404.html', out: '404.html', path: '/404.html',
    title: 'Page not found | Human-Led Enterprise', description: BASE_DESCRIPTION, robots: 'noindex, follow',
  },
];

// Pages that already show a Talk to the book button in view get no floating one.
export const NO_FAB = ['/', '/talk/', '/contact/', '/reimagine/'];

const read = (p) => readFileSync(p, 'utf8');
const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);

function assetUrl(rel) {
  return `/assets/${rel}?v=${hash(readFileSync(join(SRC, 'assets', rel)))}`;
}

function coverPicture({ priority, sizes = '(min-width: 56rem) 30rem, 82vw' }) {
  const loading = priority ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  return `<picture>
        <source type="image/webp" srcset="${assetUrl('images/cover-400.webp')} 400w, ${assetUrl('images/cover-800.webp')} 800w, ${assetUrl('images/cover-1200.webp')} 1200w" sizes="${sizes}">
        <img class="cover-img" src="${assetUrl('images/cover-800.jpg')}" srcset="${assetUrl('images/cover-400.jpg')} 400w, ${assetUrl('images/cover-800.jpg')} 800w, ${assetUrl('images/cover-1200.jpg')} 1200w" sizes="${sizes}" width="800" height="1280" alt="Cover of The Autonomous Enterprise: How Leaders Build, Govern, and Scale the Agent-Run Company, by Hemanth Reganti" ${loading}>
      </picture>`;
}

const HERO_COVER_SIZES = '(min-width: 56rem) 20rem, 11rem';

const PORTRAIT_ALT = 'Hemanth Reganti, author of The Autonomous Enterprise, in a blue suit, speaking at a podium';

function portraitPicture(sizes) {
  return `<picture>
        <source type="image/webp" srcset="${assetUrl('images/portrait-480.webp')} 480w, ${assetUrl('images/portrait-960.webp')} 960w" sizes="${sizes}">
        <img class="portrait-img" src="${assetUrl('images/portrait-960.jpg')}" srcset="${assetUrl('images/portrait-480.jpg')} 480w, ${assetUrl('images/portrait-960.jpg')} 960w" sizes="${sizes}" width="960" height="1200" alt="${PORTRAIT_ALT}" loading="lazy" decoding="async">
      </picture>`;
}

function jsonLd() {
  const person = {
    '@type': 'Person',
    '@id': `${SITE_URL}/#author`,
    name: 'Hemanth Reganti',
    jobTitle: 'Author, speaker and advisor',
    knowsAbout: ['Human-led, agent-operated enterprises', 'AI agent governance', 'Enterprise autonomy'],
    description:
      'Author of "The Autonomous Enterprise" and speaker and advisor on human-led, agent-operated enterprises.',
    url: `${SITE_URL}/about/`,
    image: { '@type': 'ImageObject', url: `${SITE_URL}/assets/images/portrait-960.jpg`, width: 960, height: 1200, caption: 'Hemanth Reganti' },
    sameAs: [LINKEDIN],
    alumniOf: [
      { '@type': 'EducationalOrganization', name: 'Harvard Business School' },
    ],
  };
  const book = {
    '@type': 'Book',
    '@id': `${SITE_URL}/#book`,
    name: 'The Autonomous Enterprise',
    alternativeHeadline: 'How Leaders Build, Govern, and Scale the Agent-Run Company',
    description:
      'Frameworks like LangChain solve the engineering problem of AI agents. This book solves the management problem.',
    author: { '@id': `${SITE_URL}/#author` },
    inLanguage: 'en',
    bookEdition: 'First edition',
    datePublished: '2026-11',
    image: `${SITE_URL}/assets/images/cover-800.jpg`,
    url: `${SITE_URL}/`,
    workExample: [
      {
        '@type': 'Book',
        bookFormat: 'https://schema.org/Paperback',
        isbn: '9798142205612',
      },
      {
        '@type': 'Book',
        bookFormat: 'https://schema.org/EBook',
      },
    ],
  };
  const site = { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/`, publisher: { '@id': `${SITE_URL}/#author` } };
  const graph = { '@context': 'https://schema.org', '@graph': [book, person, site] };
  return `<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>\n`;
}

function expandPartials(html, depth = 0) {
  if (depth > 10) throw new Error('Partial nesting too deep');
  return html.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
    const p = join(SRC, 'partials', `${name}.html`);
    if (!existsSync(p)) throw new Error(`Missing partial: ${name}`);
    return expandPartials(read(p).trimEnd(), depth + 1);
  });
}

function fill(html, vars) {
  const out = html.replace(/\{\{([A-Z_]+)\}\}/g, (m, key) => (key in vars ? vars[key] : m));
  const left = out.match(/\{\{[^}]*\}\}/);
  if (left) throw new Error(`Unfilled placeholder ${left[0]}`);
  return out;
}

// Bundle the guide's knowledge pack into the Pages Function at build time.
export const KNOWLEDGE_SRC = join(ROOT, 'content', 'agent-knowledge.md');
export const KNOWLEDGE_OUT = join(ROOT, 'lib', 'knowledge.generated.ts');

function writeKnowledge() {
  // The team section comes from src/assets/data/team.js, the same file /blueprints/team/ renders.
  const md = `${read(KNOWLEDGE_SRC).trim()}\n\n${teamKnowledge(loadTeam(join(SRC, 'assets')))}`;
  writeFileSync(
    KNOWLEDGE_OUT,
    `// Generated by scripts/build.mjs from content/agent-knowledge.md and src/assets/data/team.js. Do not edit.\nexport const KNOWLEDGE = ${JSON.stringify(md)};\n`,
  );
}

// A recorded real run of the improvement loop on /blueprints/loops/: the event log the browser received from the
// production agents, captured by tools/record-loop-run.mjs. Shipped as a script (no fetch) and as no-JS text.
export const RECORDING_SRC = join(ROOT, 'content', 'loops-recorded-run.json');

export function recordingExcerpt(rec, max = 16) {
  if (!rec || !Array.isArray(rec.transcript)) return [];
  const names = { proposer: 'Proposer agent (AI)', supervisor: 'Supervisor agent (AI)', harness: 'Guardrail harness (code)', evaluator: 'Evaluator (code)', archivist: 'Archivist (code)' };
  const out = [];
  for (const it of rec.transcript) {
    if (it.k === 'ev' && it.ev.t === 'say' && names[it.ev.agent]) out.push([names[it.ev.agent], it.ev.text]);
    else if (it.k === 'you') out.push(['You', it.text]);
    // Replies to an instruction come from the AI agents voicing each role, code roles included.
    else if (it.k === 'agents') { out.push(['You', it.instruction]); for (const t of it.turns || []) if (names[t.a]) out.push([`${names[t.a].replace(/ \((AI|code)\)$/, '')} (AI reply)`, t.text]); }
  }
  return out.slice(0, max);
}

function writeRecording() {
  const rec = existsSync(RECORDING_SRC) ? JSON.parse(read(RECORDING_SRC)) : null;
  const js = `/* Generated by scripts/build.mjs from content/loops-recorded-run.json. A real production run, recorded. */\n(function (g) { var AE = g.AE = g.AE || {}; AE.loopsRecorded = ${JSON.stringify(rec).replace(/</g, '\\u003c')}; })(typeof window !== 'undefined' ? window : globalThis);\n`;
  writeFileSync(join(DIST, 'assets', 'loops-recorded.js'), js);
  const lines = recordingExcerpt(rec).map(([w, t]) => [w, t.replace(/[{}]/g, '')]);
  const html = rec
    ? `<h3 class="lp-h3">${esc(rec.label)}</h3>\n      <p>The first lines of a real run against this site&rsquo;s agents, as recorded. Turn on JavaScript to replay all of it or start your own.</p>\n      <ol class="lp-transcript">\n${lines.map(([who, t]) => `        <li><b>${esc(who)}:</b> ${esc(t)}</li>`).join('\n')}\n      </ol>`
    : '<p>Turn on JavaScript to start a run.</p>';
  return { url: `/assets/loops-recorded.js?v=${hash(js)}`, html };
}

// The knowledge graph, skill graph and brain map: rebuilt from committed data and code, then shipped as a script.
function writeGraphsScript() {
  writeGraphs();
  const js = `/* Generated by scripts/build.mjs from src/assets/data/graphs.json (tools/build-graphs.mjs). */\n(function (g) { var AE = g.AE = g.AE || {}; AE.graphs = ${JSON.stringify(buildGraphs()).replace(/</g, '\\u003c')}; })(typeof window !== 'undefined' ? window : globalThis);\n`;
  writeFileSync(join(DIST, 'assets', 'graphs-data.js'), js);
  return `/assets/graphs-data.js?v=${hash(js)}`;
}

// The Reimagine tool's rule engine, run at build time so the page ships the Meridian result as static HTML.
export function loadReimagine() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read(join(SRC, 'assets', 'reimagine-core.js')), ctx, { filename: 'reimagine-core.js' });
  return ctx.window.AE.reimagine;
}

function reimagineVars() {
  const R = loadReimagine();
  const r = R.compute(R.MERIDIAN);
  const g = r.foundations.gate;
  const home = `<ul class="rm-home-facts">
        <li><b>Closest archetype</b> ${R.esc(r.archetype.a.name)}: the hardest estate, with two legacy ERPs, a mainframe and 620 interfaces.</li>
        <li><b>Invest first in</b> ${R.esc(g ? g.name : 'Agents')}. A board that funds agents first and data second pays twice.</li>
        <li><b>First three pilots</b> ${R.esc(r.pilots.map((p) => p.d.d).join('; '))}.</li>
        <li><b>Top risk</b> ${R.esc(r.risks[0].id)} ${R.esc(r.risks[0].name.toLowerCase())}.</li>
      </ul>`;
  return {
    RM_INPUTS: R.renderInputs(R.MERIDIAN),
    RM_RESULTS: R.renderResults(r),
    RM_STRIP: R.esc(R.strip(r)),
    RM_TALK: `/talk/?q=${encodeURIComponent(R.summary(r))}`,
    RM_HOME: home,
  };
}

// Findings 01-08 and readiness check data (ported from ae-ideas-site/src/content.py).
export const FINDINGS_CHECK_SRC = join(ROOT, 'content', 'findings-check.json');

function writeCheckData() {
  const raw = JSON.parse(read(FINDINGS_CHECK_SRC));
  const check = { ...raw.check, site: SITE_URL, amazon: AMAZON_PAPERBACK, guide: '/talk/' };
  const js = `/* Generated by scripts/build.mjs from content/findings-check.json. */\nvar CHECK = ${JSON.stringify(check).replace(/</g, '\\u003c')};\n`;
  writeFileSync(join(DIST, 'assets', 'check-data.js'), js);
  return `/assets/check-data.js?v=${hash(js)}`;
}

function findingsVars() {
  const raw = JSON.parse(read(FINDINGS_CHECK_SRC));
  const toc = raw.findings
    .map((f) => `<li><a href="#${esc(f.slug)}"><span>${esc(f.n)}</span> ${esc(f.short)}</a></li>`)
    .join('\n        ');
  const html = raw.findings
    .map((f) => {
      const paras = f.paras.map((p) => `<p>${esc(p)}</p>`).join('\n          ');
      return `<article class="fn-item" id="${esc(f.slug)}">
        <p class="fn-num" aria-hidden="true">${esc(f.n)}</p>
        <h2><span class="visually-hidden">Finding ${esc(f.n)}: </span>${esc(f.head)}</h2>
        <div class="fn-summary">
          ${paras}
        </div>
        <details class="fn-deep">
          <summary>${esc(f.explore)}</summary>
          <div>${f.deep}</div>
        </details>
        <p class="fn-meta"><b>In the book:</b> ${esc(f.chapters)}${FINDING_DEEP_MAP[f.slug] ? ` &middot; <b>Deep dive:</b> <a href="${FINDING_DEEP_MAP[f.slug].path}">${esc(FINDING_DEEP_MAP[f.slug].label)}</a>` : ''}</p>
      </article>`;
    })
    .join('\n      ');
  return { FINDINGS_TOC: toc, FINDINGS_HTML: html };
}

export function build() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  writeGraphs();
  cpSync(join(SRC, 'assets'), join(DIST, 'assets'), { recursive: true, filter: (f) => !f.includes(`${join('images', 'source')}`) });
  writeKnowledge();
  for (const f of readdirSync(join(SRC, 'static'))) cpSync(join(SRC, 'static', f), join(DIST, f), { recursive: true });

  const layout = read(join(SRC, 'partials', 'layout.html'));
  const assetVersion = hash(['styles.css', 'early.js', 'site.js', 'guide.js', 'blueprints.js', 'graphs.js', 'graphs.css', 'uns-core.js', 'uns.js', 'uns.css', 'intake.js', 'intake.css', 'models.js', 'models.css', 'org.js', 'reimagine-core.js', 'reimagine.js', 'reimagine.css', 'check-core.js', 'check-ui.js', 'check.css', 'lab-ui.js', 'lab.css', 'findings.css', 'deep.css', 'deep-bpe.js', 'deep-lora.js', 'deep-tier.js', 'deep-evals.js', 'build-trifecta.js', 'deep-labs.js', 'deep-build-labs.js', 'atlas.css', 'atlas.js', 'roadmap.css', 'roadmap.js', ...BP_DATA_FILES].map((f) => read(join(SRC, 'assets', f))).join(''));

  const bpVars = blueprintVars(join(SRC, 'assets'));
  const recording = writeRecording();
  const graphsData = writeGraphsScript();
  const checkData = writeCheckData();
  const fnVars = findingsVars();
  const grVars = graphsVars(buildGraphs());
  const unVars = unsVars(join(SRC, 'assets'));
  const rmVars = reimagineVars();
  const tmVars = teamVars(join(SRC, 'assets'));
  const bpScripts = [...BP_DATA_FILES, 'blueprints.js'].map((f) => `<script src="${assetUrl(f)}" defer></script>\n`).join('');

  for (const page of PAGES) {
    const body = expandPartials(read(join(SRC, 'pages', page.src)).trim());
    const vars = {
      TITLE: page.title,
      OG_TITLE: page.ogTitle || page.title,
      DESCRIPTION: page.description,
      ROBOTS: page.robots || 'index, follow',
      CANONICAL: `${SITE_URL}${page.path}`,
      OG_TYPE: page.ogType || 'website',
      SITE_URL,
      ASSET_VERSION: assetVersion,
      JSONLD: page.jsonld ? jsonLd() : '',
      HEAD_EXTRA: page.src === 'index.html'
        ? `<link rel="preload" as="image" type="image/webp" imagesrcset="${assetUrl('images/cover-400.webp')} 400w, ${assetUrl('images/cover-800.webp')} 800w, ${assetUrl('images/cover-1200.webp')} 1200w" imagesizes="${HERO_COVER_SIZES}" fetchpriority="high">\n`
        : page.src === 'reimagine.html'
          ? `<link rel="stylesheet" href="${assetUrl('reimagine.css')}">\n<script src="${assetUrl('reimagine-core.js')}" defer></script>\n<script src="${assetUrl('reimagine.js')}" defer></script>\n`
        : page.src === 'roadmap.html'
          ? `<link rel="stylesheet" href="${assetUrl('roadmap.css')}">\n<script src="${assetUrl('roadmap.js')}" defer></script>\n`
        : page.src === 'atlas.html'
          ? `<link rel="stylesheet" href="${assetUrl('atlas.css')}">\n<script src="${assetUrl('atlas.js')}" defer></script>\n`
        : page.src === 'team.html'
          ? `<link rel="stylesheet" href="${assetUrl('models.css')}">\n<link rel="stylesheet" href="${assetUrl('team.css')}">\n<script src="${assetUrl(TEAM_DATA_FILE)}" defer></script>\n<script src="${assetUrl('team-ui.js')}" defer></script>\n`
        : page.src === 'frameworks.html'
          ? `<script src="${assetUrl('frameworks.js')}" defer></script>\n`
          : page.bp ? bpScripts + (page.src === 'workflows.html' ? `<link rel="stylesheet" href="${assetUrl('sim.css')}">\n<script src="${assetUrl('sim-core.js')}" defer></script>\n<script src="${assetUrl('sim.js')}" defer></script>\n`
            : page.src === 'trace.html' ? `<link rel="stylesheet" href="${assetUrl('trace.css')}">\n<script src="${assetUrl('trace-core.js')}" defer></script>\n<script src="${assetUrl('trace.js')}" defer></script>\n`
            : page.src === 'graphs.html' ? `<link rel="stylesheet" href="${assetUrl('graphs.css')}">\n<script src="${graphsData}" defer></script>\n<script src="${assetUrl('graphs.js')}" defer></script>\n<link rel="stylesheet" href="${assetUrl('uns.css')}">\n<script src="${assetUrl('uns-core.js')}" defer></script>\n<script src="${assetUrl('uns.js')}" defer></script>\n`
            : ['models.html', 'design.html'].includes(page.src) ? `<link rel="stylesheet" href="${assetUrl('models.css')}">\n<script src="${assetUrl('models.js')}" defer></script>\n`
            : page.src === 'organization.html' ? `<link rel="stylesheet" href="${assetUrl('models.css')}">\n<script src="${assetUrl('org.js')}" defer></script>\n`
            : page.src === 'operations.html' ? `<link rel="stylesheet" href="${assetUrl('models.css')}">\n`
            : page.src === 'loops.html' ? `<link rel="stylesheet" href="${assetUrl('loops.css')}">\n<script src="${assetUrl('loops-live.js')}" defer></script>\n<script src="${recording.url}" defer></script>\n<script src="${assetUrl('loops.js')}" defer></script>\n` : '')
            : ['contact.html', 'speaking.html'].includes(page.src)
              ? `<link rel="stylesheet" href="${assetUrl('intake.css')}">\n<script src="${assetUrl('intake.js')}" defer></script>\n`
            : page.src === 'leaders.html'
              ? `<link rel="stylesheet" href="${assetUrl('leaders.css')}">\n<script src="${assetUrl('leaders.js')}" defer></script>\n`
            : page.src === 'findings.html'
              ? `<link rel="stylesheet" href="${assetUrl('findings.css')}">\n`
            : page.src === 'check.html'
              ? `<link rel="stylesheet" href="${assetUrl('check.css')}">\n<script src="${checkData}" defer></script>\n<script src="${assetUrl('check-core.js')}" defer></script>\n<script src="${assetUrl('check-ui.js')}" defer></script>\n`
            : page.src === 'lab.html'
              ? `<link rel="stylesheet" href="${assetUrl('lab.css')}">\n<script src="${assetUrl('lab-ui.js')}" defer></script>\n`
            : page.deep
              ? `<link rel="stylesheet" href="${assetUrl('deep.css')}">\n` +
                (page.deep === 'inside-an-llm' ? `<script src="${assetUrl('deep-bpe.js')}" defer></script>\n` : '') +
                (page.deep === 'small-models' ? `<script src="${assetUrl('deep-lora.js')}" defer></script>\n` : '') +
                (page.deep === 'builder-lane' ? `<script src="${assetUrl('deep-tier.js')}" defer></script>\n<script src="${assetUrl('deep-build-labs.js')}" defer></script>\n` : '') +
                (page.deep === 'evals-from-errors' ? `<script src="${assetUrl('deep-evals.js')}" defer></script>\n<script src="${assetUrl('deep-build-labs.js')}" defer></script>\n` : '') +
                (['inside-an-llm', 'knowledge', 'guardrails-and-red-teaming', 'unlearning', 'small-models'].includes(page.deep) ? `<script src="${assetUrl('deep-labs.js')}" defer></script>\n` : '')
            : page.buildTrack
              ? `<link rel="stylesheet" href="${assetUrl('deep.css')}">\n` +
                (page.buildTrack === 'stay-safe' ? `<script src="${assetUrl('build-trifecta.js')}" defer></script>\n<script src="${assetUrl('deep-build-labs.js')}" defer></script>\n` : '') +
                (page.buildTrack === 'check-it' ? `<script src="${assetUrl('deep-evals.js')}" defer></script>\n<script src="${assetUrl('deep-build-labs.js')}" defer></script>\n` : '') +
                (page.buildTrack === 'take-it-to-work' ? `<script src="${assetUrl('deep-tier.js')}" defer></script>\n<script src="${assetUrl('deep-build-labs.js')}" defer></script>\n` : '')
              : '',
      NAV_SPEAKING: page.nav === 'SPEAKING' ? ' aria-current="page"' : '',
      NAV_IDEAS: page.nav === 'IDEAS' ? ' aria-current="page"' : '',
      NAV_BLUEPRINTS: page.nav === 'BLUEPRINTS' ? ' aria-current="page"' : '',
      NAV_DEEP: page.nav === 'DEEP' ? ' aria-current="page"' : '',
      NAV_BUILD: page.nav === 'BUILD' ? ' aria-current="page"' : '',
      NAV_CHECK: page.nav === 'CHECK' ? ' aria-current="page"' : '',
      NAV_LAB: page.nav === 'LAB' ? ' aria-current="page"' : '',
      DEEP_SUBNAV: page.deep ? deepSubnav(page.deep) : '',
      DEEP_CRUMB: page.deep && page.deep !== 'hub' ? deepCrumb(page.deep) : '',
      DEEP_PAGER: page.deep && page.deep !== 'hub' ? deepPager(page.deep) : '',
      DEEP_CARDS: page.deep === 'hub' ? deepCards() : '',
      BUILD_SUBNAV: page.buildTrack ? buildSubnav(page.buildTrack) : '',
      BUILD_CRUMB: page.buildTrack && page.buildTrack !== 'hub' ? buildCrumb(page.buildTrack) : '',
      BUILD_PAGER: page.buildTrack && page.buildTrack !== 'hub' ? buildPager(page.buildTrack) : '',
      BUILD_CARDS: page.buildTrack === 'hub' ? buildCards() : '',
      BP_SUBNAV: page.bp ? subnav(page.bp) : page.src === 'reimagine.html' ? subnav('reimagine') : page.src === 'team.html' ? subnav('team') : '',
      BP_CRUMB: page.bp ? breadcrumb(page.bp) : '',
      BP_PAGER: page.bp ? pager(page.bp) : '',
      ...bpVars,
      ...grVars,
      ...unVars,
      ...rmVars,
      ...tmVars,
      ...fnVars,
      GRAPHS_JSON_URL: assetUrl('data/graphs.json'),
      NAV_BOOK: page.nav === 'BOOK' ? ' aria-current="page"' : '',
      NAV_ABOUT: page.nav === 'ABOUT' ? ' aria-current="page"' : '',
      // The floating button only where no Talk to the book button is already in view on arrival.
      GUIDE_FAB: NO_FAB.includes(page.path) ? '' : read(join(SRC, 'partials', 'guide-fab.html')).trimEnd(),
      BODY_CLASS: NO_FAB.includes(page.path) ? '' : ' class="has-fab"',
      NAV_TALK: page.nav === 'TALK' ? ' aria-current="page"' : '',
      PORTRAIT_BAND: portraitPicture('(min-width: 56rem) 34rem, 90vw'),
      PORTRAIT_LINE: portraitPicture('(min-width: 40rem) 11rem, 7rem'),
      PORTRAIT_SPEAKING: portraitPicture('(min-width: 56rem) 26rem, 90vw'),
      PORTRAIT_ABOUT: portraitPicture('(min-width: 56rem) 32rem, 90vw'),
      PORTRAIT_THUMB: assetUrl('images/portrait-480.jpg'),
      COVER_HERO: coverPicture({ priority: true, sizes: HERO_COVER_SIZES }),
      COVER_BOOK: coverPicture({ priority: false }),
      COVER_THUMB: assetUrl('images/cover-400.jpg'),
      SITE_NAME,
      THESIS: quoteCard(0, { tag: 'div' }),
      QUOTES_ALL: QUOTES.map((_, i) => quoteCard(i)).join('\n      '),
      QUOTES_STRIP: STRIP.map((i) => quoteCard(i)).join('\n      '),
      BIO_SHORT, BIO_LONG,
      LOOP_RECORDING: recording.html,
      AP_SAMPLE_URL: assetUrl('data/ap-sample.json'),
      BIO_SHORT_WORDS: String(wordCount(BIO_SHORT)),
      BIO_LONG_WORDS: String(wordCount(BIO_LONG)),
    };
    // Visuals for leaders (storyboard pictures, Today vs Transformed calculators, maps): one engine, any page.
    if (page.vz) vars.HEAD_EXTRA += `<link rel="stylesheet" href="${assetUrl('vz.css')}">\n<script src="${assetUrl('vz-core.js')}" defer></script>\n<script src="${assetUrl('vz.js')}" defer></script>\n`;
    const html = fill(expandPartials(layout).replace('{{BODY}}', body), vars);
    const outPath = join(DIST, page.out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, html);
  }

  const urls = PAGES.filter((p) => p.sitemap)
    .map((p) => `  <url>\n    <loc>${SITE_URL}${p.path}</loc>\n    <priority>${p.priority}</priority>\n  </url>`)
    .join('\n');
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /thanks/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  checkDeepDist(DIST, KNOWLEDGE_SRC);
  return relative(ROOT, DIST);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`Built ${build()} for ${SITE_URL}`);
}
