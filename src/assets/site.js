(function () {
  'use strict';
  document.documentElement.classList.add('js');

  var MESSAGES = {
    valueMissing: function (label) { return label + ' is required.'; },
    typeMismatch: function () { return 'Please enter a valid email address.'; },
    tooShort: function (label, el) { return label + ' must be at least ' + el.minLength + ' characters.'; },
    tooLong: function (label, el) { return label + ' must be ' + el.maxLength + ' characters or fewer.'; },
    badInput: function () { return 'Please enter a valid date.'; }
  };

  function labelFor(form, el) {
    var fs = el.closest('fieldset');
    var lab = fs ? fs.querySelector('legend') : form.querySelector('label[for="' + el.id + '"]');
    var text = lab ? lab.firstChild.textContent : el.name;
    return text.replace(/\s+$/, '');
  }

  function errorSlot(form, name) {
    var el = form.querySelector('[name="' + name + '"]');
    if (!el) return null;
    var field = el.closest('.field');
    return field ? { field: field, input: el, slot: field.querySelector('.field-error') } : null;
  }

  function clearErrors(form) {
    form.querySelectorAll('.field-error').forEach(function (s) { s.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    var status = form.querySelector('.form-status');
    status.textContent = '';
    status.className = 'form-status';
  }

  function showErrors(form, errors) {
    var first = null;
    Object.keys(errors).forEach(function (name) {
      var t = errorSlot(form, name);
      if (!t || !t.slot) return;
      t.slot.textContent = errors[name];
      t.field.querySelectorAll('input, select, textarea').forEach(function (el) { el.setAttribute('aria-invalid', 'true'); });
      if (!first) first = t.input;
    });
    var count = Object.keys(errors).length;
    showStatus(form, count === 1 ? 'Please fix the highlighted field.' : 'Please fix the ' + count + ' highlighted fields.');
    if (first) first.focus();
  }

  function showStatus(form, text) {
    var status = form.querySelector('.form-status');
    status.textContent = text;
    status.className = 'form-status error';
  }

  function clientValidate(form) {
    var errors = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.type === 'hidden' || el.name === 'website' || errors[el.name]) return;
      if (typeof el.value === 'string' && el.type !== 'radio' && el.type !== 'checkbox' && el.value.trim() === '' && el.required) {
        errors[el.name] = MESSAGES.valueMissing(labelFor(form, el));
        return;
      }
      if (el.validity && !el.validity.valid) {
        var v = el.validity;
        var key = v.valueMissing ? 'valueMissing' : v.typeMismatch ? 'typeMismatch' : v.tooShort ? 'tooShort' : v.tooLong ? 'tooLong' : 'badInput';
        errors[el.name] = el.type === 'radio' ? 'Please choose one option.' : MESSAGES[key](labelFor(form, el), el);
      }
    });
    if (form.querySelector('input[name="goals"]') && !form.querySelector('input[name="goals"]:checked')) {
      errors.goals = 'Please choose at least one goal.';
    }
    return errors;
  }

  function collect(form) {
    var data = {};
    new FormData(form).forEach(function (value, key) {
      if (typeof value !== 'string') return;
      if (key === 'goals') (data.goals = data.goals || []).push(value);
      else data[key] = value;
    });
    return data;
  }

  function showSuccess(form) {
    var box = document.createElement('div');
    box.className = 'form-success';
    var h = document.createElement('h3');
    h.tabIndex = -1;
    h.textContent = form.getAttribute('data-success-title') || 'Thank you.';
    var p = document.createElement('p');
    p.textContent = form.getAttribute('data-success-body') || '';
    box.appendChild(h);
    box.appendChild(p);
    box.setAttribute('role', 'status');
    form.replaceWith(box);
    h.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'center' });
  }

  document.querySelectorAll('form.request-form').forEach(function (form) {
    form.noValidate = true;
    var button = form.querySelector('button[type="submit"]');
    var idle = button.textContent;

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (button.disabled) return;
      clearErrors(form);
      var errors = clientValidate(form);
      if (Object.keys(errors).length) { showErrors(form, errors); return; }

      button.disabled = true;
      button.textContent = 'Sending\u2026';
      form.setAttribute('aria-busy', 'true');

      fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(collect(form)),
        credentials: 'same-origin'
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (body) { return { res: res, body: body }; });
        })
        .then(function (r) {
          if (r.res.ok && r.body.ok) { showSuccess(form); return; }
          if (r.body.errors) { showErrors(form, r.body.errors); return; }
          showStatus(form, r.body.error || 'Something went wrong. Please try again later.');
          form.querySelector('.form-status').focus();
        })
        .catch(function () {
          showStatus(form, 'We could not send your request. Check your connection and try again.');
          form.querySelector('.form-status').focus();
        })
        .then(function () {
          if (!form.isConnected) return;
          button.disabled = false;
          button.textContent = idle;
          form.removeAttribute('aria-busy');
        });
    });
  });
  // Contact tabs (ARIA tabs pattern; without JS the panels stay stacked with anchor links).
  document.querySelectorAll('[data-tabs]').forEach(function (root) {
    var list = root.querySelector('.tablist');
    var tabs = Array.prototype.slice.call(root.querySelectorAll('.tab'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    list.setAttribute('role', 'tablist');
    panels.forEach(function (p) { p.setAttribute('role', 'tabpanel'); p.tabIndex = -1; });
    function select(i, focus) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute('role', 'tab');
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
      });
      if (focus) tabs[i].focus();
    }
    function fromHash() {
      var h = location.hash.slice(1);
      if (!h) return 0;
      for (var i = 0; i < panels.length; i++) {
        if (panels[i].id === h || panels[i].querySelector('[id="' + h + '"]')) return i;
      }
      return -1;
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function (e) {
        e.preventDefault();
        select(i, false);
        history.replaceState(null, '', '#' + panels[i].id);
      });
      t.addEventListener('keydown', function (e) {
        var n = tabs.length, k = e.key, j = null;
        if (k === 'ArrowRight') j = (i + 1) % n;
        else if (k === 'ArrowLeft') j = (i - 1 + n) % n;
        else if (k === 'Home') j = 0;
        else if (k === 'End') j = n - 1;
        if (j === null) return;
        e.preventDefault();
        select(j, true);
        history.replaceState(null, '', '#' + panels[j].id);
      });
    });
    var start = fromHash();
    select(start < 0 ? 0 : start, false);
    if (location.hash && start >= 0) list.scrollIntoView();
    window.addEventListener('hashchange', function () { var i = fromHash(); if (i >= 0) select(i, false); });
  });

  // Copy-to-clipboard for bios.
  document.querySelectorAll('.copy-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = document.getElementById(btn.getAttribute('data-copy'));
      var text = target.textContent.trim();
      function done(ok) {
        btn.textContent = ok ? 'Copied' : 'Select and copy';
        setTimeout(function () { btn.textContent = 'Copy'; }, 2000);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        var r = document.createRange(); r.selectNodeContents(target);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        done(false);
      }
    });
  });
})();

