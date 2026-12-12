(function () {
  var deck = document.getElementById('deck');
  var slides = Array.prototype.slice.call(deck.querySelectorAll('.slide'));
  var total = slides.length - 1; // last is the end card
  var i = parseInt(deck.dataset.start, 10) || 0;
  var notesOn = localStorage.getItem('ashp.notes') === '1';
  var bar = document.getElementById('progressBar');
  var counter = document.getElementById('counter');
  var saveTimer = null;

  function save(n) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      fetch('/modules/' + deck.dataset.module + '/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': deck.dataset.csrf },
        body: JSON.stringify({ slide: Math.min(n, total - 1) }),
        credentials: 'same-origin'
      }).catch(function () {});
    }, 250);
  }
  function show(n) {
    i = Math.max(0, Math.min(n, slides.length - 1));
    slides.forEach(function (s, k) { s.hidden = k !== i; });
    slides[i].querySelectorAll('.slide-notes').forEach(function (el) { el.hidden = !notesOn; });
    bar.style.width = Math.round(Math.min(i + 1, total) / total * 100) + '%';
    counter.textContent = i < total ? (i + 1) + ' / ' + total : 'Done';
    document.getElementById('prevBtn').disabled = i === 0;
    document.getElementById('nextBtn').disabled = i === slides.length - 1;
    history.replaceState(null, '', '?s=' + Math.min(i, total - 1));
    save(i);
  }
  function toggleNotes() {
    notesOn = !notesOn;
    localStorage.setItem('ashp.notes', notesOn ? '1' : '0');
    document.getElementById('notesBtn').setAttribute('aria-pressed', notesOn);
    show(i);
  }
  document.getElementById('prevBtn').onclick = function () { show(i - 1); };
  document.getElementById('nextBtn').onclick = function () { show(i + 1); };
  document.getElementById('notesBtn').onclick = toggleNotes;
  document.getElementById('notesBtn').setAttribute('aria-pressed', notesOn);
  document.getElementById('fsBtn').onclick = function () {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {});
  };
  document.addEventListener('keydown', function (e) {
    if (e.target.matches('input, textarea')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); show(i + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(i - 1); }
    else if (e.key === 'Home') show(0);
    else if (e.key === 'End') show(slides.length - 1);
    else if (e.key === 'n' || e.key === 'N') toggleNotes();
    else if (e.key === 'f' || e.key === 'F') document.getElementById('fsBtn').click();
  });
  var x0 = null;
  deck.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  deck.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1));
    x0 = null;
  });
  show(i);
})();
