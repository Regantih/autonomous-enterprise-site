// Shared scoring for the readiness check. Used in the browser (assets/check.js)
// and in the Pages worker (_worker.js), so the screen and the email always agree.
// Expects a global-scope constant CHECK = {questions, decisions, levels, feedback, steps, findings}.

var GAP_PRIORITY = ["stop", "trust", "who", "where", "pays"];

function checkDecode(s) {
  if (typeof s !== "string" || !/^[0-5][0-3]{7}$/.test(s)) return null;
  return s.split("").map(Number);
}

function checkScore(a) {
  var Q = CHECK.questions, idx = {};
  Q.forEach(function (q, i) { idx[q.key] = i; });
  var stated = a[0];
  var decisions = CHECK.decisions.map(function (d) {
    var qs = [];
    Q.forEach(function (q, i) { if (q.decision === d.key) qs.push(i); });
    var sum = 0, weakest = qs[0];
    qs.forEach(function (i) { sum += a[i]; if (a[i] < a[weakest]) weakest = i; });
    return {
      key: d.key, name: d.name, why: d.why,
      pct: Math.round(sum / (3 * qs.length) * 100),
      weakest: Q[weakest].key,
      sentence: CHECK.feedback[Q[weakest].key][a[weakest]]
    };
  });
  var total = 0;
  for (var i = 1; i < a.length; i++) total += a[i];
  var avg = total / (a.length - 1);
  // Governance ceiling: the average sets a level, and the weakest control caps it.
  var avgLevel = avg < 0.75 ? 1 : avg < 1.5 ? 2 : avg < 2.25 ? 3 : 4;
  var controlMin = Math.min(a[idx.limits], a[idx.owner], a[idx.money], a[idx.stop]);
  var controlCap = 1 + controlMin;
  var ceiling = Math.min(avgLevel, controlCap);
  var level = Math.min(stated, ceiling);
  var low = Math.min.apply(null, decisions.map(function (d) { return d.pct; }));
  var gap = null;
  if (low < 100) {
    for (var p = 0; p < GAP_PRIORITY.length && !gap; p++) {
      decisions.forEach(function (d) { if (!gap && d.key === GAP_PRIORITY[p] && d.pct === low) gap = d; });
    }
  }
  var gapQ = gap ? gap.weakest : "none";
  var findingSlug = gap ? Q[idx[gapQ]].finding : "autonomy-levels";
  var finding = null;
  CHECK.findings.forEach(function (f) { if (f.slug === findingSlug) finding = f; });
  var note;
  if (stated === 0) {
    note = "You have not put agents into real work yet. The controls you described would support L" + ceiling + " when you start.";
  } else if (stated > ceiling) {
    note = "Your most trusted agent works at L" + stated + ", but your controls support L" + ceiling + ". The book's rule: capability sets what is possible, governance sets what is allowed, and the lower applies.";
  } else if (stated < ceiling) {
    note = "Your controls would support L" + ceiling + ". Move up one level at a time, on evidence.";
  } else {
    note = "Your controls match the level your agents work at today.";
  }
  if (stated === 5) note += " The book treats L5 as a boundary, not a target.";
  return {
    answers: a.join(""), stated: stated, ceiling: ceiling, level: level,
    levelInfo: CHECK.levels[level], decisions: decisions, note: note,
    gap: gap, gapQuestion: gapQ, steps: CHECK.steps[gapQ], finding: finding
  };
}