/* Small screens: sideways-scroll hints on wide tables and diagrams, and the "Talk to the book"
   button steps aside while the reader scrolls down. Classes only, so the CSP needs no inline style. */
(function () {
  'use strict';
  var HINTED = '.fw-table-wrap, .sl-wrap, .ar-svg-wrap, .ld-tablewrap';
  var MASKED = HINTED + ', .site-nav, .bp-track ul, .onpage .sa-jump';
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var seen = typeof WeakSet === 'function' ? new WeakSet() : null;
  var queued = false;

  function hintFor(w) {
    var prev = w.previousElementSibling;
    if (prev && prev.classList.contains('x-hint')) return prev;
    if (!w.matches(HINTED) || !w.parentNode) return null;
    var h = document.createElement('p');
    h.className = 'x-hint';
    h.setAttribute('aria-hidden', 'true');
    h.textContent = (coarse ? 'Swipe' : 'Scroll') + ' sideways to see more';
    h.hidden = true;
    w.parentNode.insertBefore(h, w);
    return h;
  }

  function edges(w) {
    var max = w.scrollWidth - w.clientWidth;
    w.classList.toggle('x-more', max > 2 && w.scrollLeft < max - 2);
    w.classList.toggle('x-less', max > 2 && w.scrollLeft > 2);
  }

  function update() {
    queued = false;
    document.querySelectorAll(MASKED).forEach(function (w) {
      if (seen && !seen.has(w)) { seen.add(w); w.addEventListener('scroll', function () { edges(w); }, { passive: true }); }
      var wide = w.clientWidth > 0 && w.scrollWidth > w.clientWidth + 2;
      w.classList.toggle('x-scroll', wide);
      edges(w);
      if (wide || (w.previousElementSibling && w.previousElementSibling.classList.contains('x-hint'))) {
        var h = hintFor(w);
        if (h && h.hidden === wide) h.hidden = !wide;
      }
    });
  }
  function queue() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(update); } }

  if (seen) {
    queue();
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('load', queue);
    if (window.MutationObserver) new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  }

  /* "Talk to the book" never sits on a diagram, swimlane, table, matrix or console, at any width:
     whenever one of them crosses the button's corner (home position plus a margin) it fades away, and it
     comes back once the corner is clear. Checked on first paint, on scroll, on resize, when fonts or
     diagrams finish drawing and when the page changes, so the first load is covered too. Phones also
     tuck it away while the reader scrolls down. The header keeps its own Talk to the book link. */
  var fab = document.querySelector('.guide-fab');
  if (fab && window.getComputedStyle) {
    var AVOID = 'svg, table, canvas, figure, pre, .sl-wrap, .fw-table-wrap, .ar-svg-wrap, .hf-svg-wrap, .al-wrap, ' +
      '.gr-canvas, .gr-stat-grid, .ld-tablewrap, .wf-grid, .ar-grid, .lr-console, .ctl-map, .or-ring, ' +
      '[class*="matrix"], [class*="console"], [data-diagram], .vz-calc, .vz-clerk, .vz-own, .vz-rm, .vz-pic, .vz-ctl, .vz-ask, ' +
      '.vz-flow, .vz-lad, .vz-pair, .vz-chap, .vz-cases';
    var SKIP = '.guide-fab, .site-header, .site-footer, [role="dialog"], dialog';
    var small = window.matchMedia ? window.matchMedia('(max-width: 59.99rem)') : { matches: false };
    var lastY = window.pageYOffset || 0, goingDown = false, framed = false;
    var home = function () {
      var cs = window.getComputedStyle(fab), m = 12;
      var vw = document.documentElement.clientWidth, vh = window.innerHeight;
      var right = vw - (parseFloat(cs.right) || 0), bottom = vh - (parseFloat(cs.bottom) || 0);
      return { left: right - fab.offsetWidth - m, top: bottom - fab.offsetHeight - m, right: right + m, bottom: bottom + m };
    };
    var covers = function () {
      if (!fab.offsetWidth) return false;
      var c = home(), els = document.querySelectorAll(AVOID);
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        var r = el.getBoundingClientRect();
        if (r.width < 48 || r.height < 32) continue;
        if (r.right <= c.left || r.left >= c.right || r.bottom <= c.top || r.top >= c.bottom) continue;
        if (el.closest(SKIP)) continue;
        return true;
      }
      return false;
    };
    var place = function () {
      framed = false;
      var y = window.pageYOffset || 0, d = y - lastY;
      if (Math.abs(d) >= 8) { goingDown = d > 0; lastY = y; }
      var keep = fab.contains(document.activeElement);
      var away = !keep && (covers() || (small.matches && goingDown && y > 240));
      if (fab.classList.contains('fab-away') !== away) fab.classList.toggle('fab-away', away);
      fab.setAttribute('aria-hidden', away ? 'true' : 'false');
      if (away) fab.setAttribute('tabindex', '-1'); else fab.removeAttribute('tabindex');
    };
    var soon = function () { if (!framed) { framed = true; (window.requestAnimationFrame || setTimeout)(place); } };
    place();
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon, { passive: true });
    window.addEventListener('orientationchange', soon);
    window.addEventListener('load', soon);
    document.addEventListener('DOMContentLoaded', soon);
    fab.addEventListener('blur', soon);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
    if (window.MutationObserver) new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
    if (window.ResizeObserver) new ResizeObserver(soon).observe(document.body);
    [150, 500, 1200, 2500].forEach(function (t) { setTimeout(soon, t); });
  }
})();

