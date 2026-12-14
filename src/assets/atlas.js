(function () {
  var v = document.getElementById('atlas-video');
  if (!v) return;
  var grid = document.querySelector('.atlas-grid');
  var total = parseFloat(grid.getAttribute('data-total')) || 1;
  var links = Array.prototype.slice.call(document.querySelectorAll('.atlas-ch'));
  var bar = document.getElementById('atlas-bar'), fill = document.getElementById('atlas-fill');
  var nt = document.getElementById('atlas-now-t'), ns = document.getElementById('atlas-now-s');
  var starts = links.map(function (a) { return parseFloat(a.getAttribute('data-start')); });
  starts.forEach(function (s) { var m = document.createElement('i'); m.style.left = (s / total * 100) + '%'; bar.appendChild(m); });
  function go(i, play) { v.currentTime = starts[i] + 0.01; if (play) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }
  links.forEach(function (a, i) {
    a.addEventListener('click', function (e) { e.preventDefault(); go(i, true); v.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', '#' + a.getAttribute('data-slug')); });
  });
  var last = -1;
  function upd() {
    var t = v.currentTime, k = 0;
    for (var i = 0; i < starts.length; i++) if (t >= starts[i]) k = i;
    fill.style.width = Math.min(100, t / total * 100) + '%';
    if (k !== last) {
      links.forEach(function (a, i) { a.classList.toggle('is-on', i === k); if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      nt.textContent = (k + 1) + '. ' + links[k].querySelector('.atlas-t').textContent;
      ns.textContent = links[k].querySelector('.atlas-s').textContent;
      last = k;
    }
  }
  v.addEventListener('timeupdate', upd);
  var h = location.hash.slice(1);
  if (h) { var j = links.findIndex(function (a) { return a.getAttribute('data-slug') === h; }); if (j >= 0) { setTimeout(function () { v.scrollIntoView({ block: 'center' }); }, 0); } if (j >= 0) v.addEventListener('loadedmetadata', function () { go(j, false); }, { once: true }); }
  upd();
})();
