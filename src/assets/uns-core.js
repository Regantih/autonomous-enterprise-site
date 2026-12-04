/* From namespace to knowledge graph, on /blueprints/graphs/#uns.
   AE.uns.data: an illustrative unified namespace for the book's fictional Meridian pump plant in Monterrey,
   one fixed snapshot of readings (value, timestamp, quality), the typed edges the knowledge graph adds,
   and the maintenance and ERP records an agent may pull. Plain data, no network.
   AE.uns.walk(question, opts): the graph-first agent walk, computed in code over that data:
   resolve the asset, look it up in the graph, follow parent, siblings, children and typed edges,
   read only those topics, pull context, answer with evidence and propose missing edges for a person to approve.
   Ideas credited to Walker Reynolds (4.0 Solutions), "The Past, Present, and Future of Knowledge Graphs in Industry",
   IoT Texas, Richardson, Texas, December 3, 2026. The plant and its readings are illustrative. */
(function (g) {
  'use strict';
  var AE = g.AE = g.AE || {};

  var AS_OF = '2026-12-04T09:00:00-06:00';
  function T(sec) { return '2026-12-04T09:00:' + (sec < 10 ? '0' : '') + sec + '-06:00'; }

  // kind: enterprise > site > area > line or asset > device. "slug" builds the namespace path.
  // A tag: v value, u unit, min or max limit, bad values for a state, q quality, ts time.
  // backlog: a high value means work is piling up in front of a slower step, so it is an effect, never a cause.
  // ref: the value names another namespace path, with the relation it implies.
  var nodes = [
    { id: 'ent', slug: 'meridian', label: 'Meridian Industries', kind: 'enterprise' },
    { id: 'site', parent: 'ent', slug: 'monterrey', label: 'Monterrey pump plant', kind: 'site' },
    { id: 'machining', parent: 'site', slug: 'machining', label: 'Machining', kind: 'area' },
    { id: 'cnc1', parent: 'machining', slug: 'cnc-cell-1', label: 'CNC cell 1', kind: 'asset', aliases: ['cnc 1'],
      tags: [
        { n: 'coolant_temp_c', l: 'coolant temperature', v: 21.4, u: '\u00b0C', max: 25, ts: T(3) },
        { n: 'spindle_load_pct', l: 'spindle load', v: 58, u: '%', max: 85, ts: T(3) }
      ] },
    { id: 'cnc2', parent: 'machining', slug: 'cnc-cell-2', label: 'CNC cell 2', kind: 'asset', aliases: ['cnc 2'],
      tags: [
        { n: 'coolant_temp_c', l: 'coolant temperature', v: 28.9, u: '\u00b0C', max: 25, ts: T(4) },
        { n: 'spindle_load_pct', l: 'spindle load', v: 64, u: '%', max: 85, ts: T(4) },
        { n: 'housings_per_h', l: 'output', v: 26, u: '/h', min: 24, ts: T(4) }
      ] },
    { id: 'assembly', parent: 'site', slug: 'assembly', label: 'Assembly', kind: 'area' },
    { id: 'line1', parent: 'assembly', slug: 'line-1', label: 'Assembly line 1', kind: 'line', aliases: ['line 1', 'assembly line'],
      tags: [
        { n: 'pumps_per_h', l: 'output', v: 24, u: '/h', min: 22, ts: T(7) },
        { n: 'buffer_to_test', l: 'buffer to test', v: 19, u: 'pumps', max: 16, backlog: true, ts: T(7) }
      ] },
    { id: 'test', parent: 'site', slug: 'test', label: 'End-of-line test', kind: 'area', aliases: ['end of line test', 'test area'] },
    { id: 'stand2', parent: 'test', slug: 'stand-2', label: 'Test stand 2', kind: 'asset', aliases: ['stand 2', 'stand two'],
      tags: [
        { n: 'cycle_time_s', l: 'cycle time', v: 288, u: 's', max: 300, ts: T(11) },
        { n: 'passed_last_h', l: 'passed in the last hour', v: 12, u: 'pumps', min: 11, ts: T(11) }
      ] },
    { id: 'stand3', parent: 'test', slug: 'stand-3', label: 'Test stand 3', kind: 'asset', aliases: ['stand 3', 'stand three'],
      tags: [
        { n: 'cycle_time_s', l: 'cycle time', v: 412, u: 's', max: 300, ts: T(12) },
        { n: 'passed_last_h', l: 'passed in the last hour', v: 7, u: 'pumps', min: 11, ts: T(12) },
        { n: 'state', l: 'state', v: 'RUNNING', bad: ['FAULT', 'STOPPED'], ts: T(12) }
      ] },
    { id: 's3drive', parent: 'stand3', slug: 'drive', label: 'Stand 3 drive motor', kind: 'device', aliases: ['drive motor'],
      tags: [{ n: 'motor_current_a', l: 'motor current', v: 38, u: 'A', min: 30, max: 45, ts: T(12) }] },
    { id: 's3flow', parent: 'stand3', slug: 'flow-meter', label: 'Stand 3 flow meter', kind: 'device', aliases: ['flow meter'],
      tags: [{ n: 'flow_lpm', l: 'flow', v: 121, u: 'L/min', min: 110, max: 130, ts: T(12) }] },
    { id: 's3inlet', parent: 'stand3', slug: 'cooling-inlet', label: 'Stand 3 cooling inlet', kind: 'device', aliases: ['cooling inlet'],
      tags: [
        { n: 'supply_temp_c', l: 'supply temperature', v: 31.2, u: '\u00b0C', max: 24, ts: T(12) },
        { n: 'source_header', l: 'source header', v: 'meridian/monterrey/utilities/cooling-loop-b', ref: 'taps_into', ts: T(12) }
      ] },
    { id: 'utilities', parent: 'site', slug: 'utilities', label: 'Utilities', kind: 'area' },
    { id: 'loopA', parent: 'utilities', slug: 'cooling-loop-a', label: 'Cooling loop A', kind: 'asset', aliases: ['loop a'],
      tags: [
        { n: 'supply_temp_c', l: 'supply temperature', v: 20.8, u: '\u00b0C', max: 24, ts: T(2) },
        { n: 'pressure_bar', l: 'pressure', v: 3.1, u: 'bar', min: 2.5, ts: T(2) }
      ] },
    { id: 'loopB', parent: 'utilities', slug: 'cooling-loop-b', label: 'Cooling loop B', kind: 'asset', aliases: ['loop b'],
      tags: [
        { n: 'supply_temp_c', l: 'supply temperature', v: 30.6, u: '\u00b0C', max: 24, ts: T(2) },
        { n: 'pressure_bar', l: 'pressure', v: 2.9, u: 'bar', min: 2.5, ts: T(2) }
      ] },
    { id: 'air', parent: 'utilities', slug: 'compressed-air', label: 'Compressed air', kind: 'asset', aliases: ['air'],
      tags: [{ n: 'header_pressure_bar', l: 'header pressure', v: 6.8, u: 'bar', min: 6, ts: T(2) }] },
    { id: 'chiller2', parent: 'utilities', slug: 'chiller-2', label: 'Chiller 2', kind: 'asset', aliases: ['chiller'],
      tags: [
        { n: 'state', l: 'state', v: 'DEGRADED', bad: ['DEGRADED', 'FAULT'], ts: T(1) },
        { n: 'capacity_pct', l: 'capacity', v: 54, u: '%', min: 80, ts: T(1) },
        { n: 'compressor_temp_c', l: 'compressor temperature', v: 96, u: '\u00b0C', max: 90, q: 'UNCERTAIN', ts: T(1) }
      ] },
    { id: 'shipping', parent: 'site', slug: 'shipping', label: 'Shipping', kind: 'area' },
    { id: 'packout', parent: 'shipping', slug: 'pack-out', label: 'Pack-out', kind: 'asset', aliases: ['pack out', 'packout', 'packing'],
      tags: [{ n: 'pumps_per_h', l: 'output', v: 19, u: '/h', min: 22, ts: T(9) }] },
    // In the knowledge graph, not in the namespace: a business record from the ERP.
    { id: 'so20417', slug: 'so-20417', label: 'Sales order 20417', kind: 'order', system: 'ERP', aliases: ['order 20417', 'sales order', 'order'],
      erp: { customer: 'Illustrative distributor', qty: 240, shipped: 150, due: '2026-12-04T13:00:00-06:00' } }
  ];

  // Typed edges the knowledge graph adds across the tree. s REL t, read as a sentence.
  var edges = [
    { s: 'cnc1', r: 'feeds', t: 'line1' },
    { s: 'cnc2', r: 'feeds', t: 'line1' },
    { s: 'cnc1', r: 'taps_into', t: 'loopA' },
    { s: 'line1', r: 'taps_into', t: 'air' },
    { s: 'line1', r: 'requests_from', t: 'cnc2' },
    { s: 'line1', r: 'feeds', t: 'stand2' },
    { s: 'line1', r: 'feeds', t: 'stand3' },
    { s: 'stand2', r: 'gates', t: 'packout' },
    { s: 'stand3', r: 'gates', t: 'packout' },
    { s: 'stand2', r: 'taps_into', t: 'loopA' },
    { s: 'stand3', r: 'taps_into', t: 'loopA' },
    { s: 'cnc2', r: 'taps_into', t: 'loopB' },
    { s: 'chiller2', r: 'feeds', t: 'loopB' },
    { s: 'so20417', r: 'fulfilled_by', t: 'packout' }
  ];

  // Maintenance and ERP context an agent pulls by asset, not by edge.
  var workOrders = [
    { id: 'WO-5531', asset: 'chiller2', status: 'open', priority: 2, opened: '2026-12-03', text: 'Condenser fan fault; running at reduced capacity; fan motor on order' },
    { id: 'WO-5502', asset: 'stand3', status: 'closed', priority: 4, opened: '2026-11-20', text: 'Annual calibration of the flow meter; passed' }
  ];

  var REL = {
    feeds: { label: 'feeds', cause: 'in', effect: 'out' },
    gates: { label: 'gates', cause: 'in', effect: 'out' },
    taps_into: { label: 'taps into', cause: 'out', effect: 'in' },
    requests_from: { label: 'requests from', cause: 'out', effect: 'in' },
    fulfilled_by: { label: 'fulfilled by', cause: 'out', effect: 'in' }
  };
  var REL_ORDER = ['feeds', 'gates', 'taps_into', 'requests_from', 'fulfilled_by'];

  // Read scopes an agent can hold: one per area, plus the two business systems.
  var SCOPES = [
    { id: 'machining', label: 'Machining' },
    { id: 'assembly', label: 'Assembly' },
    { id: 'test', label: 'End-of-line test' },
    { id: 'utilities', label: 'Utilities' },
    { id: 'shipping', label: 'Shipping' },
    { id: 'erp', label: 'ERP orders' },
    { id: 'maintenance', label: 'Maintenance records' }
  ];

  var byId = {};
  nodes.forEach(function (n) { byId[n.id] = n; });
  function path(id) {
    var n = byId[id];
    if (!n) return '';
    if (!n.parent) return n.system ? n.system.toLowerCase() + '/' + n.slug : n.slug;
    return path(n.parent) + '/' + n.slug;
  }
  var byPath = {};
  nodes.forEach(function (n) { n.path = path(n.id); byPath[n.path] = n; });
  function children(id) { return nodes.filter(function (n) { return n.parent === id; }).map(function (n) { return n.id; }); }
  function depth(id) { var d = 0, n = byId[id]; while (n && n.parent) { d++; n = byId[n.parent]; } return d; }
  function inNamespace(id) { return !byId[id].system; }
  function area(id) {
    var n = byId[id];
    if (!n) return null;
    if (n.system) return n.system === 'ERP' ? 'erp' : null;
    while (n && n.kind !== 'area') n = byId[n.parent];
    return n ? n.id : null;
  }
  // The rows in tree order: depth-first through the namespace, then records outside it.
  function order() {
    var out = [];
    (function visit(id) { out.push(id); children(id).forEach(visit); })('ent');
    nodes.forEach(function (n) { if (out.indexOf(n.id) < 0) out.push(n.id); });
    return out;
  }
  var totalTopics = nodes.reduce(function (a, n) { return a + (n.tags ? n.tags.length : 0); }, 0);

  /** One reading against its limit. status: ok, high, low, bad state, backlog, uncertain, ref. */
  function evaluate(tag) {
    if (tag.q && tag.q !== 'GOOD') return 'uncertain';
    if (tag.ref) return 'ref';
    if (tag.bad) return tag.bad.indexOf(tag.v) >= 0 ? 'bad' : 'ok';
    if (typeof tag.max === 'number' && tag.v > tag.max) return tag.backlog ? 'backlog' : 'high';
    if (typeof tag.min === 'number' && tag.v < tag.min) return 'low';
    return 'ok';
  }
  function limitText(tag) {
    if (tag.bad) return 'not ' + tag.bad.join(' or ');
    var u = tag.u ? (tag.u.charAt(0) === '/' || tag.u === '%' || tag.u.charAt(0) === '\u00b0' ? tag.u : ' ' + tag.u) : '';
    if (typeof tag.min === 'number' && typeof tag.max === 'number') return tag.min + '\u2013' + tag.max + u;
    if (typeof tag.max === 'number') return '\u2264 ' + tag.max + u;
    if (typeof tag.min === 'number') return '\u2265 ' + tag.min + u;
    return '';
  }
  function valueText(tag) {
    if (typeof tag.v !== 'number') return String(tag.v);
    var u = tag.u || '';
    return tag.v + (u && (u.charAt(0) === '/' || u === '%' || u.charAt(0) === '\u00b0') ? u : u ? ' ' + u : '');
  }

  function edgeKey(e) { return e.s + '|' + e.r + '|' + e.t; }
  function allEdges(approved) {
    var out = edges.map(function (e) { return { s: e.s, r: e.r, t: e.t, origin: 'graph' }; });
    (approved || []).forEach(function (e) {
      if (!out.some(function (x) { return edgeKey(x) === edgeKey(e); })) out.push({ s: e.s, r: e.r, t: e.t, origin: 'approved' });
    });
    return out;
  }
  function sentence(e) { return byId[e.s].label + ' ' + REL[e.r].label + ' ' + byId[e.t].label; }

  /** Finds the node the question is about: the longest label or alias it contains. */
  function resolve(question) {
    var q = ' ' + String(question || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
    var best = null, len = 0;
    nodes.forEach(function (n) {
      [n.label].concat(n.aliases || []).forEach(function (a) {
        var k = ' ' + a.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
        if (q.indexOf(k) >= 0 && k.length > len) { best = n.id; len = k.length; }
      });
    });
    return best;
  }
  function intent(question) {
    var q = String(question || '').toLowerCase();
    var why = /\b(why|cause|caused|slow|slower|wrong|behind|down|hot|late|problem)\b/.test(q);
    var affect = /\b(affect|affects|impact|impacts|downstream|risk|depend|depends|happens? if|what does)\b/.test(q);
    if (!why && !affect) { why = true; affect = true; }
    return { why: why, affect: affect };
  }

  function hoursBetween(a, b) { return Math.round(((Date.parse(b) - Date.parse(a)) / 36e5) * 10) / 10; }

  /**
   * The graph-first walk. opts.scope: scope ids the agent may read (default all).
   * opts.approved: edges a person approved, added to the graph for this walk.
   */
  function walk(question, opts) {
    opts = opts || {};
    var scope = opts.scope || SCOPES.map(function (s) { return s.id; });
    var E = allEdges(opts.approved);
    var res = { question: String(question || ''), steps: [], reads: [], denied: [], followed: [], proposals: [], uncertain: [],
      context: [], answer: [], target: null, rootCause: null, chain: [], affected: [], visited: [], totalTopics: totalTopics };
    var target = resolve(question);
    if (!target) {
      res.answer.push('I could not find an asset in that question. Try one of: ' + order().filter(function (id) { return byId[id].tags; }).map(function (id) { return byId[id].label; }).join(', ') + '.');
      return res;
    }
    var it = intent(question);
    res.target = target; res.intent = it;
    var read = {}, readTopics = {};
    function allowed(id) {
      var a = area(id);
      return !a || scope.indexOf(a) >= 0;
    }
    // Reads one node and its devices. Returns the node's own findings, or null when outside the scope.
    function readNode(id, why) {
      if (read[id]) return read[id];
      if (!allowed(id)) {
        if (!res.denied.some(function (d) { return d.id === id; })) {
          res.denied.push({ id: id, scope: area(id) });
          res.steps.push({ kind: 'deny', id: id, text: 'Not read: ' + byId[id].label + ' is outside this agent\u2019s read scope (' + scopeLabel(area(id)) + '). The request was refused and logged.' });
        }
        return null;
      }
      var ids = [id].concat(children(id));
      var findings = [];
      ids.forEach(function (nid) {
        (byId[nid].tags || []).forEach(function (tag) {
          var topic = byId[nid].path + '/' + tag.n;
          var status = evaluate(tag);
          if (!readTopics[topic]) {
            readTopics[topic] = true;
            res.reads.push({ node: nid, topic: topic, value: valueText(tag), limit: limitText(tag), ts: tag.ts, quality: tag.q || 'GOOD', status: status, why: why });
          }
          if (status === 'uncertain' && !res.uncertain.some(function (u) { return u.topic === topic; })) res.uncertain.push({ node: nid, topic: topic });
          findings.push({ node: nid, tag: tag, topic: topic, status: status });
        });
      });
      var n = byId[id];
      if (n.erp) findings.push({ node: id, erp: n.erp, status: 'record' });
      read[id] = findings;
      res.visited.push(id);
      return findings;
    }
    function anomalies(findings, forCause) {
      return (findings || []).filter(function (f) {
        if (f.status === 'high' || f.status === 'low' || f.status === 'bad') return true;
        return !forCause && f.status === 'backlog';
      });
    }
    function scopeLabel(id) { var s = SCOPES.filter(function (x) { return x.id === id; })[0]; return s ? s.label : 'none'; }
    function describe(f) { return byId[f.node].label + ' ' + f.tag.l + ' ' + valueText(f.tag) + ' (limit ' + limitText(f.tag) + ')'; }
    function follow(e, purpose) {
      if (!res.followed.some(function (x) { return edgeKey(x) === edgeKey(e); })) res.followed.push({ s: e.s, r: e.r, t: e.t, origin: e.origin, purpose: purpose });
    }
    function causeNext(id) {
      return E.filter(function (e) { return REL[e.r].cause === 'out' ? e.s === id : e.t === id; })
        .map(function (e) { return { e: e, next: REL[e.r].cause === 'out' ? e.t : e.s }; });
    }
    function effectNext(id) {
      return E.filter(function (e) { return REL[e.r].effect === 'out' ? e.s === id : e.t === id; })
        .map(function (e) { return { e: e, next: REL[e.r].effect === 'out' ? e.t : e.s }; });
    }

    // 1. Look up the asset in the graph.
    var n = byId[target];
    var parent = n.parent ? byId[n.parent] : null;
    var sibs = parent ? children(parent.id).filter(function (x) { return x !== target; }) : [];
    var kids = children(target);
    var typed = E.filter(function (e) { return e.s === target || e.t === target; });
    res.steps.push({ kind: 'lookup', id: target, text: 'Looked up ' + n.label + ' in the knowledge graph at ' + n.path + '.' +
      (parent ? ' Parent: ' + parent.label + '.' : ' It sits outside the namespace, in the ' + n.system + '.') +
      (sibs.length ? ' Siblings: ' + sibs.map(function (x) { return byId[x].label; }).join(', ') + '.' : '') +
      (kids.length ? ' Children: ' + kids.map(function (x) { return byId[x].label; }).join(', ') + '.' : '') +
      ' Typed edges: ' + (typed.length ? typed.map(sentence).join('; ') : 'none') + '.' });

    // 2. Read the asset and its children.
    var own = readNode(target, 'the asset');
    var ownBad = anomalies(own, false);
    if (own) res.steps.push({ kind: 'read', id: target, text: 'Read ' + (own.filter(function (f) { return f.tag; }).length) + ' live topics on ' + n.label + ' and its children: ' + (ownBad.length ? ownBad.map(describe).join('; ') : 'all within limits') + '.' });

    // 3. Compare with siblings of the same kind.
    var sibNotes = [];
    sibs.forEach(function (sid) {
      if (byId[sid].kind !== n.kind) return;
      // Read a sibling only when it carries a topic that is out of limits here: least privilege applies to reads too.
      var names = ownBad.filter(function (b) { return b.node === target; }).map(function (b) { return b.tag.n; });
      if (!(byId[sid].tags || []).some(function (t) { return names.indexOf(t.n) >= 0; })) return;
      var f = readNode(sid, 'sibling for comparison');
      if (!f) return;
      ownBad.forEach(function (b) {
        if (b.node !== target) return;
        var same = f.filter(function (x) { return x.tag && x.node === sid && x.tag.n === b.tag.n; })[0];
        if (same) sibNotes.push({ sid: sid, f: same, ok: same.status === 'ok' });
      });
    });
    if (sibNotes.length) {
      var allOk = sibNotes.every(function (s) { return s.ok; });
      res.steps.push({ kind: 'compare', text: 'Compared with ' + sibNotes.map(function (s) { return byId[s.sid].label + ' ' + s.f.tag.l + ' ' + valueText(s.f.tag); }).join('; ') + (allOk ? ': the problem is local to ' + n.label + '.' : ': siblings show it too, so look at what they share.') });
      res.local = allOk;
    }

    // 4. Causes: follow the edges a problem can travel along, read only those topics.
    var causeParent = {}, causeBad = {};
    var backlogOnly = ownBad.length > 0 && ownBad.every(function (f) { return f.status === 'backlog'; });
    if (it.why) {
      var frontier = [target], seen = {}; seen[target] = true;
      for (var d = 0; d < 4 && frontier.length; d++) {
        var nextF = [];
        frontier.forEach(function (id) {
          // Readings on this node that name another namespace path the graph does not link: propose an edge.
          (read[id] || []).forEach(function (f) {
            if (!f.tag || !f.tag.ref) return;
            var other = byPath[f.tag.v];
            if (!other) return;
            var e = { s: id, r: f.tag.ref, t: other.id };
            var exists = E.some(function (x) { return edgeKey(x) === edgeKey(e); });
            if (!exists && !res.proposals.some(function (p) { return edgeKey(p) === edgeKey(e); })) {
              res.proposals.push({ s: e.s, r: e.r, t: e.t, evidence: f.topic + ' = ' + f.tag.v });
              res.steps.push({ kind: 'propose', text: 'Found a link the graph lacks: ' + f.topic + ' names ' + other.path + '. Proposed edge for a person to approve: ' + sentence(e) + '. Not followed until approved.' });
            }
          });
          // A backlog on the asset means the slow step is downstream: look where its work goes first.
          var nexts = d === 0 && backlogOnly
            ? E.filter(function (e) { return e.r === 'feeds' && e.s === id; }).map(function (e) { return { e: e, next: e.t }; })
            : causeNext(id);
          if (d === 0 && backlogOnly) res.steps.push({ kind: 'compare', text: n.label + ' only shows work piling up, so the slow step is downstream: following what it feeds.' });
          nexts.forEach(function (x) {
            if (seen[x.next]) return;
            seen[x.next] = true;
            follow(x.e, 'cause');
            var f = readNode(x.next, 'possible cause via ' + REL[x.e.r].label);
            if (!f) return;
            var bad = anomalies(f, true);
            causeParent[x.next] = { from: id, e: x.e };
            res.steps.push({ kind: 'edge', e: x.e, text: 'Followed ' + sentence(x.e) + (x.e.origin === 'approved' ? ' (edge you approved)' : '') + '. Read ' + byId[x.next].label + ': ' + (bad.length ? bad.map(describe).join('; ') : 'within limits, so it does not explain this') + '.' });
            if (bad.length) { causeBad[x.next] = bad; nextF.push(x.next); }
          });
        });
        frontier = nextF;
      }
      // Root cause: an out-of-limit node on the cause path with no out-of-limit cause behind it.
      var roots = Object.keys(causeBad).filter(function (id) { return !Object.keys(causeBad).some(function (o) { return causeParent[o] && causeParent[o].from === id; }); });
      roots.sort(function (a, b) { return chainOf(b).length - chainOf(a).length; });
      if (roots.length) { res.rootCause = roots[0]; res.chain = chainOf(roots[0]); }
    }
    function chainOf(id) { var c = [id]; while (causeParent[c[0]]) c.unshift(causeParent[c[0]].from); return c; }

    // 5. Effects: follow what the asset feeds, gates and fulfils, and who backs up behind it.
    if (it.affect) {
      var fr = [target], seenE = {}; seenE[target] = true;
      for (var k = 0; k < 3 && fr.length; k++) {
        var nx = [];
        fr.forEach(function (id) {
          effectNext(id).forEach(function (x) {
            if (seenE[x.next]) return;
            seenE[x.next] = true;
            follow(x.e, 'effect');
            var f = readNode(x.next, 'affected via ' + REL[x.e.r].label);
            if (!f) return;
            var bad = anomalies(f, true);
            var rec = f.filter(function (z) { return z.erp; })[0];
            res.affected.push({ id: x.next, e: x.e, bad: bad, erp: rec ? rec.erp : null });
            res.steps.push({ kind: 'edge', e: x.e, text: 'Followed ' + sentence(x.e) + '. ' + (rec ? 'Pulled the ' + byId[x.next].system + ' record.' : 'Read ' + byId[x.next].label + ': ' + (bad.length ? bad.map(describe).join('; ') : 'within limits') + '.') });
            if (bad.length || rec) nx.push(x.next);
          });
        });
        fr = nx;
      }
      // Upstream steps that wait on the asset.
      E.filter(function (e) { return e.r === 'feeds' && e.t === target; }).forEach(function (e) {
        follow(e, 'backlog');
        var f = readNode(e.s, 'upstream, may back up');
        if (!f) return;
        var bl = f.filter(function (z) { return z.status === 'backlog'; });
        if (bl.length) {
          res.affected.push({ id: e.s, e: e, bad: bl, upstream: true });
          res.steps.push({ kind: 'edge', e: e, text: 'Checked upstream: ' + sentence(e) + '. ' + bl.map(describe).join('; ') + ': work is piling up in front of ' + n.label + '.' });
        }
      });
      // Others that share the root cause.
      if (res.rootCause) {
        res.chain.forEach(function (cid) {
          if (cid === target) return;
          E.filter(function (e) { return e.r === 'taps_into' && e.t === cid && e.s !== target && res.chain.indexOf(e.s) < 0; }).forEach(function (e) {
            follow(e, 'shared cause');
            var f = readNode(e.s, 'shares the cause via taps into');
            if (!f) return;
            var bad = anomalies(f, true);
            if (bad.length && !res.affected.some(function (a) { return a.id === e.s; })) {
              res.affected.push({ id: e.s, e: e, bad: bad, shared: true });
              res.steps.push({ kind: 'edge', e: e, text: 'Same cause, other users: ' + sentence(e) + '. ' + bad.map(describe).join('; ') + '.' });
            }
          });
        });
      }
    }

    // 6. Context: maintenance by asset, ERP by edge (already read above).
    var anomalous = res.visited.filter(function (id) { return anomalies(read[id], true).length; });
    if (scope.indexOf('maintenance') >= 0) {
      var wos = workOrders.filter(function (w) { return w.status === 'open' && (anomalous.indexOf(w.asset) >= 0 || w.asset === target); });
      wos.forEach(function (w) { res.context.push({ kind: 'work order', id: w.id, node: w.asset, text: w.text, opened: w.opened, priority: w.priority }); });
      res.steps.push({ kind: 'context', text: 'Pulled maintenance records for ' + (anomalous.length ? anomalous.map(function (id) { return byId[id].label; }).join(', ') : n.label) + ': ' + (wos.length ? wos.map(function (w) { return w.id + ' on ' + byId[w.asset].label + ', ' + w.text; }).join('; ') : 'no open work orders') + '.' });
    } else if (anomalous.length) {
      res.steps.push({ kind: 'deny', text: 'Maintenance records not read: outside this agent\u2019s read scope.' });
    }
    if (res.uncertain.length) res.steps.push({ kind: 'quality', text: 'Not used: ' + res.uncertain.map(function (u) { return u.topic; }).join(', ') + ' (quality UNCERTAIN).' });

    // 7. The answer, from the findings above.
    var ans = res.answer;
    var main = ownBad.filter(function (f) { return f.node === target; });
    if (main.length) ans.push(n.label + ': ' + main.map(function (f) { return f.tag.l + ' ' + valueText(f.tag) + ' against ' + limitText(f.tag); }).join(', ') + (res.local ? '. Its sibling is within limits, so the problem is local.' : '.'));
    else if (own && !ownBad.length) ans.push(n.label + ' is within limits on every topic read.');
    else if (!own && !n.erp) ans.push(n.label + ' is outside this agent\u2019s read scope, so it cannot answer for it.');
    if (it.why) {
      if (res.rootCause && res.rootCause !== target) {
        var r = res.rootCause;
        var path = [];
        res.chain.forEach(function (c, i) {
          if (!i) return;
          var e = causeParent[c].e;
          path.push(sentence(e) + (c === r ? '' : '; ' + byId[c].label + ' reads ' + causeBad[c].map(function (f) { return f.tag.l + ' ' + valueText(f.tag); }).join(', ')));
        });
        ans.push('Likely cause: ' + byId[r].label + ' is out of limits (' + causeBad[r].map(function (f) { return f.tag.l + ' ' + valueText(f.tag); }).join(', ') + '). The path the agent followed: ' + path.join('; ') + '.');
        var wo = res.context.filter(function (x) { return x.node === r; })[0];
        if (wo) ans.push('Open ' + wo.id + ' on ' + byId[wo.node].label + ': ' + wo.text + '.');
      }
      if (res.denied.length) ans.push('Not read, outside this agent\u2019s scope: ' + res.denied.map(function (d) { return byId[d.id].label; }).join(', ') + '. A cause may sit there; widen the scope through its owner to check.');
      if (res.proposals.length) {
        ans.push((res.rootCause && res.rootCause !== target ? 'Also, a' : 'The graph\u2019s edges do not explain it all. A') + ' reading names a link the graph lacks: ' + res.proposals.map(sentence).join('; ') + '. Approve it to let the agent follow it; until then that part stays unconfirmed.');
      } else if (!res.rootCause && ownBad.some(function (f) { return f.node === target; })) {
        ans.push(res.denied.length ? 'No cause found inside this agent\u2019s scope; some reads were refused.' : 'No cause found along the graph\u2019s edges. A person should inspect the asset.');
      }
    }
    if (it.affect) {
      res.affected.forEach(function (a) {
        if (a.erp) {
          var src = byId[a.e.t];
          var rateTag = (src.tags || []).filter(function (t) { return /per_h$/.test(t.n); })[0];
          var left = a.erp.qty - a.erp.shipped;
          var hLeft = hoursBetween(AS_OF, a.erp.due);
          if (rateTag && rateTag.v > 0) {
            var need = Math.round((left / rateTag.v) * 10) / 10;
            var atPlan = typeof rateTag.min === 'number' ? Math.round((left / rateTag.min) * 10) / 10 : null;
            a.risk = need > hLeft;
            ans.push(byId[a.id].label + ' (' + byId[a.id].system + '): ' + left + ' pumps still to ship, due in ' + hLeft + ' h. At ' + src.label + '\u2019s ' + rateTag.v + ' an hour that takes ' + need + ' h' + (a.risk ? ': at risk' + (atPlan != null && atPlan <= hLeft ? ' (at the minimum rate of ' + rateTag.min + ' it would take ' + atPlan + ' h, in time).' : '.') : ': on time.'));
          }
        } else if (a.bad.length) {
          ans.push((a.upstream ? 'Upstream, ' : a.shared ? 'Same cause, also hit: ' : 'Downstream, ') + a.bad.map(describe).join('; ') + '.');
        }
      });
      if (!res.affected.length) ans.push('Nothing it feeds, gates or fulfils is out of limits.');
    }
    var nTopics = res.reads.length;
    ans.push('Evidence: ' + res.followed.length + ' edge' + (res.followed.length === 1 ? '' : 's') + ' followed, ' + nTopics + ' of ' + totalTopics + ' live topics read' + (res.denied.length ? ', ' + res.denied.length + ' refused by scope' : '') + '.');
    return res;
  }

  AE.uns = {
    asOf: AS_OF,
    data: { nodes: nodes, edges: edges, workOrders: workOrders },
    REL: REL, REL_ORDER: REL_ORDER, SCOPES: SCOPES,
    byId: byId, path: path, children: children, depth: depth, order: order, area: area, inNamespace: inNamespace,
    evaluate: evaluate, valueText: valueText, limitText: limitText, resolve: resolve, intent: intent,
    sentence: sentence, allEdges: allEdges, walk: walk, totalTopics: totalTopics,
    questions: [
      'Why is Test stand 3 slow, and what does it affect?',
      'Why is pack-out behind?',
      'What does Chiller 2 affect?',
      'Is CNC cell 2 all right?'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
