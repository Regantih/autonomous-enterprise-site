/* Browser UI for /check/. Scoring lives in check-core.js; nothing is stored unless the
   visitor requests the email report. No inline styles (CSP style-src 'self'). */
(function () {
  'use strict';
  var root = document.getElementById('check-app');
  if (!root || typeof CHECK === 'undefined' || typeof checkDecode !== 'function' || typeof checkScore !== 'function') return;

  var Q = CHECK.questions;
  var N = Q.length;
  var answers = [];
  var cur = 0;
  var pendingTimer = null;
  var DEC = {};
  CHECK.decisions.forEach(function (d) { DEC[d.key] = d.name; });

  var DELETE_LINE = 'We delete your information after your conversation is over. If you ask for a report, we delete your email as soon as it is sent. Published Lab posts stay public only if you choose to publish them.';

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function clearPending() {
    if (pendingTimer !== null) { clearTimeout(pendingTimer); pendingTimer = null; }
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function focusHead() {
    var h = root.querySelector('[data-focus]');
    if (h) h.focus({ preventScroll: true });
    var top = root.getBoundingClientRect().top + window.pageYOffset - 80;
    window.scrollTo(0, top > 0 ? top : 0);
  }

  function intro() {
    clearPending();
    cur = 0;
    answers = [];
    root.setAttribute('data-screen', 'intro');
    var decs = CHECK.decisions.map(function (d) { return '<li>' + esc(d.name) + '</li>'; }).join('');
    root.innerHTML =
      '<h2 tabindex="-1" data-focus>The five decisions this check scores</h2>' +
      '<ol class="ck-decnames">' + decs + '</ol>' +
      '<p><button type="button" class="btn btn-primary" data-start>Start the check</button></p>' +
      '<p class="muted">Answer for the agent work your company does today. There are no right answers to guess. Your answers stay in your browser.</p>';
    root.querySelector('[data-start]').addEventListener('click', function () { ask(0); });
  }

  function ask(i) {
    clearPending();
    cur = i;
    root.setAttribute('data-screen', 'question');
    var q = Q[i];
    var opts = q.opts.map(function (o, k) {
      var on = answers[i] === k;
      return '<li><button type="button" class="ck-opt" data-k="' + k + '" aria-pressed="' + on + '">' +
        '<span class="ck-key" aria-hidden="true">' + (k + 1) + '</span><span>' + esc(o) + '</span></button></li>';
    }).join('');
    root.innerHTML =
      '<div class="ck-qhead">' +
        '<div class="ck-qbar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="' + N + '" aria-valuenow="' + i + '" aria-valuetext="Question ' + (i + 1) + ' of ' + N + '">' +
          '<span class="ck-qbar-fill"></span>' +
        '</div>' +
        '<p class="ck-qcount">Question ' + (i + 1) + ' of ' + N + (q.decision ? ' &middot; ' + esc(DEC[q.decision]) : ' &middot; Where you are today') + '</p>' +
      '</div>' +
      '<h2 id="ck-qtext" class="ck-qtext" tabindex="-1" data-focus>' + esc(q.q) + '</h2>' +
      '<ol class="ck-opts" aria-labelledby="ck-qtext">' + opts + '</ol>' +
      '<div class="ck-qnav">' +
        '<button type="button" class="ck-back" data-back>' + (i === 0 ? '&larr; Start again' : '&larr; Back') + '</button>' +
        '<span class="ck-hint">Tip: press 1 to ' + q.opts.length + ' to answer</span>' +
      '</div>';
    var barFill = root.querySelector('.ck-qbar-fill');
    if (barFill) barFill.style.width = (i / N * 100) + '%';
    root.querySelectorAll('.ck-opt').forEach(function (b) {
      b.addEventListener('click', function () { pick(+b.getAttribute('data-k')); });
    });
    root.querySelector('[data-back]').addEventListener('click', back);
    focusHead();
  }

  function pick(k) {
    clearPending();
    answers[cur] = k;
    root.querySelectorAll('.ck-opt').forEach(function (b) {
      b.setAttribute('aria-pressed', String(+b.getAttribute('data-k') === k));
    });
    pendingTimer = setTimeout(function () {
      pendingTimer = null;
      if (cur + 1 < N) ask(cur + 1);
      else {
        var code = answers.join('');
        history.replaceState(null, '', '#r=' + code);
        result(code);
      }
    }, prefersReducedMotion() ? 0 : 220);
  }

  function back() {
    if (cur === 0) { intro(); focusHead(); }
    else ask(cur - 1);
  }

  document.addEventListener('keydown', function (e) {
    if (root.getAttribute('data-screen') !== 'question') return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA') return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= Q[cur].opts.length) { e.preventDefault(); pick(n - 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'Backspace') { e.preventDefault(); back(); }
  });

  function buildReportForm() {
    var form = document.createElement('form');
    form.className = 'ck-report';
    form.noValidate = true;
    form.innerHTML =
      '<p class="eyebrow">Optional</p>' +
      '<h3>Get your personalized report by email</h3>' +
      '<p>One report, written for your answers, with next steps from the book. No spam, no newsletter, no list. We only write again if you reply.</p>' +
      '<div class="ck-fields">' +
        '<label class="ck-full"><span>Email <span class="ck-req">(required)</span></span><input type="email" name="email" autocomplete="email" required maxlength="254" aria-describedby="ck-report-status"></label>' +
        '<label><span>First name <span class="ck-opt-l">(optional)</span></span><input type="text" name="first_name" autocomplete="given-name" maxlength="60"></label>' +
        '<label><span>Company <span class="ck-opt-l">(optional)</span></span><input type="text" name="company" autocomplete="organization" maxlength="100"></label>' +
        '<label class="ck-hp" aria-hidden="true">Website<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"></label>' +
      '</div>' +
      '<label class="ck-consent"><input type="checkbox" name="consent" required aria-describedby="ck-report-status"><span>I agree that you use my email and answers to send me this one report, and delete my email and report as soon as it is sent.</span></label>' +
      '<p class="ck-del-note">' + esc(DELETE_LINE) + '</p>' +
      '<p><button type="submit" class="btn btn-primary">Send my report</button></p>' +
      '<p id="ck-report-status" class="ck-fstatus" role="status" aria-live="polite"></p>';
    return form;
  }

  function result(code) {
    var a = checkDecode(code);
    if (!a) { intro(); return; }
    answers = a.slice();
    var r = checkScore(a);
    root.setAttribute('data-screen', 'result');
    var bars = r.decisions.map(function (d, idx) {
      var isGap = r.gap && r.gap.key === d.key;
      return '<li class="ck-dec' + (isGap ? ' is-gap' : '') + '">' +
        '<div class="ck-dtop"><b>' + esc(d.name) + (isGap ? '<span class="ck-gap-tag">Biggest gap</span>' : '') + '</b><span>' + d.pct + '%</span></div>' +
        '<div class="ck-dbar" aria-hidden="true"><span class="ck-dbar-fill" data-pct="' + Math.max(d.pct, 2) + '" data-idx="' + idx + '"></span></div>' +
        '<p>' + esc(d.sentence) + '</p></li>';
    }).join('');
    var gapHtml = r.gap
      ? '<p class="eyebrow">Your biggest gap</p><h3>' + esc(r.gap.name) + '</h3><p>' + esc(r.gap.why) + '</p>'
      : '<p class="eyebrow">No single gap</p><h3>Your answers are strong on all five decisions</h3><p>The next work is to move up one level at a time, on evidence.</p>';
    var share = location.origin + '/check/#r=' + r.answers;
    var li = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(CHECK.site + '/check/');
    root.innerHTML =
      '<div class="ck-res">' +
        '<p class="eyebrow">Your result</p>' +
        '<h2 class="ck-lvl" tabindex="-1" data-focus><span class="ck-lcode">' + esc(r.levelInfo[0]) + '</span> ' + esc(r.levelInfo[1]) + '</h2>' +
        '<p class="ck-ldesc">' + esc(r.levelInfo[2]) + '</p>' +
        '<p class="ck-lnote">' + esc(r.note) + '</p>' +
        '<h3 class="ck-rh">The five decisions</h3>' +
        '<ol class="ck-decs">' + bars + '</ol>' +
        '<div class="ck-gap">' + gapHtml +
          '<p class="ck-readnext"><span>Read next</span><a href="/findings/#' + esc(r.finding.slug) + '">' + esc(r.finding.head) + '</a></p>' +
        '</div>' +
        '<div class="btn-row">' +
          '<a class="btn btn-dark" href="' + esc(CHECK.amazon) + '" rel="noopener" target="_blank">Get the book</a>' +
          '<a class="btn btn-ghost" href="' + esc(CHECK.guide) + '">Talk it through with the book\u2019s guide</a>' +
        '</div>' +
        '<div data-report-slot></div>' +
        '<div class="ck-share">' +
          '<p class="eyebrow">Share your result</p>' +
          '<div class="btn-row">' +
            '<button type="button" class="btn btn-dark" data-copy>Copy link</button>' +
            '<a class="btn btn-ghost" href="' + li + '" target="_blank" rel="noopener">Share the check on LinkedIn</a>' +
          '</div>' +
          '<p class="ck-copied" role="status" aria-live="polite"></p>' +
        '</div>' +
        '<p class="ck-again"><button type="button" class="ck-back" data-again>Take the check again</button></p>' +
      '</div>';

    root.querySelectorAll('.ck-dbar-fill').forEach(function (el) {
      el.style.width = el.getAttribute('data-pct') + '%';
    });

    var slot = root.querySelector('[data-report-slot]');
    if (slot) {
      var form = buildReportForm();
      slot.replaceWith(form);
      wireForm(form, r);
    }

    root.querySelector('[data-copy]').addEventListener('click', function () {
      var msg = root.querySelector('.ck-copied');
      function ok() { msg.textContent = 'Link copied. It opens this result.'; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(share).then(ok, function () { msg.textContent = share; });
      } else {
        msg.textContent = share;
      }
    });
    root.querySelector('[data-again]').addEventListener('click', function () {
      history.replaceState(null, '', location.pathname);
      intro();
      focusHead();
    });
    focusHead();
  }

  function wireForm(f, r) {
    var st = f.querySelector('.ck-fstatus');
    f.email.addEventListener('input', function () { f.email.removeAttribute('aria-invalid'); });
    f.consent.addEventListener('change', function () { f.consent.removeAttribute('aria-invalid'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        f.email.setAttribute('aria-invalid', 'true');
        st.textContent = 'Please enter a valid email address.';
        f.email.focus();
        return;
      }
      f.email.removeAttribute('aria-invalid');
      if (!f.consent.checked) {
        f.consent.setAttribute('aria-invalid', 'true');
        st.textContent = 'Please tick the box so we can send the report.';
        f.consent.focus();
        return;
      }
      f.consent.removeAttribute('aria-invalid');
      var btn = f.querySelector('button[type=submit]');
      btn.disabled = true;
      st.textContent = 'Sending\u2026';
      fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: email,
          first_name: f.first_name.value.trim(),
          company: f.company.value.trim(),
          consent: true,
          answers: r.answers,
          website: f.website.value
        })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j }; });
        })
        .then(function (x) {
          if (x.ok && x.j.ok) {
            var done = document.createElement('div');
            done.className = 'ck-report ck-report-done';
            done.setAttribute('role', 'status');
            done.tabIndex = -1;
            done.innerHTML = x.j.sent
              ? '<p class="eyebrow">Report sent</p>' +
                '<h3>Your report has been sent.</h3>' +
                '<p>We have deleted your email and report from our database.</p>'
              : '<p class="eyebrow">Report queued</p>' +
                '<h3>Your report request has been saved.</h3>' +
                '<p>We will delete your email and report from our database as soon as it is sent.</p>';
            f.replaceWith(done);
            done.focus();
          } else {
            btn.disabled = false;
            st.textContent = (x.j && x.j.error) || 'Something went wrong. Please try again in a minute.';
          }
        })
        .catch(function () {
          btn.disabled = false;
          st.textContent = 'We could not reach the server. Please try again in a minute.';
        });
    });
  }

  function route() {
    var m = /^#r=([0-9]{8})$/.exec(location.hash);
    if (m && checkDecode(m[1])) result(m[1]);
    else if (root.getAttribute('data-screen') !== 'question') intro();
  }
  window.addEventListener('hashchange', route);
  route();
})();
