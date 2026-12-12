(function () {
  var form = document.getElementById('quizForm');
  if (!form) return;
  var scored = form.querySelectorAll('fieldset.question:not(.short)');
  var out = document.getElementById('answered');
  var submitted = false;
  function count() {
    var n = 0;
    scored.forEach(function (fs) {
      var r = fs.querySelector('input[type=radio]:checked');
      var t = fs.querySelector('input[type=text]');
      if (r || (t && t.value.trim())) { n++; fs.classList.add('done'); } else fs.classList.remove('done');
    });
    out.textContent = n + ' of ' + scored.length + ' answered';
    return n;
  }
  form.addEventListener('input', count);
  form.addEventListener('change', count);
  form.addEventListener('submit', function (e) {
    var n = count();
    if (n < scored.length && !confirm((scored.length - n) + ' question(s) are unanswered and will be marked wrong. Submit anyway?')) { e.preventDefault(); return; }
    submitted = true;
  });
  // let people submit with blanks after confirming: drop the required attributes
  form.querySelectorAll('[required]').forEach(function (el) { el.removeAttribute('required'); });
  window.addEventListener('beforeunload', function (e) { if (!submitted && count() > 0) { e.preventDefault(); e.returnValue = ''; } });
  count();
})();