/* Header menu below 60rem: an accessible disclosure (button with aria-expanded controlling the nav).
   Without JavaScript the toggle stays hidden and the nav shows as a plain list. */
(function () {
  'use strict';
  var header = document.querySelector('.site-header');
  var btn = header && header.querySelector('.nav-toggle');
  var nav = btn && document.getElementById(btn.getAttribute('aria-controls'));
  if (!btn || !nav) return;
  btn.hidden = false;
  header.classList.add('nav-ready');
  function set(open, focusBack) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    nav.classList.toggle('is-open', open);
    if (!open && focusBack) btn.focus();
  }
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true', false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') set(false, nav.contains(document.activeElement) || document.activeElement === btn);
  });
  document.addEventListener('click', function (e) {
    if (btn.getAttribute('aria-expanded') === 'true' && !header.contains(e.target)) set(false, false);
  });
  header.addEventListener('focusout', function (e) {
    if (e.relatedTarget && !header.contains(e.relatedTarget)) set(false, false);
  });
  var wide = window.matchMedia && window.matchMedia('(min-width: 60rem)');
  if (wide && wide.addEventListener) wide.addEventListener('change', function () { if (wide.matches) set(false, false); });
})();

/* "On this page": open on wide screens (one row of links), a closed disclosure on phones.
   The current chip in a track's sideways row is scrolled into view without moving the page. */
