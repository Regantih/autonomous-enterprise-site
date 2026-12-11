/* Browser UI for /lab/. Calls POST /api/lab (Workers AI) and loads approved posts from GET /api/lab/board. */
(function () {
  'use strict';
  var host = document.getElementById('lab-app');
  var board = document.getElementById('lab-board');
  if (!host || !board) return;

  var DELETE_LINE = 'We delete your information after your conversation is over. If you ask for a report, we delete your email as soon as it is sent. Published Lab posts stay public only if you choose to publish them.';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function paras(t) {
    return String(t || '').split(/\n\s*\n/).filter(function (p) { return p.trim(); })
      .map(function (p) { return '<p>' + esc(p.trim()) + '</p>'; }).join('');
  }
  function stepsHtml(list, headingTag) {
    if (!list || !list.length) return '';
    return '<' + headingTag + '>Next steps</' + headingTag + '><ol class="lb-steps">' +
      list.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
  }
  function citesHtml(findings, pages, headingTag) {
    var items = [];
    (findings || []).forEach(function (f) {
      items.push('<li><a href="' + esc(f.url) + '"><span>Finding ' + esc(f.n) + '</span> ' + esc(f.short) + '</a></li>');
    });
    (pages || []).forEach(function (p) {
      items.push('<li><a href="' + esc(p.path) + '"><span>Page</span> ' + esc(p.title) + '</a></li>');
    });
    if (!items.length) return '';
    return '<' + headingTag + '>Draws on</' + headingTag + '><ul class="lb-cites">' + items.join('') + '</ul>';
  }
  function answerHtml(a, headingTag) {
    return '<p class="eyebrow">' + (a.in_scope ? 'Proposed solution' : 'Outside the book\u2019s scope') + '</p>' +
      paras(a.answer) + stepsHtml(a.steps, headingTag) + citesHtml(a.findings, a.pages, headingTag);
  }

  var form = document.createElement('form');
  form.className = 'lb-form';
  form.id = 'lab-form';
  form.noValidate = true;
  form.innerHTML =
    '<label class="lb-label" for="lab-q">Your question</label>' +
    '<textarea id="lab-q" name="question" rows="5" maxlength="1000" required placeholder="Example: How do we decide which invoice decisions an agent can make alone?" aria-describedby="lab-tip lab-count"></textarea>' +
    '<p class="lb-meta"><span id="lab-tip">Do not include names, email addresses or confidential data.</span><span id="lab-count" aria-live="polite">0 / 1,000</span></p>' +
    '<label class="lb-hp" aria-hidden="true">Website<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"></label>' +
    '<label class="lb-consent"><input type="checkbox" name="publish"><span>Publish my question and answer to the public board. We review each post before it appears.</span></label>' +
    '<p class="lb-del-note">' + esc(DELETE_LINE) + '</p>' +
    '<p><button type="submit" class="btn btn-primary">Ask the Lab</button></p>' +
    '<p class="lb-status" role="status" aria-live="polite"></p>';

  var out = document.createElement('div');
  out.id = 'lab-answer';
  out.className = 'lb-answer';
  out.tabIndex = -1;
  out.hidden = true;

  host.textContent = '';
  host.appendChild(form);
  host.appendChild(out);

  var q = form.question;
  var count = document.getElementById('lab-count');
  var st = form.querySelector('.lb-status');
  function updateCount() {
    count.textContent = q.value.length.toLocaleString('en-US') + ' / 1,000';
  }
  q.addEventListener('input', updateCount);
  updateCount();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    st.className = 'lb-status';
    var text = q.value.trim();
    if (text.length < 10) { st.className = 'lb-status is-err'; st.textContent = 'Please type a full question.'; q.focus(); return; }
    if (text.length > 1000) { st.className = 'lb-status is-err'; st.textContent = 'Your question is too long. Use 1,000 characters or fewer.'; q.focus(); return; }
    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    st.textContent = 'The Lab is reading the book knowledge and findings. This can take up to 30 seconds\u2026';
    fetch('/api/lab', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ question: text, publish: form.publish.checked, website: form.website.value })
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j }; });
      })
      .then(function (x) {
        btn.disabled = false;
        if (!(x.ok && x.j.ok)) {
          st.className = 'lb-status is-err';
          st.textContent = (x.j && x.j.error) || 'Something went wrong. Please try again in a minute.';
          return;
        }
        if (!x.j.answer) { st.textContent = ''; return; }
        form.publish.checked = false;
        st.textContent = '';
        out.innerHTML =
          '<p class="lb-yourq"><span>Your question</span>' + esc(text) + '</p>' +
          answerHtml(x.j, 'h3') +
          (x.j.submitted
            ? '<p class="lb-note">Thank you. We review your question and answer before they appear on the public board.</p>'
            : '<p class="lb-del-note">Not published: we did not store your question or answer.</p>');
        out.hidden = false;
        out.focus();
      })
      .catch(function () {
        btn.disabled = false;
        st.className = 'lb-status is-err';
        st.textContent = 'We could not reach the server. Please try again in a minute.';
      });
  });

  function day(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  }
  fetch('/api/lab/board', { credentials: 'same-origin' })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      var items = (j && j.items) || [];
      if (!items.length) {
        board.innerHTML = '<p class="muted">No approved questions on the board yet.</p>';
        return;
      }
      board.innerHTML = items.map(function (it) {
        return '<article class="lb-board-item">' +
          '<p class="eyebrow">' + esc(day(it.created_at)) + '</p>' +
          '<h3>' + esc(it.question) + '</h3>' +
          '<div class="lb-board-ans">' + answerHtml(it, 'h4') + '</div>' +
          '</article>';
      }).join('');
    })
    .catch(function () {
      board.innerHTML = '<p class="muted">The board is not available right now.</p>';
    });
})();
