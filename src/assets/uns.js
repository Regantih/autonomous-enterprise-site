/* From namespace to knowledge graph, on /blueprints/graphs/#uns.
   One small plant graph shown three ways (plain graph, namespace tree, tree plus typed edges) and the graph-first
   agent walk. Every answer is computed by AE.uns.walk in this tab over the illustrative snapshot in uns-core.js.
   No network call, no model call, no storage. */
(function () {
  'use strict';
  var U = window.AE && window.AE.uns;
  if (!U) return;
  var NS = 'http://www.w3.org/2000/svg';
  var ROW = 28, TOP = 16, PORT = 236, WIDTH = 372;
  var REL_CLASS = { feeds: 'r-feeds', gates: 'r-gates', taps_into: 'r-taps', requests_from: 'r-req', fulfilled_by: 'r-ful' };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function sv(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function clock(ts) { var m = /T(\d\d:\d\d:\d\d)/.exec(ts || ''); return m ? m[1] + ' CST' : ''; }
  var STATUS = { ok: 'Within limit', high: 'Above limit', low: 'Below limit', bad: 'Bad state', backlog: 'Backlog', uncertain: 'Not used: quality uncertain', ref: 'Names another topic' };

  function mount(root) {
    var order = U.order();
    var rowOf = {};
    order.forEach(function (id, i) { rowOf[id] = i + (U.inNamespace(id) ? 0 : 1); });
    var rows = order.length + 1;
    var H = TOP * 2 + rows * ROW;
    var state = { view: 'typed', approved: [], rejected: [], result: null, sel: null };

    root.className = 'un';
    root.innerHTML =
      '<div class="un-views" role="group" aria-label="Show the plant as">' +
        '<button type="button" class="pill" data-view="plain">Plain graph</button>' +
        '<button type="button" class="pill" data-view="tree">Tree (namespace)</button>' +
        '<button type="button" class="pill" data-view="typed">Tree + typed edges</button>' +
      '</div>' +
      '<p class="un-cap" aria-live="polite"></p>' +
      '<div class="un-legend" aria-hidden="true"></div>' +
      '<div class="un-main">' +
        '<div class="un-canvas"></div>' +
        '<aside class="un-panel" aria-live="polite"><p class="gr-hint">Tap or tab to a node to see its topics and edges.</p></aside>' +
      '</div>' +
      '<div class="un-ask">' +
        '<p class="gr-k">Ask the graph-first agent</p>' +
        '<p class="un-sub">Code walks the graph above, step by step, in your browser. It reads only the topics the edges lead to. No AI model is called and nothing is sent.</p>' +
        '<div class="gr-chips un-chips"></div>' +
        '<div class="gr-askrow"><label class="visually-hidden" for="un-q">Your question about the plant</label>' +
          '<input id="un-q" class="gr-askq" type="text" maxlength="120" autocomplete="off" value="' + esc(U.questions[0]) + '">' +
          '<button type="button" class="pill pill-dark un-go">Walk the graph</button></div>' +
        '<fieldset class="un-scope"><legend>This agent may read (least privilege per node)</legend></fieldset>' +
        '<div class="un-out" aria-live="polite"></div>' +
      '</div>';

    // Legend for typed edges.
    var lg = $('.un-legend', root);
    U.REL_ORDER.forEach(function (r) { lg.appendChild(el('span', 'un-lg ' + REL_CLASS[r], '<i></i>' + esc(U.REL[r].label))); });
    lg.appendChild(el('span', 'un-lg r-prop', '<i></i>proposed, awaiting a person'));

    // SVG
    var canvas = $('.un-canvas', root);
    var svg = sv('svg', { class: 'un-svg', viewBox: '0 0 ' + WIDTH + ' ' + H, role: 'group', 'aria-label': 'Meridian Monterrey pump plant graph, illustrative' }, canvas);
    var defs = sv('defs', {}, svg);
    Object.keys(REL_CLASS).concat(['prop', 'hl']).forEach(function (k) {
      var m = sv('marker', { id: 'un-ah-' + k, viewBox: '0 0 8 8', refX: '7', refY: '4', markerWidth: '7', markerHeight: '7', markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, defs);
      sv('path', { d: 'M0,0 L8,4 L0,8 z', class: 'un-ah ' + (REL_CLASS[k] || 'r-' + k) }, m);
    });
    var gTree = sv('g', { class: 'un-tree' }, svg);
    var gArcs = sv('g', { class: 'un-arcs' }, svg);
    var gNodes = sv('g', { class: 'un-nodes' }, svg);
    var gSep = sv('g', { class: 'un-sep' }, svg);
    var nodeEls = {}, pos = {};

    function y(id) { return TOP + rowOf[id] * ROW + ROW / 2; }
    function x(id, view) { return view === 'plain' ? 12 : 12 + U.depth(id) * 16; }

    function draw() {
      var view = state.view;
      [gTree, gArcs, gNodes, gSep].forEach(function (g) { while (g.firstChild) g.removeChild(g.firstChild); });
      svg.setAttribute('class', 'un-svg v-' + view + (state.result ? ' has-walk' : ''));
      var res = state.result;
      var visited = res ? res.visited : [], denied = res ? res.denied.map(function (d) { return d.id; }) : [];
      var badNodes = res ? res.reads.filter(function (r) { return r.status === 'high' || r.status === 'low' || r.status === 'bad' || r.status === 'backlog'; }).map(function (r) { return r.node; }) : [];
      var readNodes = res ? res.reads.map(function (r) { return r.node; }) : [];
      var followed = res ? res.followed.map(function (e) { return e.s + '|' + e.r + '|' + e.t; }) : [];

      // Separator: records outside the namespace.
      var sy = TOP + order.filter(U.inNamespace).length * ROW + ROW / 2;
      sv('line', { x1: 8, x2: WIDTH - 8, y1: sy, y2: sy, class: 'un-sepline' }, gSep);
      var st = sv('text', { x: 12, y: sy - 4, class: 'un-septext' }, gSep);
      st.textContent = 'Outside the namespace: business records';

      order.forEach(function (id) { pos[id] = { x: x(id, view), y: y(id) }; });

      // Contains links: elbows in the tree views, plain lines in the plain graph.
      U.data.nodes.forEach(function (n) {
        if (!n.parent) return;
        var p = pos[n.parent], c = pos[n.id];
        if (view === 'plain') arc(p, c, 'un-plain', null);
        else sv('path', { d: 'M' + p.x + ',' + p.y + ' V' + c.y + ' H' + (c.x - 5), class: 'un-contains' }, gTree);
      });

      // Typed edges (and in the plain graph the same links, all alike).
      var E = U.allEdges(state.approved);
      if (view !== 'tree') {
        E.forEach(function (e) {
          var key = e.s + '|' + e.r + '|' + e.t;
          if (view === 'plain') { arc(pos[e.s], pos[e.t], 'un-plain', null); return; }
          var cls = 'un-edge ' + REL_CLASS[e.r] + (followed.indexOf(key) >= 0 ? ' is-hl' : '') + (e.origin === 'approved' ? ' is-approved' : '');
          arc(pos[e.s], pos[e.t], cls, e.r, U.sentence(e) + (e.origin === 'approved' ? ' (approved by you)' : ''));
        });
        if (res) res.proposals.forEach(function (p) {
          if (state.approved.some(function (a) { return a.s === p.s && a.r === p.r && a.t === p.t; })) return;
          arc(pos[p.s], pos[p.t], 'un-edge r-prop', 'prop', 'Proposed: ' + U.sentence(p));
        });
      }

      // Nodes
      order.forEach(function (id) {
        var n = U.byId[id], p = pos[id];
        var cls = 'un-node k-' + n.kind;
        if (res) {
          if (id === res.target) cls += ' is-target';
          if (readNodes.indexOf(id) >= 0 || visited.indexOf(id) >= 0) cls += ' is-read';
          if (badNodes.indexOf(id) >= 0) cls += ' is-bad';
          if (denied.indexOf(id) >= 0) cls += ' is-denied';
        }
        if (state.sel === id) cls += ' is-sel';
        var g = sv('g', { class: cls, tabindex: '0', role: 'button', 'aria-label': n.label + ', ' + n.kind + (n.tags ? ', ' + n.tags.length + ' topics' : '') }, gNodes);
        if (n.kind === 'order') sv('rect', { x: p.x - 5, y: p.y - 5, width: 10, height: 10, rx: 2 }, g); else sv('circle', { cx: p.x, cy: p.y, r: n.kind === 'device' ? 4 : 5.5 }, g);
        var t = sv('text', { x: p.x + 10, y: p.y + 4 }, g);
        t.textContent = n.label;
        // A leader to the port where typed edges attach.
        if (view === 'plain' || (view === 'typed' && (E.some(function (e) { return e.s === id || e.t === id; }) || (res && res.proposals.some(function (q) { return q.s === id || q.t === id; }))))) {
          var w = 0; try { w = t.getComputedTextLength(); } catch (err) { w = n.label.length * 6.4; }
          if (!w) w = n.label.length * 6.4;
          var x0 = p.x + 14 + w;
          if (x0 < PORT - 2) sv('line', { x1: x0, x2: PORT, y1: p.y, y2: p.y, class: 'un-leader' }, g);
          sv('circle', { cx: PORT, cy: p.y, r: 2.2, class: 'un-port' }, g);
        }
        g.addEventListener('click', function () { select(id); });
        g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(id); } });
        nodeEls[id] = g;
      });
    }

    function arc(a, b, cls, rel, title) {
      var plain = cls.indexOf('un-plain') >= 0;
      var span = Math.abs(b.y - a.y) / ROW;
      var bulge = Math.min(126, 16 + span * 9);
      var px = PORT;
      var d = plain
        ? 'M' + PORT + ',' + a.y + ' C' + (WIDTH - 40) + ',' + a.y + ' ' + (WIDTH - 40) + ',' + b.y + ' ' + PORT + ',' + b.y
        : 'M' + px + ',' + a.y + ' C' + (px + bulge) + ',' + a.y + ' ' + (px + bulge) + ',' + b.y + ' ' + px + ',' + (b.y + (b.y > a.y ? -2 : 2));
      var attrs = { d: d, class: cls };
      if (rel) attrs['marker-end'] = 'url(#un-ah-' + (rel === 'prop' ? 'prop' : rel) + ')';
      var pth = sv('path', attrs, gArcs);
      if (title) { var tt = sv('title', {}, pth); tt.textContent = title; }
    }

    function select(id, quiet) {
      state.sel = id;
      var n = U.byId[id];
      var E = U.allEdges(state.approved).filter(function (e) { return e.s === id || e.t === id; });
      var kids = U.children(id);
      var h = '<p class="gr-kicker">' + esc(n.kind === 'order' ? 'ERP record (in the knowledge graph, not the namespace)' : n.kind) + '</p><h3>' + esc(n.label) + '</h3>' +
        '<p class="un-path"><code>' + esc(n.path) + '</code></p>';
      if (n.tags) {
        h += '<h4>Live topics (illustrative snapshot)</h4><ul class="un-tags">' + n.tags.map(function (t) {
          var s = U.evaluate(t);
          return '<li class="s-' + s + '"><code>' + esc(t.n) + '</code> <b>' + esc(U.valueText(t)) + '</b>' + (U.limitText(t) ? ' <span>limit ' + esc(U.limitText(t)) + '</span>' : '') + ' <span>' + esc(clock(t.ts)) + ' &middot; ' + esc(t.q || 'GOOD') + '</span></li>';
        }).join('') + '</ul>';
      }
      if (n.erp) h += '<h4>ERP fields</h4><p>' + n.erp.qty + ' pumps ordered, ' + n.erp.shipped + ' shipped, due ' + esc(clock(n.erp.due)) + ' on December 4.</p>';
      if (kids.length) h += '<h4>Contains</h4><p>' + kids.map(function (k) { return esc(U.byId[k].label); }).join(', ') + '</p>';
      h += '<h4>Typed edges</h4>' + (E.length ? '<ul class="un-elist">' + E.map(function (e) { return '<li>' + esc(U.sentence(e)) + (e.origin === 'approved' ? ' <span class="un-badge">approved by you</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="gr-hint">None. The tree alone places it.</p>');
      $('.un-panel', root).innerHTML = h;
      draw();
      if (!quiet && nodeEls[id]) nodeEls[id].focus();
    }

    var CAPS = {
      plain: function () { return 'A plain graph: ' + (order.length) + ' nodes and ' + (U.data.nodes.filter(function (n) { return n.parent; }).length + U.allEdges(state.approved).length) + ' lines, all alike. It shows that things connect. It cannot say what contains what, which way work flows, or what a line means, so an agent cannot reason along it.'; },
      tree: function () { return 'The unified namespace as a tree: every reading has one home, enterprise / site / area / line / asset / topic, with a timestamp and a quality flag. It says what contains what. It cannot say that Assembly line 1 feeds Test stand 3, or that the stand draws its cooling from a loop in another area.'; },
      typed: function () { return 'The knowledge graph: the same tree, plus ' + U.allEdges(state.approved).length + ' typed edges across it (feeds, gates, taps into, requests from, fulfilled by). It contains the namespace, then adds what a tree cannot say. Now an agent can follow a problem from cause to effect.'; }
    };
    function setView(v) {
      state.view = v;
      $$('[data-view]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
      $('.un-cap', root).textContent = CAPS[v]();
      $('.un-legend', root).hidden = v !== 'typed';
      draw();
    }
    $$('[data-view]', root).forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-view')); }); });

    // Scope checkboxes
    var fs = $('.un-scope', root);
    U.SCOPES.forEach(function (s) {
      fs.appendChild(el('label', 'un-sc', '<input type="checkbox" checked value="' + s.id + '"> ' + esc(s.label)));
    });
    fs.addEventListener('change', function () { if (state.result) run(); });

    // Question chips
    var chips = $('.un-chips', root);
    U.questions.forEach(function (q) {
      var b = el('button', 'pill', esc(q)); b.type = 'button';
      b.addEventListener('click', function () { $('#un-q', root).value = q; run(); });
      chips.appendChild(b);
    });
    $('.un-go', root).addEventListener('click', run);
    $('#un-q', root).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } });

    function run() {
      var q = $('#un-q', root).value.trim() || U.questions[0];
      var scope = $$('input:checked', fs).map(function (i) { return i.value; });
      var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      var res = U.walk(q, { scope: scope, approved: state.approved });
      var ms = ((window.performance && performance.now) ? performance.now() : Date.now()) - t0;
      res.proposals = res.proposals.filter(function (p) { return !state.rejected.some(function (r) { return r.s === p.s && r.r === p.r && r.t === p.t; }); });
      state.result = res;
      if (state.view !== 'typed') setView('typed'); else draw();
      render(res, ms);
    }

    function render(res, ms) {
      var out = $('.un-out', root);
      var h = '<div class="gr-answer un-answer"><p class="un-meta"><span class="gr-b gr-b-code">Computed in code</span> ' + res.steps.length + ' steps in ' + Math.max(1, Math.round(ms)) + ' ms on this device. Illustrative snapshot of ' + esc(clock(U.asOf)) + ', December 4, 2026.</p>' +
        res.answer.map(function (a) { return '<p>' + esc(a) + '</p>'; }).join('') + '</div>';
      if (res.proposals.length) {
        h += '<div class="un-props"><p class="gr-k">Proposed edges: a person decides</p>' + res.proposals.map(function (p, i) {
          return '<div class="un-prop"><p><b>' + esc(U.sentence(p)) + '</b><br><span>Evidence: <code>' + esc(p.evidence) + '</code>. The graph has no such edge, so the agent did not follow it.</span></p>' +
            '<div class="un-prop-btns"><button type="button" class="pill pill-dark" data-approve="' + i + '">Approve edge</button><button type="button" class="pill" data-reject="' + i + '">Reject</button></div></div>';
        }).join('') + '</div>';
      }
      if (state.approved.length || state.rejected.length) h += '<p class="un-reset"><button type="button" class="pill pill-ghost" data-reset>Undo my edge decisions</button> ' + (state.approved.length ? esc(state.approved.length + ' edge approved by you') : '') + (state.rejected.length ? esc((state.approved.length ? ', ' : '') + state.rejected.length + ' rejected') : '') + '</p>';
      h += '<h3 class="gr-h3">How it got there</h3><ol class="un-steps">' + res.steps.map(function (s) { return '<li class="k-' + s.kind + '">' + esc(s.text) + '</li>'; }).join('') + '</ol>';
      if (res.reads.length) {
        h += '<details class="gr-alt"><summary>Every topic it read (' + res.reads.length + ' of ' + res.totalTopics + ')</summary><div class="fw-table-wrap" tabindex="0" role="region" aria-label="Topics read"><table class="fw-table gr-table"><thead><tr><th scope="col">Topic</th><th scope="col">Value</th><th scope="col">Limit</th><th scope="col">Time</th><th scope="col">Quality</th><th scope="col">Reading</th></tr></thead><tbody>' +
          res.reads.map(function (r) { return '<tr class="s-' + r.status + '"><td><code>' + esc(r.topic) + '</code></td><td>' + esc(r.value) + '</td><td>' + esc(r.limit) + '</td><td>' + esc(clock(r.ts)) + '</td><td>' + esc(r.quality) + '</td><td>' + esc(STATUS[r.status] || r.status) + '</td></tr>'; }).join('') +
          '</tbody></table></div></details>';
      }
      out.innerHTML = h;
      $$('[data-approve]', out).forEach(function (b) { b.addEventListener('click', function () { var p = res.proposals[+b.getAttribute('data-approve')]; state.approved.push({ s: p.s, r: p.r, t: p.t }); run(); }); });
      $$('[data-reject]', out).forEach(function (b) { b.addEventListener('click', function () { var p = res.proposals[+b.getAttribute('data-reject')]; state.rejected.push({ s: p.s, r: p.r, t: p.t }); run(); }); });
      $$('[data-reset]', out).forEach(function (b) { b.addEventListener('click', function () { state.approved = []; state.rejected = []; run(); }); });
    }

    setView('typed');
    select('stand3', true);
    var wrap = root.closest('.bp-ix'); if (wrap) wrap.hidden = false;
  }

  function init() { $$('[data-uns]').forEach(function (n) { try { mount(n); } catch (e) { if (window.console) console.error(e); } }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