(function () {
  'use strict';
  var wide = window.matchMedia && window.matchMedia('(min-width: 60rem)');
  var boxes = document.querySelectorAll('[data-onpage]');
  function sync() { boxes.forEach(function (d) { d.open = !!(wide && wide.matches); }); }
  if (boxes.length) {
    sync();
    if (wide && wide.addEventListener) wide.addEventListener('change', sync);
    boxes.forEach(function (d) {
      d.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a');
        if (a && !(wide && wide.matches)) d.open = false;
      });
    });
  }
  document.querySelectorAll('.bp-track ul').forEach(function (ul) {
    var cur = ul.querySelector('[aria-current="page"]');
    if (!cur || ul.scrollWidth <= ul.clientWidth) return;
    var li = cur.parentNode;
    ul.scrollLeft = Math.max(0, li.offsetLeft - ul.offsetLeft - 16);
  });
})();

/* Soft slide-in nudge to /check/: once per session after 40% scroll or 25s, never on /check/,
   respects prefers-reduced-motion, uses sessionStorage only. */
(function () {
  'use strict';
  if (typeof location === 'undefined' || /^\/check(\/|$)/.test(location.pathname || '')) return;
  if (typeof sessionStorage === 'undefined') return;
  var KEY = 'hle-nudge-v1';
  try { if (sessionStorage.getItem(KEY)) return; } catch (e) { /* storage unavailable */ }
  var shown = false;
  var timer = null;

  function show() {
    if (shown) return;
    shown = true;
    if (timer) { clearTimeout(timer); timer = null; }
    if (window.removeEventListener) window.removeEventListener('scroll', onScroll);
    try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* storage unavailable */ }
    if (!document.createElement || !document.body || !document.body.appendChild) return;

    var box = document.createElement('aside');
    box.className = 'nudge';
    box.setAttribute('aria-label', '2-minute readiness check');
    box.innerHTML =
      '<a class="nudge-link" href="/check/" aria-label="Take the 2-minute check">' +
        '<span class="nudge-dot" aria-hidden="true">2<small>min</small></span>' +
        '<span class="nudge-words">How ready is your company? <strong>Take the 2-minute check</strong></span>' +
      '</a>' +
      '<button type="button" class="nudge-close" aria-label="Dismiss">&times;</button>';
    document.body.appendChild(box);
    var closed = false;
    box.querySelector('.nudge-close').addEventListener('click', function () { closed = true; box.remove(); });

    // Find empty space. When scrolling stops, test a few spots near the screen edges.
    // Use the full pill where it fits. Use a small circle where only a small gap is free.
    // Hide when every spot covers content.
    var CONTENT = /^(P|H[1-6]|LI|DT|DD|A|BUTTON|IMG|PICTURE|SVG|VIDEO|CANVAS|IFRAME|INPUT|TEXTAREA|SELECT|LABEL|TABLE|THEAD|TBODY|TR|TD|TH|FIGURE|FIGCAPTION|BLOCKQUOTE|PRE|CODE|SPAN|STRONG|EM|B|I|SMALL|SUMMARY|DETAILS|FORM|NAV|HEADER|FOOTER|ASIDE|DIALOG)$/;
    function isContent(el) {
      for (var n = el, d = 0; n && n !== document.body && d < 6; n = n.parentElement, d++) {
        if (n === box) return false;
        if (CONTENT.test(n.tagName)) return true;
        var cs = window.getComputedStyle ? getComputedStyle(n) : null;
        if (!cs) continue;
        if (cs.position === 'fixed' || cs.position === 'sticky') return true;
        // A card or panel: its own background or border, narrower than the screen.
        var r = n.getBoundingClientRect();
        var painted = (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
          parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== 'none' || cs.backgroundImage !== 'none';
        if (painted && r.width < window.innerWidth * 0.85) return true;
        for (var c = n.firstChild; c; c = c.nextSibling) {
          if (c.nodeType === 3 && /\S/.test(c.nodeValue)) return true;
        }
      }
      return false;
    }
    function freeRatio(x, y, w, h) {
      var hits = 0, total = 0, cols = 5, rows = 3;
      for (var i = 0; i < cols; i++) {
        for (var j = 0; j < rows; j++) {
          var px = x + (w * (i + 0.5)) / cols, py = y + (h * (j + 0.5)) / rows;
          total++;
          if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) { hits++; continue; }
          var el = document.elementFromPoint(px, py);
          if (el && isContent(el)) hits++;
        }
      }
      return 1 - hits / total;
    }
    function place() {
      if (closed || typeof document.elementFromPoint !== 'function' || !box.getBoundingClientRect) return;
      var W = window.innerWidth, H = window.innerHeight, m = W < 576 ? 12 : 20;
      var headerEl = document.querySelector('.site-header');
      var top = (headerEl && headerEl.getBoundingClientRect ? Math.max(0, headerEl.getBoundingClientRect().bottom) : 0) + m;
      // Measure the pill once, in its pill shape.
      box.classList.remove('is-circle');
      var pw = Math.min(box.offsetWidth || 360, W - 2 * m), ph = box.offsetHeight || 48, cd = 64;
      var spots = [
        function (w, h) { return [m, H - h - m]; },               // bottom left
        function (w, h) { return [W - w - m, H - h - 88]; },      // bottom right, above the guide button
        function (w, h) { return [m, (H + top - h) / 2]; },       // middle left
        function (w, h) { return [W - w - m, (H + top - h) / 2]; }, // middle right
        function (w, h) { return [W - w - m, top]; },             // top right, under the header
        function (w, h) { return [m, top]; }                      // top left, under the header
      ];
      var best = null;
      for (var k = 0; k < spots.length && !best; k++) {
        var p = spots[k](pw, ph);
        if (freeRatio(p[0], p[1], pw, ph) >= 0.999) best = { x: p[0], y: p[1], circle: false };
      }
      for (var q = 0; q < spots.length && !best; q++) {
        var c = spots[q](cd, cd);
        if (freeRatio(c[0], c[1], cd, cd) >= 0.999) best = { x: c[0], y: c[1], circle: true };
      }
      if (!best) { box.classList.add('is-away'); return; }
      box.classList.toggle('is-circle', best.circle);
      box.style.left = Math.round(best.x) + 'px';
      box.style.top = Math.round(best.y) + 'px';
      box.style.right = 'auto';
      box.style.bottom = 'auto';
      box.classList.remove('is-away');
    }
    function settle() {
      if (closed) return;
      if (box.classList && box.classList.add) box.classList.add('is-away');
      // Sample while hidden, so the nudge never measures itself.
      try { place(); } catch (e) { if (box.classList && box.classList.remove) box.classList.remove('is-away'); }
    }
    (window.requestAnimationFrame || setTimeout)(function () {
      if (box.classList && box.classList.add) box.classList.add('is-in');
      try { settle(); } catch (e) { /* keep the default spot */ }
    });

    // Never cover what the reader is looking at: step aside while they scroll,
    // then find a free spot a moment after they stop.
    var idle = null;
    function onMove() {
      if (closed || !box.classList) return;
      if (box.classList.add) box.classList.add('is-away');
      if (idle) clearTimeout(idle);
      idle = setTimeout(settle, 900);
    }
    window.addEventListener('scroll', onMove, { passive: true });
    window.addEventListener('resize', onMove, { passive: true });
  }

  function onScroll() {
    var h = document.documentElement.scrollHeight;
    if (h > 0 && (window.pageYOffset + window.innerHeight) / h >= 0.4) show();
  }

  timer = setTimeout(show, 25000);
  window.addEventListener('scroll', onScroll, { passive: true });
})();
