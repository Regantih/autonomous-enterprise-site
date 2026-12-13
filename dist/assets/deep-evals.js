/* Browser + Node error analysis, failure taxonomy, and Cohen's kappa calculator (pure JS, no network or storage calls). */
(function (g) {
  'use strict';
  var AE = (g.AE = g.AE || {});

  var DEFAULT_LABELS = [
    'Pass',
    'Bad PDF parse',
    'Wrong tool call',
    'Missed policy rule',
    'Hallucinated fact',
    'Format error',
  ];

  // Sample, illustrative traces for classroom and self-practice use.
  var SAMPLE_TRACES = [
    { id: 1, text: 'INV-101: Matched PO and goods receipt; routed to AP queue with full citation.', raterA: 'Pass', raterB: 'Pass' },
    { id: 2, text: 'INV-102: Read scanned PDF total as 1,450 instead of 14,500 due to blurred decimal.', raterA: 'Bad PDF parse', raterB: 'Bad PDF parse' },
    { id: 3, text: 'INV-103: Called vendor-update tool instead of read-only lookup tool.', raterA: 'Wrong tool call', raterB: 'Wrong tool call' },
    { id: 4, text: 'INV-104: Approved duplicate invoice because date check compared string formats.', raterA: 'Missed policy rule', raterB: 'Missed policy rule' },
    { id: 5, text: 'INV-105: Quoted a shipping credit clause not present in the supplier contract.', raterA: 'Hallucinated fact', raterB: 'Hallucinated fact' },
    { id: 6, text: 'INV-106: Dropped line item 4 from a two-page PDF table during extraction.', raterA: 'Bad PDF parse', raterB: 'Bad PDF parse' },
    { id: 7, text: 'INV-107: Flagged 5-unit shortfall and drafted exception note for human review.', raterA: 'Pass', raterB: 'Pass' },
    { id: 8, text: 'INV-108: Returned free-form paragraph instead of required JSON approval schema.', raterA: 'Format error', raterB: 'Format error' },
    { id: 9, text: 'INV-109: Ignored regional tax-exemption rule and flagged a valid invoice.', raterA: 'Missed policy rule', raterB: 'Wrong tool call' },
    { id: 10, text: 'INV-110: Merged two adjacent columns in a landscape PDF packing slip.', raterA: 'Bad PDF parse', raterB: 'Bad PDF parse' },
    { id: 11, text: 'INV-111: Verified three-way match within tolerance and logged trace ID.', raterA: 'Pass', raterB: 'Pass' },
    { id: 12, text: 'INV-112: Cited an archived cost center from an old note instead of live lookup.', raterA: 'Hallucinated fact', raterB: 'Missed policy rule' },
  ];

  function cleanLabel(val) {
    return String(val == null ? '' : val).trim();
  }

  function parseTraces(text) {
    var lines = String(text || '').split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].trim();
      if (!trimmed) continue;
      out.push({
        id: out.length + 1,
        text: trimmed,
        raterA: 'Pass',
        raterB: 'Pass',
      });
    }
    return out;
  }

  function computeTaxonomy(labels) {
    var counts = Object.create(null);
    var total = 0;
    var passCount = 0;
    for (var i = 0; i < labels.length; i++) {
      var lab = cleanLabel(labels[i]);
      if (!lab) continue;
      total++;
      counts[lab] = (counts[lab] || 0) + 1;
      if (lab.toLowerCase() === 'pass') passCount++;
    }
    var keys = Object.keys(counts);
    var items = [];
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      items.push({
        label: key,
        count: counts[key],
        pct: total > 0 ? (counts[key] / total) * 100 : 0,
        isPass: key.toLowerCase() === 'pass',
      });
    }
    items.sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return a.label < b.label ? -1 : a.label > b.label ? 1 : 0;
    });
    return {
      total: total,
      passCount: passCount,
      failureCount: total - passCount,
      items: items,
    };
  }

  function computeKappa(raterA, raterB) {
    var aList = Array.isArray(raterA) ? raterA : [];
    var bList = Array.isArray(raterB) ? raterB : [];
    var len = Math.min(aList.length, bList.length);
    var pairs = [];
    var labelSet = Object.create(null);
    var countA = Object.create(null);
    var countB = Object.create(null);
    var matrix = Object.create(null);

    for (var i = 0; i < len; i++) {
      var a = cleanLabel(aList[i]);
      var b = cleanLabel(bList[i]);
      if (!a || !b) continue;
      pairs.push([a, b]);
      labelSet[a] = true;
      labelSet[b] = true;
      countA[a] = (countA[a] || 0) + 1;
      countB[b] = (countB[b] || 0) + 1;
      if (!matrix[a]) matrix[a] = Object.create(null);
      matrix[a][b] = (matrix[a][b] || 0) + 1;
    }

    var n = pairs.length;
    if (n === 0) {
      return {
        n: 0,
        agreed: 0,
        percentAgreement: null,
        po: null,
        pe: null,
        kappa: null,
        labels: [],
        matrix: {},
      };
    }

    var agreed = 0;
    for (var j = 0; j < n; j++) {
      if (pairs[j][0] === pairs[j][1]) agreed++;
    }
    var po = agreed / n;

    var labels = Object.keys(labelSet).sort();
    var pe = 0;
    for (var k = 0; k < labels.length; k++) {
      var lab = labels[k];
      var pa = (countA[lab] || 0) / n;
      var pb = (countB[lab] || 0) / n;
      pe += pa * pb;
    }

    var kappa;
    if (Math.abs(1 - pe) < 1e-12) {
      kappa = Math.abs(1 - po) < 1e-12 ? 1 : 0;
    } else {
      kappa = (po - pe) / (1 - pe);
    }

    return {
      n: n,
      agreed: agreed,
      percentAgreement: po * 100,
      po: po,
      pe: pe,
      kappa: kappa,
      labels: labels,
      matrix: matrix,
    };
  }

  function analyze(rows, mode) {
    var list = Array.isArray(rows) ? rows : [];
    var raterALabels = [];
    var raterBLabels = [];
    for (var i = 0; i < list.length; i++) {
      raterALabels.push(list[i].raterA);
      raterBLabels.push(list[i].raterB);
    }
    var singleMode = mode === 'single';
    var taxonomy = computeTaxonomy(raterALabels);
    return {
      mode: singleMode ? 'single' : 'dual',
      total: list.length,
      taxonomy: taxonomy,
      raterBTaxonomy: singleMode ? null : computeTaxonomy(raterBLabels),
      agreement: singleMode ? null : computeKappa(raterALabels, raterBLabels),
    };
  }

  AE.evals = {
    DEFAULT_LABELS: DEFAULT_LABELS,
    SAMPLE_TRACES: SAMPLE_TRACES,
    parseTraces: parseTraces,
    computeTaxonomy: computeTaxonomy,
    computeKappa: computeKappa,
    analyze: analyze,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
