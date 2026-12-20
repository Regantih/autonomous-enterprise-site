// The roadmap as a transit map (book Ch 26). Static SVG drawn from the page's own lists:
// .rm-line lists give the stops, .rm-gate articles give the gates. No network calls, no storage.
(function () {
  'use strict';
  var host = document.getElementById('rm-svg');
  var panel = document.getElementById('rm-panel');
  if (!host || !panel) return;
  var NS = 'http://www.w3.org/2000/svg';
  var PHASES = [
    { n: '0 Mobilize', m: 'm1\u20133' },
    { n: '1 Foundation and pilots', m: 'm4\u201313' },
    { n: '2 First go-live', m: 'm14\u201319' },
    { n: '3 Scale', m: 'm20\u201330' },
    { n: '4 Run', m: 'm31\u201333' },
  ];
  var GATE_MONTH = ['m3', 'm13', 'm19', 'm30', 'm33'];

  // Read lines (top to bottom on the map: change, agents, harness, data).
  var lines = [].slice.call(document.querySelectorAll('.rm-line')).map(function (el) {
    var count = 0;
    var stops = [].slice.call(el.querySelectorAll('li[data-phase]')).map(function (li) {
      count += 1;
      return {
        phase: +li.getAttribute('data-phase'),
        label: li.querySelector('b').textContent,
        text: li.querySelector('span').textContent,
        cite: li.querySelector('cite').textContent,
        code: el.getAttribute('data-code') + count,
      };
    });
    return { id: el.getAttribute('data-line'), name: el.getAttribute('data-name'), funds: el.getAttribute('data-funds'), stops: stops };
  });
  var gates = [].slice.call(document.querySelectorAll('.rm-gate'));
  if (!lines.length || gates.length !== 5) return;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function wrap(str, max) {
    var out = [], cur = '';
    str.split(' ').forEach(function (w) {
      if ((cur + ' ' + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
    });
    if (cur) out.push(cur);
    return out;
  }
  function text(parent, x, y, str, cls, max, lh, anchor) {
    var t = el('text', { x: x, y: y, class: cls, 'text-anchor': anchor || 'middle' }, parent);
    var parts = max ? wrap(str, max) : [str];
    parts.forEach(function (p, i) {
      var s = el('tspan', { x: x, dy: i ? lh : 0 }, t);
      s.textContent = p;
    });
    return { node: t, n: parts.length };
  }

  var svg, dots = [], gateNodes = [], geo = null, selected = null, vertical = null;

  function build() {
    var w = host.clientWidth || 800;
    vertical = w < 640;
    host.textContent = '';
    gateNodes = []; dots = []; selected = null;
    var G = {};
    if (!vertical) {
      G = { W: 1100, H: 545, x0: 112, pw: 194, lineY: [124, 236, 348, 460] };
      G.gate = function (i) { return G.x0 + (i + 1) * G.pw - 26; };
      G.at = function (li, v) { return [v, G.lineY[li]]; };
    } else {
      G = { W: 360, H: 0, y0: 62, ph: 178, lineX: [126, 182, 238, 294] };
      G.H = G.y0 + 5 * G.ph + 16;
      G.gate = function (i) { return G.y0 + (i + 1) * G.ph - 22; };
      G.at = function (li, v) { return [G.lineX[li], v]; };
    }
    G.start = function (i) { return i === 0 ? (vertical ? G.y0 + 6 : G.x0) : G.gate(i - 1) + 18; };
    geo = G;
    svg = el('svg', { viewBox: '0 0 ' + G.W + ' ' + G.H, class: 'rm-map' + (vertical ? ' is-vertical' : ''), role: 'group', 'aria-label': 'Transit map: four lines across five phases, with five gates' });
    var title = el('title', {}, svg); title.textContent = 'The roadmap as a transit map';
    var gBg = el('g', {}, svg), gLines = el('g', {}, svg), gGates = el('g', {}, svg), gStops = el('g', {}, svg), gDots = el('g', { 'aria-hidden': 'true' }, svg);

    // phase bands and labels
    PHASES.forEach(function (p, i) {
      var a = i === 0 ? (vertical ? G.y0 - 8 : G.x0 - 12) : G.gate(i - 1);
      var b = G.gate(i);
      if (!vertical) {
        if (i % 2 === 0) el('rect', { x: a, y: 52, width: b - a, height: G.H - 60, class: 'rm-band' }, gBg);
        text(gBg, (a + b) / 2, 30, p.n, 'rm-phase', 0);
        text(gBg, (a + b) / 2, 46, p.m, 'rm-phase-m', 0);
      } else {
        if (i % 2 === 0) el('rect', { x: 0, y: a, width: G.W, height: b - a, class: 'rm-band' }, gBg);
        var t = text(gBg, 8, a + 26, p.n, 'rm-phase', 11, 15, 'start');
        text(gBg, 8, a + 26 + t.n * 15, p.m, 'rm-phase-m', 0, 0, 'start');
      }
    });
    // line names
    lines.forEach(function (ln, li) {
      if (!vertical) text(gBg, 8, G.lineY[li] + 5, ln.name, 'rm-lname rm-c-' + ln.id, 0, 0, 'start');
      else text(gBg, G.lineX[li], 34, ln.name, 'rm-lname rm-c-' + ln.id, 0);
    });
    // lines
    lines.forEach(function (ln, li) {
      var a = G.at(li, vertical ? G.y0 : G.x0 - 4), b = G.at(li, G.gate(4));
      el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'rm-track rm-s-' + ln.id }, gLines);
    });
    // gates (interchanges)
    gates.forEach(function (art, i) {
      var g = el('g', { class: 'rm-gatesym', tabindex: '0', role: 'button', 'aria-label': 'Gate G' + i + ', ' + GATE_MONTH[i].replace('m', 'month ') + ': ' + art.querySelector('h3').textContent.replace(/^G\d\s*/, '') }, gGates);
      var v = G.gate(i), r;
      if (!vertical) r = el('rect', { x: v - 17, y: G.lineY[0] - 26, width: 34, height: G.lineY[3] - G.lineY[0] + 52, rx: 17, class: 'rm-gate-box' }, g);
      else r = el('rect', { x: G.lineX[0] - 26, y: v - 17, width: G.lineX[3] - G.lineX[0] + 52, height: 34, rx: 17, class: 'rm-gate-box' }, g);
      lines.forEach(function (ln, li) { var p = G.at(li, v); el('circle', { cx: p[0], cy: p[1], r: 6.5, class: 'rm-gate-pt' }, g); });
      if (!vertical) {
        text(g, v, G.lineY[3] + 50, 'G' + i, 'rm-gate-l', 0);
        text(g, v, G.lineY[3] + 66, GATE_MONTH[i], 'rm-gate-m', 0);
      } else {
        text(g, G.lineX[0] - 34, v - 1, 'G' + i, 'rm-gate-l', 0, 0, 'end');
        text(g, G.lineX[0] - 34, v + 14, GATE_MONTH[i], 'rm-gate-m', 0, 0, 'end');
      }
      g.addEventListener('click', function () { showGate(i, g); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showGate(i, g); } });
      gateNodes.push({ g: g, box: r });
    });
    // stops
    lines.forEach(function (ln, li) {
      PHASES.forEach(function (p, pi) {
        var ss = ln.stops.filter(function (s) { return s.phase === pi; });
        var a = G.start(pi), b = G.gate(pi) - 20;
        ss.forEach(function (s, k) {
          var v = a + (b - a) * (k + 1) / (ss.length + 1);
          var pt = G.at(li, v);
          var g = el('g', { class: 'rm-stop rm-s-' + ln.id, tabindex: '0', role: 'button', 'aria-label': ln.name + ' line, stop ' + s.code + ': ' + s.label }, gStops);
          el('circle', { cx: pt[0], cy: pt[1], r: vertical ? 13 : 11, class: 'rm-stop-c' }, g);
          text(g, pt[0], pt[1] + 3.5, s.code, 'rm-stop-code', 0);
          if (!vertical) {
            var below = ss.length > 1 && k % 2 === 1;
            text(g, pt[0], below ? pt[1] + 30 : pt[1] - 20 - (wrap(s.label, 17).length - 1) * 13, s.label, 'rm-stop-l', 17, 13);
          }
          g.addEventListener('click', function () { showStop(ln, s, p, g); });
          g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showStop(ln, s, p, g); } });
        });
      });
    });
    // work dots
    lines.forEach(function (ln, li) {
      var d = el('circle', { r: vertical ? 6 : 6, class: 'rm-dot rm-d-' + ln.id }, gDots);
      var halo = el('circle', { r: 11, class: 'rm-halo' }, gDots);
      dots.push({ d: d, halo: halo, li: li });
    });
    host.appendChild(svg);
    place(0);
  }

  function pick(node) {
    if (selected) selected.classList.remove('is-on');
    selected = node; if (node) node.classList.add('is-on');
    if (vertical && panel.scrollIntoView) panel.scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' });
  }
  function showGate(i, g) {
    var art = gates[i];
    panel.textContent = '';
    var k = document.createElement('p'); k.className = 'rm-panel-k'; k.textContent = 'Interchange \u00b7 gate G' + i; panel.appendChild(k);
    [].slice.call(art.children).forEach(function (c) { var n = c.cloneNode(true); n.removeAttribute('id'); panel.appendChild(n); });
    var more = document.createElement('a'); more.href = '#gate-g' + i; more.className = 'rm-more'; more.textContent = 'Read gate G' + i + ' in full'; panel.appendChild(more);
    pick(g);
  }
  function showStop(ln, s, p, g) {
    panel.textContent = '';
    var k = document.createElement('p'); k.className = 'rm-panel-k'; k.textContent = ln.name + ' line (' + ln.funds + ') \u00b7 Phase ' + p.n + ' \u00b7 stop ' + s.code; panel.appendChild(k);
    var h = document.createElement('h3'); h.textContent = s.label; panel.appendChild(h);
    var t = document.createElement('p'); t.textContent = s.text; panel.appendChild(t);
    var c = document.createElement('p'); c.className = 'rm-cite'; c.textContent = s.cite; panel.appendChild(c);
    pick(g);
  }

  // Work moving through. Per phase (3.8 s): change and the foundations travel to the gate;
  // the agents dot arrives early and waits; the gate lights only when data and harness are in.
  // Line order: 0 change, 1 agents, 2 harness, 3 data.
  var PH = 3.8, LEGS = [[0.2, 2.4], [0.2, 1.3], [0.4, 2.7], [0.3, 2.5]], LIT = 2.75;
  function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }
  function place(t) {
    if (!geo) return;
    var total = PH * 5 + 1.6, tt = t % total, pi = Math.min(4, Math.floor(tt / PH)), lt = tt - pi * PH;
    if (tt >= PH * 5) { pi = 4; lt = PH; }
    dots.forEach(function (o) {
      var leg = LEGS[o.li], a = geo.start(pi) - (pi === 0 ? 0 : 18), b = geo.gate(pi);
      var f = ease((lt - leg[0]) / (leg[1] - leg[0]));
      var p = geo.at(o.li, a + (b - a) * f);
      o.d.setAttribute('cx', p[0]); o.d.setAttribute('cy', p[1]);
      o.halo.setAttribute('cx', p[0]); o.halo.setAttribute('cy', p[1]);
      var waiting = o.li === 1 && lt > leg[1] && lt < LIT;
      o.halo.classList.toggle('is-wait', waiting);
    });
    gateNodes.forEach(function (n, i) { n.g.classList.toggle('is-lit', i === pi && lt >= LIT); });
  }

  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var btn = document.getElementById('rm-motion');
  var paused = false, raf = 0, t0 = 0, tPaused = 0;
  function moving() { return !paused && !reduce.matches; }
  function loop(now) {
    if (!t0) t0 = now - tPaused * 1000;
    tPaused = (now - t0) / 1000;
    place(tPaused);
    raf = moving() ? requestAnimationFrame(loop) : 0;
  }
  function sync() {
    host.classList.toggle('is-still', !moving());
    if (btn) { btn.setAttribute('aria-pressed', paused ? 'true' : 'false'); btn.textContent = paused ? 'Play motion' : 'Pause motion'; btn.hidden = !!reduce.matches; }
    if (moving() && !raf) { t0 = 0; raf = requestAnimationFrame(loop); }
    if (!moving()) { if (raf) cancelAnimationFrame(raf); raf = 0; if (reduce.matches) { tPaused = 0; place(PH - 0.01); } }
  }
  if (btn) btn.addEventListener('click', function () { paused = !paused; sync(); });
  if (reduce.addEventListener) reduce.addEventListener('change', sync); else if (reduce.addListener) reduce.addListener(sync);

  build();
  sync();
  var lastW = host.clientWidth;
  window.addEventListener('resize', function () {
    var w = host.clientWidth;
    if ((w < 640) !== vertical || Math.abs(w - lastW) > 200) { lastW = w; build(); if (!moving()) place(reduce.matches ? PH - 0.01 : tPaused); }
  });
})();
