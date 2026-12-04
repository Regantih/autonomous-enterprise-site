// Static (no-JS) HTML for /blueprints/graphs/#uns, rendered from the same uns-core.js the browser runs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export function loadUns(assetsDir) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(assetsDir, 'uns-core.js'), 'utf8'), ctx, { filename: 'uns-core.js' });
  return ctx.window.AE.uns;
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function unsVars(assetsDir) {
  const U = loadUns(assetsDir);
  const inNs = U.order().filter((id) => U.inNamespace(id));
  const tree = inNs.map((id) => {
    const n = U.byId[id];
    const pad = '  '.repeat(U.depth(id));
    const tags = (n.tags || []).map((t) => `\n${pad}  /${esc(t.n)} = ${esc(U.valueText(t))}${t.q ? ` (${esc(t.q)})` : ''}`).join('');
    return `${pad}${esc(n.slug)}  <span>${esc(n.label)}</span>${tags}`;
  }).join('\n');
  const edges = U.data.edges.map((e) => `<tr><td>${esc(U.byId[e.s].label)}</td><td>${esc(U.REL[e.r].label)}</td><td>${esc(U.byId[e.t].label)}</td></tr>`).join('');
  const walk = U.walk(U.questions[0]);
  return {
    UNS_NODES: String(U.data.nodes.length),
    UNS_TOPICS: String(U.totalTopics),
    UNS_EDGES: String(U.data.edges.length),
    UNS_STATIC: `<details class="gr-alt"><summary>The namespace as text (${U.totalTopics} topics)</summary><pre class="un-static-tree">${tree}</pre></details>
    <details class="gr-alt"><summary>The ${U.data.edges.length} typed edges the knowledge graph adds</summary><div class="fw-table-wrap" tabindex="0" role="region" aria-label="Typed edges"><table class="fw-table gr-table"><thead><tr><th scope="col">From</th><th scope="col">Edge</th><th scope="col">To</th></tr></thead><tbody>${edges}</tbody></table></div></details>`,
    UNS_NOSCRIPT_ANSWER: walk.answer.map((a) => `<p>${esc(a)}</p>`).join(''),
  };
}
