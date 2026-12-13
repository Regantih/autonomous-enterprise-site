/* Browser-only UI mounts for tier classifier, error analysis/kappa lab, and lethal trifecta checker (no network or storage calls). */
(function () {
  'use strict';

  var FULL_PRIVACY =
    'We delete your information after your conversation is over. If you ask for a report, we delete your email as soon as it is sent. Published Lab posts stay public only if you choose to publish them.';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtPct(v) {
    return v == null ? '—' : v.toFixed(1) + '%';
  }

  function fmtDec(v) {
    return v == null ? '—' : v.toFixed(3);
  }

  // --- 1. Tier Classifier Lab (/deep/builder-lane/ and /build/take-it-to-work/) ---
  function mountTierLab(host) {
    if (!window.AE || !window.AE.tier) return;
    var mode = host.getAttribute('data-tier-mode') || 'leader';
    var isBuilder = mode === 'builder';
    var prefix = isBuilder ? 'bt-tier-' : 'dp-tier-';

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="dp-lab-head">' +
        '<h3>' + (isBuilder ? 'Check which tier your agent belongs in' : 'Interactive lab: Self-built agent tier classifier') + '</h3>' +
        '<p>' + (isBuilder
          ? 'Describe what your agent reads, writes, and shares. The classifier runs in your browser and shows the tier, the rule that set it, and the controls you owe.'
          : 'Describe one employee-built agent below. Pure browser logic evaluates the T0/T1/T2 rules and the owner-exit rule.') + '</p>' +
      '</div>' +
      '<div class="dp-lc-grid">' +
        '<div class="dp-lc-field">' +
          '<label class="dp-lab-label" for="' + prefix + 'reads">What it reads</label>' +
          '<select id="' + prefix + 'reads">' +
            '<option value="own">Builder\'s own data only</option>' +
            '<option value="team">Team-shared data</option>' +
            '<option value="enterprise">Enterprise system data</option>' +
          '</select>' +
        '</div>' +
        '<div class="dp-lc-field">' +
          '<label class="dp-lab-label" for="' + prefix + 'writes">What it writes</label>' +
          '<select id="' + prefix + 'writes">' +
            '<option value="none">Read-only (no writes)</option>' +
            '<option value="draft">Drafts or personal notes only</option>' +
            '<option value="system_of_record">Writes to a system of record</option>' +
          '</select>' +
        '</div>' +
        '<div class="dp-lc-field">' +
          '<label class="dp-lab-label" for="' + prefix + 'audience">Who sees the output</label>' +
          '<select id="' + prefix + 'audience">' +
            '<option value="builder">Only the builder</option>' +
            '<option value="one_team">One team</option>' +
            '<option value="multi_team">More than one team or external</option>' +
          '</select>' +
        '</div>' +
        '<div class="dp-lc-field">' +
          '<label class="dp-lab-label" for="' + prefix + 'data">Data class</label>' +
          '<select id="' + prefix + 'data">' +
            '<option value="public_internal">Public or standard internal</option>' +
            '<option value="restricted">Restricted (PII, ledger, health, regulated)</option>' +
          '</select>' +
        '</div>' +
        '<div class="dp-lc-field">' +
          '<label class="dp-lab-label" for="' + prefix + 'teams">How many teams use it</label>' +
          '<input id="' + prefix + 'teams" type="number" min="1" max="500" step="1" value="1">' +
        '</div>' +
        '<div class="dp-lc-field">' +
          '<label class="dp-lab-label" for="' + prefix + 'owner">Owner still in role?</label>' +
          '<select id="' + prefix + 'owner">' +
            '<option value="yes">Yes, named owner is active in role</option>' +
            '<option value="no">No, owner left or changed role</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      '<p class="dp-lab-privacy">' + esc(FULL_PRIVACY) + ' This classifier runs entirely in your browser and stores nothing.</p>' +
      '<div class="dp-lab-out" id="' + prefix + 'out" aria-live="polite"></div>';

    host.textContent = '';
    host.appendChild(wrap);

    var elReads = document.getElementById(prefix + 'reads');
    var elWrites = document.getElementById(prefix + 'writes');
    var elAudience = document.getElementById(prefix + 'audience');
    var elData = document.getElementById(prefix + 'data');
    var elTeams = document.getElementById(prefix + 'teams');
    var elOwner = document.getElementById(prefix + 'owner');
    var out = document.getElementById(prefix + 'out');

    function render() {
      var res = window.AE.tier.classify({
        reads: elReads.value,
        writes: elWrites.value,
        audience: elAudience.value,
        dataClass: elData.value,
        teamsCount: elTeams.value,
        ownerInRole: elOwner.value === 'yes',
      });
      var badgeCls = res.paused ? 'dp-tier-badge is-pause' : res.tier === 'T2' ? 'dp-tier-badge is-t2' : res.tier === 'T1' ? 'dp-tier-badge is-t1' : 'dp-tier-badge is-t0';
      var controlsHtml = res.controls.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('');
      var rulesHtml = res.rulesTriggered.map(function (r) {
        return '<li><b>' + esc(r.id) + ' (' + esc(r.label) + '):</b> ' + esc(r.reason) + '</li>';
      }).join('');
      out.innerHTML =
        '<div class="dp-lab-panel">' +
          '<p class="dp-tier-head"><span class="' + badgeCls + '">' + esc(res.tierName) + (res.paused ? ' — PAUSED' : '') + '</span></p>' +
          '<p><b>Rule that set the tier:</b> ' + esc(res.primaryRule.id) + ' — ' + esc(res.primaryRule.reason) + '</p>' +
          (res.exitAction ? '<p class="dp-lab-warn"><b>Exit rule active:</b> ' + esc(res.exitAction) + '</p>' : '') +
          '<h4>Controls owed</h4>' +
          '<ul>' + controlsHtml + '</ul>' +
          '<h4>All rules fired</h4>' +
          '<ul>' + rulesHtml + '</ul>' +
        '</div>';
    }

    var inputs = [elReads, elWrites, elAudience, elData, elTeams, elOwner];
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('change', render);
      inputs[i].addEventListener('input', render);
    }
    render();
  }

  // --- 2. Error Analysis & Cohen's Kappa Lab (/deep/evals-from-errors/ and /build/check-it/) ---
  function mountEvalsLab(host) {
    if (!window.AE || !window.AE.evals) return;
    var api = window.AE.evals;
    var mode = host.getAttribute('data-evals-mode') === 'single' ? 'single' : 'dual';
    var isSingle = mode === 'single';
    var prefix = isSingle ? 'bt-ev-' : 'dp-ev-';

    var state = {
      rows: api.SAMPLE_TRACES.map(function (t) {
        return { id: t.id, text: t.text, raterA: t.raterA, raterB: t.raterB };
      }),
    };

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="dp-lab-head">' +
        '<h3>' + (isSingle ? 'Interactive tool: Label your runs and rank the top failure' : 'Interactive lab: Error analysis taxonomy and Cohen\'s kappa') + '</h3>' +
        '<p>' + (isSingle
          ? 'Paste your agent runs below (one per line) or load the 12 sample traces (Sample, illustrative). Tag each run with one failure label to see what to fix first.'
          : 'Paste real traces below (one per line) or load the 12 built-in sample traces (Sample, illustrative). Tag each trace in both rater columns to compute the ranked taxonomy, percent agreement, and Cohen\'s kappa.') + '</p>' +
      '</div>' +
      '<label class="dp-lab-label" for="' + prefix + 'input">Paste traces (one per line)</label>' +
      '<textarea id="' + prefix + 'input" rows="4" placeholder="Paste one agent trace or run summary per line"></textarea>' +
      '<div class="dp-ev-actions">' +
        '<button type="button" class="btn btn-dark" id="' + prefix + 'parse">Use pasted traces</button>' +
        '<button type="button" class="btn btn-ghost" id="' + prefix + 'sample">Load 12 sample traces (Sample, illustrative)</button>' +
      '</div>' +
      '<p class="dp-lab-privacy">' + esc(FULL_PRIVACY) + ' This tool runs entirely in your browser and stores nothing.</p>' +
      '<div class="dp-table-wrap"><table class="dp-table dp-ev-table">' +
        '<caption>Trace labelling table (' + (isSingle ? 'one-rater mode' : 'two-rater mode') + ')</caption>' +
        '<thead><tr><th scope="col">#</th><th scope="col">Trace</th><th scope="col">' + (isSingle ? 'Failure label' : 'Rater A') + '</th>' + (isSingle ? '' : '<th scope="col">Rater B</th>') + '</tr></thead>' +
        '<tbody id="' + prefix + 'tbody"></tbody>' +
      '</table></div>' +
      '<div class="dp-lab-out" id="' + prefix + 'out" aria-live="polite"></div>';

    host.textContent = '';
    host.appendChild(wrap);

    var ta = document.getElementById(prefix + 'input');
    var btnParse = document.getElementById(prefix + 'parse');
    var btnSample = document.getElementById(prefix + 'sample');
    var tbody = document.getElementById(prefix + 'tbody');
    var out = document.getElementById(prefix + 'out');

    function labelOptions(selected) {
      var blank = '<option value=""' + (!selected ? ' selected' : '') + '>— Unlabeled —</option>';
      return blank + api.DEFAULT_LABELS.map(function (lab) {
        return '<option value="' + esc(lab) + '"' + (lab === selected ? ' selected' : '') + '>' + esc(lab) + '</option>';
      }).join('');
    }

    function renderTable() {
      tbody.innerHTML = state.rows.map(function (row, idx) {
        var selA = '<select aria-label="Trace ' + row.id + (isSingle ? ' failure label' : ' Rater A label') + '" data-row="' + idx + '" data-rater="A">' + labelOptions(row.raterA) + '</select>';
        var selB = isSingle ? '' : '<td><select aria-label="Trace ' + row.id + ' Rater B label" data-row="' + idx + '" data-rater="B">' + labelOptions(row.raterB) + '</select></td>';
        return '<tr><td>' + row.id + '</td><td>' + esc(row.text) + '</td><td>' + selA + '</td>' + selB + '</tr>';
      }).join('');
    }

    function renderStats() {
      var res = api.analyze(state.rows, mode);
      var taxRows = res.taxonomy.items.map(function (it) {
        return '<tr><td>' + esc(it.label) + '</td><td>' + it.count + '</td><td>' + fmtPct(it.pct) + '</td></tr>';
      }).join('');

      var kappaHtml = '';
      if (!isSingle && res.agreement) {
        var ag = res.agreement;
        var verdict = ag.n === 0
          ? 'Add at least one labelled trace.'
          : ag.kappa == null
            ? 'All compared traces share one label, so kappa is undefined (0/0). Add more varied traces before automating.'
            : ag.kappa >= 0.8
              ? 'Strong agreement: your failure labels are clear enough to automate checks.'
              : ag.kappa >= 0.6
                ? 'Moderate agreement: review the traces where raters disagreed and sharpen label definitions.'
                : 'Low agreement: do not build an LLM judge yet. Rewrite the rubric with both raters first.';
        kappaHtml =
          '<div class="dp-lc-results">' +
            '<div class="dp-lc-stat"><span>Traces compared</span><strong>' + ag.n + '</strong><small>' + ag.agreed + ' exact matches</small></div>' +
            '<div class="dp-lc-stat"><span>Percent agreement (p<sub>o</sub>)</span><strong>' + fmtPct(ag.percentAgreement) + '</strong><small>p<sub>o</sub> = ' + fmtDec(ag.po) + '</small></div>' +
            '<div class="dp-lc-stat"><span>Chance agreement (p<sub>e</sub>)</span><strong>' + fmtDec(ag.pe) + '</strong><small>Expected by random chance</small></div>' +
            '<div class="dp-lc-stat is-highlight"><span>Cohen\'s kappa (&kappa;)</span><strong>' + fmtDec(ag.kappa) + '</strong><small>(p<sub>o</sub> &minus; p<sub>e</sub>) / (1 &minus; p<sub>e</sub>)</small></div>' +
          '</div>' +
          '<p>' + esc(verdict) + '</p>';
      }

      var topFailure = null;
      for (var i = 0; i < res.taxonomy.items.length; i++) {
        if (!res.taxonomy.items[i].isPass) { topFailure = res.taxonomy.items[i]; break; }
      }

      out.innerHTML =
        '<div class="dp-lab-panel">' +
          kappaHtml +
          '<h4>Ranked taxonomy (' + (isSingle ? 'your labels' : 'Rater A labels') + ': ' + res.taxonomy.total + ' traces, ' + res.taxonomy.failureCount + ' failures)</h4>' +
          (topFailure ? '<p><b>Top failure to fix first:</b> ' + esc(topFailure.label) + ' (' + topFailure.count + ' of ' + res.taxonomy.total + ' traces).</p>' : '<p><b>No failures tagged yet.</b></p>') +
          '<div class="dp-table-wrap"><table class="dp-table">' +
            '<thead><tr><th scope="col">Label</th><th scope="col">Count</th><th scope="col">Share</th></tr></thead>' +
            '<tbody>' + (taxRows || '<tr><td colspan="3">No traces loaded.</td></tr>') + '</tbody>' +
          '</table></div>' +
        '</div>';
    }

    tbody.addEventListener('change', function (e) {
      var sel = e.target;
      if (!sel || sel.tagName !== 'SELECT') return;
      var idx = Number(sel.getAttribute('data-row'));
      var rater = sel.getAttribute('data-rater');
      if (!state.rows[idx]) return;
      if (rater === 'A') state.rows[idx].raterA = sel.value;
      else if (rater === 'B') state.rows[idx].raterB = sel.value;
      renderStats();
    });

    btnParse.addEventListener('click', function () {
      var parsed = api.parseTraces(ta.value);
      if (!parsed.length) return;
      state.rows = parsed;
      renderTable();
      renderStats();
    });

    btnSample.addEventListener('click', function () {
      state.rows = api.SAMPLE_TRACES.map(function (t) {
        return { id: t.id, text: t.text, raterA: t.raterA, raterB: t.raterB };
      });
      ta.value = '';
      renderTable();
      renderStats();
    });

    renderTable();
    renderStats();
  }

  // --- 3. Lethal Trifecta Lab (/build/stay-safe/) ---
  function mountTrifectaLab(host) {
    if (!window.AE || !window.AE.trifecta) return;
    var api = window.AE.trifecta;
    var items = api.DEFAULT_ITEMS.map(function (it) {
      return { name: it.name, privateData: it.privateData, untrustedInput: it.untrustedInput, canSendOut: it.canSendOut };
    });

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="dp-lab-head">' +
        '<h3>Interactive tool: Lethal trifecta checker</h3>' +
        '<p>List every tool and data source in one agent session. Mark what each item touches. If all three legs are present together, the checker flags the combination and shows which leg to cut.</p>' +
      '</div>' +
      '<div class="dp-tri-add">' +
        '<label class="dp-lab-label" for="bt-tri-new">Add a tool or data source</label>' +
        '<div class="dp-tri-add-row">' +
          '<input id="bt-tri-new" type="text" maxlength="100" placeholder="e.g., Team chat, Issue tracker, Browser tool">' +
          '<button type="button" class="btn btn-dark" id="bt-tri-add-btn">Add item</button>' +
        '</div>' +
      '</div>' +
      '<p class="dp-lab-privacy">' + esc(FULL_PRIVACY) + ' This checker runs entirely in your browser and stores nothing.</p>' +
      '<div class="dp-table-wrap"><table class="dp-table dp-tri-table">' +
        '<caption>Tools and data sources in this session</caption>' +
        '<thead><tr><th scope="col">Tool or data source</th><th scope="col">Private data</th><th scope="col">Untrusted input</th><th scope="col">Can send out</th><th scope="col"><span class="visually-hidden">Remove</span></th></tr></thead>' +
        '<tbody id="bt-tri-tbody"></tbody>' +
      '</table></div>' +
      '<div class="dp-lab-out" id="bt-tri-out" aria-live="polite"></div>';

    host.textContent = '';
    host.appendChild(wrap);

    var inpNew = document.getElementById('bt-tri-new');
    var btnAdd = document.getElementById('bt-tri-add-btn');
    var tbody = document.getElementById('bt-tri-tbody');
    var out = document.getElementById('bt-tri-out');

    function renderTable() {
      tbody.innerHTML = items.map(function (it, idx) {
        return '<tr>' +
          '<td><b>' + esc(it.name) + '</b></td>' +
          '<td><input type="checkbox" aria-label="' + esc(it.name) + ': private data" data-idx="' + idx + '" data-leg="privateData"' + (it.privateData ? ' checked' : '') + '></td>' +
          '<td><input type="checkbox" aria-label="' + esc(it.name) + ': untrusted input" data-idx="' + idx + '" data-leg="untrustedInput"' + (it.untrustedInput ? ' checked' : '') + '></td>' +
          '<td><input type="checkbox" aria-label="' + esc(it.name) + ': can send out" data-idx="' + idx + '" data-leg="canSendOut"' + (it.canSendOut ? ' checked' : '') + '></td>' +
          '<td><button type="button" class="dp-tri-del" data-del="' + idx + '" aria-label="Remove ' + esc(it.name) + '">Remove</button></td>' +
        '</tr>';
      }).join('');
    }

    function renderResult() {
      var res = api.evaluate(items);
      var statusBadge = res.isLethal
        ? '<span class="dp-tier-badge is-pause">LETHAL TRIFECTA PRESENT (3 of 3 legs)</span>'
        : '<span class="dp-tier-badge is-t0">Safe from trifecta (' + res.legsPresent + ' of 3 legs)</span>';

      var combosHtml = '';
      if (res.isLethal) {
        var shown = res.combinations.slice(0, 6).map(function (c) {
          return '<li>Untrusted input (<b>' + esc(c.untrustedInput) + '</b>) can steer the agent to read private data (<b>' + esc(c.privateData) + '</b>) and send it out via <b>' + esc(c.canSendOut) + '</b>.</li>';
        }).join('');
        var more = res.combinations.length > 6 ? '<p class="muted">Showing 6 of ' + res.combinations.length + ' lethal combinations.</p>' : '';
        combosHtml = '<h4>Flagged combinations (' + res.combinations.length + ')</h4><ul>' + shown + '</ul>' + more;
      }

      var sugHtml = res.suggestions.map(function (s) {
        return '<li><b>' + esc(s.title) + ':</b> ' + esc(s.detail) + '</li>';
      }).join('');

      out.innerHTML =
        '<div class="dp-lab-panel">' +
          '<p class="dp-tier-head">' + statusBadge + '</p>' +
          '<div class="dp-lc-results">' +
            '<div class="dp-lc-stat"><span>Private data</span><strong>' + (res.hasPrivate ? 'Yes (' + res.privateItems.length + ')' : 'No') + '</strong><small>' + esc(res.privateItems.join(', ') || 'None') + '</small></div>' +
            '<div class="dp-lc-stat"><span>Untrusted input</span><strong>' + (res.hasUntrusted ? 'Yes (' + res.untrustedItems.length + ')' : 'No') + '</strong><small>' + esc(res.untrustedItems.join(', ') || 'None') + '</small></div>' +
            '<div class="dp-lc-stat"><span>Can send out</span><strong>' + (res.hasSend ? 'Yes (' + res.sendItems.length + ')' : 'No') + '</strong><small>' + esc(res.sendItems.join(', ') || 'None') + '</small></div>' +
          '</div>' +
          combosHtml +
          '<h4>' + (res.isLethal ? 'How to break the trifecta (cut one leg)' : 'Next check') + '</h4>' +
          '<ul>' + sugHtml + '</ul>' +
        '</div>';
    }

    tbody.addEventListener('change', function (e) {
      var cb = e.target;
      if (!cb || cb.type !== 'checkbox') return;
      var idx = Number(cb.getAttribute('data-idx'));
      var leg = cb.getAttribute('data-leg');
      if (!items[idx] || !leg) return;
      items[idx][leg] = cb.checked;
      renderResult();
    });

    tbody.addEventListener('click', function (e) {
      var btn = e.target;
      if (!btn || !btn.hasAttribute('data-del')) return;
      var idx = Number(btn.getAttribute('data-del'));
      items.splice(idx, 1);
      renderTable();
      renderResult();
    });

    function addItem() {
      var name = inpNew.value.trim();
      if (!name) return;
      items.push({ name: name, privateData: false, untrustedInput: false, canSendOut: false });
      inpNew.value = '';
      renderTable();
      renderResult();
    }

    btnAdd.addEventListener('click', addItem);
    inpNew.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        addItem();
      }
    });

    renderTable();
    renderResult();
  }

  var tierNodes = document.querySelectorAll('[data-tier-lab]');
  for (var i = 0; i < tierNodes.length; i++) mountTierLab(tierNodes[i]);

  var evalNodes = document.querySelectorAll('[data-evals-lab]');
  for (var j = 0; j < evalNodes.length; j++) mountEvalsLab(evalNodes[j]);

  var triNodes = document.querySelectorAll('[data-trifecta-lab]');
  for (var k = 0; k < triNodes.length; k++) mountTrifectaLab(triNodes[k]);
})();
