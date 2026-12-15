/* ASHP Competency Academy - single-file edition. Data is stored in this browser (localStorage). */
(function () {
'use strict';
var MODULES = window.ASHP_CONTENT;
var BRAND = 'AIONESOL | Ask Your Pharmacist';
var CREDIT = 'Shaikh Hussam Lateef — BS-Pharm, PharmD, MSc Pharmacotherapy & Medicines Management · Chief Pharmacist, Department of Pharmacy Services, Tabba Heart Institute, Karachi';
var KEY = 'ashpAcademy.v1';
var DESIG = ['Pharmacist', 'Clinical Pharmacist', 'Pharmacy Technician', 'Pharmacy Assistant', 'Pharmacy Intern', 'Supervisor', 'Administrator', 'Other'];
var GRADED = { mcq: 1, tf: 1, numeric: 1 };

/* ---------- sha256 (sync, for local password hashing) ---------- */
function sha256(ascii) {
  function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
  var mp = Math.pow, maxWord = mp(2, 32), result = '', words = [], asciiBitLength, i, j;
  ascii = unescape(encodeURIComponent(ascii));
  asciiBitLength = ascii.length * 8;
  var hash = [], k = [], primeCounter = 0, isComposite = {};
  for (var candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mp(candidate, .5) * maxWord) | 0;
      k[primeCounter++] = (mp(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  hash = hash.slice(0, 8);
  ascii += '\x80';
  while (ascii.length % 64 - 56) ascii += '\x00';
  for (i = 0; i < ascii.length; i++) {
    j = ascii.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = ((asciiBitLength / maxWord) | 0);
  words[words.length] = (asciiBitLength);
  for (j = 0; j < words.length;) {
    var w = words.slice(j, j += 16), oldHash = hash;
    hash = hash.slice(0, 8);
    for (i = 0; i < 64; i++) {
      var w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
      var temp1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
        (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
      var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { var b = (hash[i] >> (j * 8)) & 255; result += ((b < 16) ? 0 : '') + b.toString(16); }
  return result;
}
function hashPw(pw, salt) { return sha256(salt + '|' + pw); }
function newSalt() { var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }

/* ---------- storage ---------- */
var DB;
function defaults() {
  var salt = newSalt();
  return {
    seq: 1,
    users: [{ id: 1, name: 'Pharmacy Administrator', email: 'admin@pharmacy.local', role: 'admin', desig: 'Administrator', dept: '', empId: '', salt: salt, pw: hashPw('99231', salt), active: true, mustChange: false, created: now(), lastLogin: null }],
    attempts: [], progress: {}, certs: [], mods: {}, qhidden: {}, customQ: [], open: {}, drafts: {}, revoked: [], last: {},
    settings: { passMark: 75, perQuiz: 0, shuffle: true, maxAttempts: 0, showAnswers: true, facility: 'Tabba Heart Institute', appName: 'ASHP Competency Academy'}
  };
}
function load() {
  try { DB = JSON.parse(localStorage.getItem(KEY)); } catch (e) { DB = null; }
  if (!DB || !DB.users) { DB = defaults(); save(); }
  var d = defaults();
  Object.keys(d).forEach(function (k) { if (DB[k] === undefined) DB[k] = d[k]; });
  Object.keys(d.settings).forEach(function (k) { if (DB.settings[k] === undefined) DB.settings[k] = d.settings[k]; });
  if (!DB.adminPw99231) { var a = DB.users.filter(function (x) { return x.id === 1 && x.role === 'admin'; })[0]; if (a) { a.salt = newSalt(); a.pw = hashPw('99231', a.salt); a.mustChange = false; } DB.adminPw99231 = true; save(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); }
  catch (e) { alert('Could not save data in this browser (storage full or blocked). Export a backup from Admin → Settings.'); }
}
function nid() { DB.seq = (DB.seq || 1) + 1; return DB.seq; }
function now() { return new Date().toISOString(); }

/* ---------- helpers ---------- */
function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function rich(t) {
  return esc(t).replace(/\((?:I|i)nsert name of facility\)/g, esc(DB.settings.facility))
    .replace(/\((?:I|i)nsert ([^()]*)\)/g, '<mark class="local" title="Facility-specific: follow local policy">local policy: $1</mark>')
    .replace(/\n/g, '<br>');
}
function fmtDate(d) { return d ? new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; }
function pct(v) { return v == null ? '—' : (Math.round(v * 10) / 10) + '%'; }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function flash(type, msg) { sessionStorage.setItem('ashp.flash', JSON.stringify({ type: type, msg: msg })); }
function go(h) { if (location.hash === h) route(); else location.hash = h; }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function emailOk(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

function me() { var id = +sessionStorage.getItem('ashp.uid'); var u = DB.users.filter(function (x) { return x.id === id && x.active; })[0]; return u || null; }
function userById(id) { return DB.users.filter(function (x) { return x.id === +id; })[0]; }
function modById(id) { return MODULES.filter(function (m) { return m.id === id; })[0]; }
function modTitle(m) { return (DB.mods[m.id] && DB.mods[m.id].title) || m.title; }
function modActive(m) { return !(DB.mods[m.id] && DB.mods[m.id].hidden); }
function passMark(m) { var o = DB.mods[m.id]; return o && o.pm != null && o.pm !== '' ? +o.pm : +DB.settings.passMark; }
function allQ(m) { return m.q.concat(DB.customQ.filter(function (q) { return q.mid === m.id; })); }
function activeQ(m) { return allQ(m).filter(function (q) { return !DB.qhidden[q.id]; }); }
function gradedQ(m) { return activeQ(m).filter(function (q) { return GRADED[q.t]; }); }
function qById(m, id) { return allQ(m).filter(function (q) { return q.id === id; })[0]; }

function grade(q, r) {
  if (!GRADED[q.t]) return null;
  if (r == null || r === '') return false;
  if (q.t === 'numeric') {
    var m = String(r).replace(/,/g, '').match(/-?\d*\.?\d+/); if (!m) return false;
    var v = parseFloat(m[0]); var tol = Math.max(Math.abs(q.v) * 0.02, 1e-9);
    return Math.abs(v - q.v) <= tol;
  }
  return String(r).trim().toLowerCase() === String(q.a).trim().toLowerCase();
}

function summary(uid) {
  var mods = MODULES.filter(modActive).map(function (m) {
    var at = DB.attempts.filter(function (a) { return a.uid === uid && a.mid === m.id; });
    var best = at.length ? Math.max.apply(null, at.map(function (a) { return a.score; })) : null;
    var passed = at.some(function (a) { return a.pass; });
    var p = (DB.progress[uid] || {})[m.id];
    var slides = m.slides.length;
    var cert = DB.certs.filter(function (c) { return c.uid === uid && c.mid === m.id; }).slice(-1)[0] || null;
    return {
      m: m, best: best, passed: passed, attempts: at.length, last: at.length ? at[at.length - 1].at : null,
      readPct: p && slides ? Math.min(100, Math.round((p.max + 1) / slides * 100)) : 0, readDone: !!(p && p.done),
      graded: gradedQ(m).length, cert: cert,
      status: at.length ? (passed ? 'passed' : 'failed') : (p ? 'in_progress' : 'not_started')
    };
  });
  var quiz = mods.filter(function (x) { return x.graded; });
  var att = quiz.filter(function (x) { return x.best != null; });
  var passedN = quiz.filter(function (x) { return x.passed; }).length;
  return {
    mods: mods, quizCount: quiz.length, passed: passedN,
    overall: att.length ? Math.round(att.reduce(function (s, x) { return s + x.best; }, 0) / att.length * 10) / 10 : null,
    completion: quiz.length ? Math.round(passedN / quiz.length * 100) : 0,
    readCount: mods.filter(function (x) { return x.readDone; }).length
  };
}
var STATUS = { passed: 'Passed', failed: 'Not passed yet', in_progress: 'In progress', not_started: 'Not started' };

/* ---------- layout ---------- */
function layout(body, opts) {
  opts = opts || {};
  var u = me(); var path = location.hash || '#/';
  var nav = '';
  if (u) {
    var on = function (p) { return path.indexOf(p) === 0 ? ' class="on"' : ''; };
    if (u.role === 'admin') {
      nav += '<a href="#/admin"' + (path === '#/admin' ? ' class="on"' : '') + '>Dashboard</a><a href="#/admin/users"' + on('#/admin/user') + '>Users</a><a href="#/admin/modules"' + on('#/admin/m') + '>Modules</a><a href="#/admin/reports"' + on('#/admin/reports') + '>Reports</a><a href="#/admin/settings"' + on('#/admin/settings') + '>Settings</a><a href="#/library"' + on('#/library') + '>Chapter PDFs</a><a href="#/dashboard"' + on('#/dashboard') + '>Learner view</a>';
    } else {
      nav += '<a href="#/dashboard"' + on('#/dashboard') + '>My learning</a><a href="#/history"' + on('#/history') + '>My results</a><a href="#/library"' + on('#/library') + (path.indexOf('#/read') === 0 ? ' class="on"' : '') + '>Complete chapters</a><a href="#/report"' + on('#/report') + '>Progress report</a><a href="#/save"' + on('#/save') + '>Save &amp; resume</a>';
    }
    nav += '<a href="#/about"' + on('#/about') + '>About</a><span class="who">' + esc(u.name) + (u.role === 'admin' ? ' <em class="tag">Admin</em>' : ' <em class="tag sub">Subscriber</em>') + '</span>' + (u.role === 'admin' ? '<a href="#/password">Password</a>' : '') + '<button class="link" id="logoutBtn">Sign out</button>';
  }
  var f = null; try { f = JSON.parse(sessionStorage.getItem('ashp.flash')); } catch (e) {}
  sessionStorage.removeItem('ashp.flash');
  document.body.className = opts.bodyClass || '';
  document.getElementById('app').innerHTML =
    '<header class="topbar"><a class="brand" href="#/"><span class="logo">℞</span><span><strong>' + esc(DB.settings.appName) + '</strong><small>Pharmacy staff only · ' + esc(DB.settings.facility) + '</small></span></a><nav class="nav">' + nav + '</nav></header>' +
    '<main class="container">' + (f ? '<div class="flash ' + f.type + '" role="status">' + esc(f.msg) + '</div>' : '') + body + '</main>' +
    '<footer class="footer"><div class="footer-brand">' + BRAND + '</div><div class="footer-credit">' + esc(CREDIT) + '</div><div class="footer-note">Learning content adapted from ASHP <em>Competence Assessment Tools for Health-System Pharmacies</em> for internal pharmacy staff training.</div></footer>';
  var lb = $('#logoutBtn'); if (lb) lb.onclick = function () { sessionStorage.removeItem('ashp.uid'); history.replaceState(null, '', '#/login'); route(); };
  window.scrollTo(0, 0);
}

/* ---------- auth pages ---------- */
function pageLogin() {
  layout('<section class="auth-card"><h1>Sign in</h1><p class="muted">Competency training and assessment for pharmacy staff of ' + esc(DB.settings.facility) + '.</p>' +
    '<div class="tabs"><button type="button" class="tab on" data-tab="sub">Subscriber sign-in</button><button type="button" class="tab" data-tab="adm">Admin sign-in</button></div>' +
    '<div data-pane="sub">' +
    '<div class="resume-box first"><button type="button" class="btn accent" id="accBtn">Load my login file</button><span class="muted small">Use the login file the administrator gave you (or your saved progress file), then enter your password.</span></div>' +
    '<form id="sf" class="stack"><label>Email<input type="email" name="email" required></label><label>Password<input type="password" name="pw" required></label><button class="btn primary">Sign in</button></form>' +
    '<details class="alt"><summary>Sign in with an access key instead</summary><form id="kf" class="stack"><label>Your personal access key<textarea name="key" rows="3" required placeholder="Paste the access key you received from the administrator (starts with AK1.)"></textarea></label><button class="btn">Sign in with key</button></form></details>' +
    '<p class="muted small">Subscribers are registered only by the pharmacy administrator.</p></div>' +
    '<form id="af" class="stack" data-pane="adm" hidden><label>Admin password<input type="password" name="pw" required autocomplete="current-password"></label><button class="btn primary">Sign in as admin</button></form>' +
    '</section>', { bodyClass: 'auth' });
  var enter = function (u, msg) { u.lastLogin = now(); save(); sessionStorage.setItem('ashp.uid', u.id); if (msg) flash('success', msg); go(u.role === 'admin' ? '#/admin' : ((DB.last || {})[u.id] || '#/dashboard')); };
  $$('.tab').forEach(function (t) { t.onclick = function () { $$('.tab').forEach(function (x) { x.classList.toggle('on', x === t); }); $$('[data-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== t.getAttribute('data-tab'); }); var f = $('[data-pane="' + t.getAttribute('data-tab') + '"] input'); if (f) f.focus(); }; });
  $('#af').onsubmit = function (e) {
    e.preventDefault(); var pw = this.pw.value;
    var u = DB.users.filter(function (x) { return x.role === 'admin' && x.active && x.pw && hashPw(pw, x.salt) === x.pw; })[0];
    if (!u) { flash('error', 'Incorrect admin password.'); pageLogin(); return $('[data-tab=adm]').click(); }
    enter(u);
  };
  $('#sf').onsubmit = function (e) {
    e.preventDefault(); var email = this.email.value.trim().toLowerCase(), pw = this.pw.value;
    var u = DB.users.filter(function (x) { return x.email.toLowerCase() === email && x.role === 'staff'; })[0];
    if (!u) { flash('error', 'This subscriber is not set up in this browser yet. Click “Load my login file” first, or sign in with your access key.'); return pageLogin(); }
    if (!u.active) { flash('error', 'This account is inactive.'); return pageLogin(); }
    if (!u.pw || hashPw(pw, u.salt) !== u.pw) { flash('error', 'Incorrect email or password.'); return pageLogin(); }
    enter(u);
  };
  $('#kf').onsubmit = function (e) {
    e.preventDefault(); var r = keyLogin(this.key.value);
    if (r.err) { flash('error', r.err); return pageLogin(); }
    enter(r.u, 'Signed in with your personal access key.');
  };
  $('#accBtn').onclick = loginFromFile;
}
function pagePassword() {
  var u = me();
  layout('<section class="card narrow"><h1>Change password</h1>' + (u.mustChange ? '<p class="muted">You are using a temporary password. Choose a new one to continue.</p>' : '') +
    '<form id="f" class="stack">' + (u.pw ? '<label>Current password<input type="password" name="cur" required></label>' : '') + '<label>New password (5+ characters)<input type="password" name="pw" minlength="5" required></label><label>Confirm new password<input type="password" name="pw2" minlength="5" required></label><button class="btn primary">Save password</button></form></section>');
  $('#f').onsubmit = function (e) {
    e.preventDefault();
    var cur = this.cur ? this.cur.value : '';
    if (u.pw && hashPw(cur, u.salt) !== u.pw) { flash('error', 'Your current password is incorrect.'); return pagePassword(); }
    if (this.pw.value.length < 5) { flash('error', 'The new password must be at least 5 characters.'); return pagePassword(); }
    if (this.pw.value !== this.pw2.value) { flash('error', 'The new passwords do not match.'); return pagePassword(); }
    if (u.pw && this.pw.value === cur) { flash('error', 'Choose a different password.'); return pagePassword(); }
    u.salt = newSalt(); u.pw = hashPw(this.pw.value, u.salt); u.mustChange = false; save();
    flash('success', 'Password updated.'); go(u.role === 'admin' ? '#/admin' : '#/dashboard');
  };
}

/* ---------- subscriber pages ---------- */
function statsHtml(items) { return '<div class="stats">' + items.map(function (i) { return '<div class="stat"><span class="num">' + i[0] + '</span><span>' + i[1] + '</span>' + (i[2] != null ? '<div class="bar"><i style="width:' + i[2] + '%"></i></div>' : '') + '</div>'; }).join('') + '</div>'; }

function pageDashboard() {
  var u = me(), s = summary(u.id), html = '<div class="module-head"><h1>Welcome, ' + esc(u.name.split(' ')[0]) + '</h1><div class="actions"><a class="btn" href="#/report">My progress report (PDF)</a></div></div>';
  html += statsHtml([[pct(s.overall), 'Overall score'], [s.passed + '/' + s.quizCount, 'Chapters passed'], [s.completion + '%', 'Completion', s.completion], [s.readCount, 'Presentations finished']]);
  var secs = [];
  s.mods.forEach(function (x) { var sec = secs.filter(function (z) { return z.name === x.m.sec; })[0]; if (!sec) { sec = { name: x.m.sec, list: [] }; secs.push(sec); } sec.list.push(x); });
  secs.forEach(function (sec) {
    html += '<h2 class="section-title">' + esc(sec.name) + '</h2><div class="grid">';
    sec.list.forEach(function (x) {
      html += '<a class="module-card status-' + x.status + '" href="#/m/' + x.m.id + '"><div class="mc-top"><span class="chap">Chapter ' + x.m.ch + '</span><span class="pill ' + x.status + '">' + STATUS[x.status] + '</span></div><h3>' + esc(modTitle(x.m)) + '</h3>' +
        '<div class="mc-meta"><span>' + (x.m.slides.length ? x.m.slides.length + ' slides' : 'Assessment only') + '</span><span>' + x.graded + ' quiz questions</span>' + (x.cert ? '<span class="' + (x.cert.result === 'competent' ? 'ok' : 'warn') + '">Checklist: ' + (x.cert.result === 'competent' ? 'certified' : 'not yet') + '</span>' : '') + '</div>' +
        '<div class="bar small"><i style="width:' + x.readPct + '%"></i></div><div class="mc-foot"><span>Read ' + x.readPct + '%</span><span>Best ' + pct(x.best) + '</span></div></a>';
    });
    html += '</div>';
  });
  layout(html);
}

function attemptsTable(list, withModule) {
  if (!list.length) return '<p class="muted">No attempts yet.</p>';
  return '<table class="table"><thead><tr><th>Date</th>' + (withModule ? '<th>Chapter</th>' : '') + '<th>Score</th><th>Correct</th><th>Result</th><th></th></tr></thead><tbody>' +
    list.map(function (a) { var m = modById(a.mid); return '<tr><td>' + fmtDate(a.at) + '</td>' + (withModule ? '<td>Ch ' + m.ch + ' · ' + esc(modTitle(m)) + '</td>' : '') + '<td>' + pct(a.score) + '</td><td>' + a.correct + '/' + a.total + '</td><td><span class="pill ' + (a.pass ? 'passed' : 'failed') + '">' + (a.pass ? 'Pass' : 'Fail') + '</span></td><td><a href="#/result/' + a.id + '">Review</a></td></tr>'; }).join('') + '</tbody></table>';
}

function pageModule(id) {
  var m = modById(id); if (!m || !modActive(m)) return notFound();
  var u = me(), x = summary(u.id).mods.filter(function (z) { return z.m.id === id; })[0];
  var maxA = +DB.settings.maxAttempts || 0, shortN = activeQ(m).filter(function (q) { return q.t === 'short'; }).length;
  var at = DB.attempts.filter(function (a) { return a.uid === u.id && a.mid === id; }).slice().reverse();
  var html = '<p class="crumbs"><a href="#/dashboard">My learning</a> › ' + esc(m.sec) + '</p><div class="module-head"><div><span class="chap">Chapter ' + m.ch + '</span><h1>' + esc(modTitle(m)) + '</h1></div><div class="actions">' +
    (m.slides.length ? '<a class="btn primary" href="#/slides/' + id + '/' + ((DB.progress[u.id] || {})[id] ? DB.progress[u.id][id].last : 0) + '">' + (x.readPct ? (x.readDone ? 'Review slides' : 'Continue slides') : 'Start slides') + ' (' + m.slides.length + ')</a>' : '') +
    (x.graded ? (maxA && x.attempts >= maxA ? '<span class="btn disabled">No attempts left</span>' : '<a class="btn accent" href="#/quiz/' + id + '">' + (x.attempts ? 'Retake quiz' : 'Take quiz') + '</a>') : '') + '</div></div>';
  html += statsHtml([m.slides.length ? [x.readPct + '%', 'Slides read', x.readPct] : ['—', 'Assessment only'], [pct(x.best), 'Best score'], [passMark(m) + '%', 'Pass mark'], [x.attempts + (maxA ? '/' + maxA : ''), 'Attempts']]);
  html += '<div class="two-col"><section class="card"><h2>Learning objectives</h2>' + (m.obj.length ? '<ol>' + m.obj.map(function (o) { return '<li>' + rich(o) + '</li>'; }).join('') + '</ol>' : '<p class="muted">No objectives listed for this chapter.</p>') +
    '<h2>About the quiz</h2><p>' + x.graded + ' scored questions' + (shortN ? ' plus ' + shortN + ' short-answer questions for self-review (not scored)' : '') + '. You pass at ' + passMark(m) + '% or more.</p></section>' +
    '<section class="card"><h2>Competence checklist</h2>' + (x.cert ? '<p>Last certification: <span class="pill ' + (x.cert.result === 'competent' ? 'passed' : 'failed') + '">' + (x.cert.result === 'competent' ? 'Competent' : 'Not yet competent') + '</span> on ' + fmtDate(x.cert.at) + '</p>' : (m.chk.length ? '<p class="muted">Not yet certified. Your supervisor will observe and certify these items.</p>' : '')) +
    (m.chk.length ? '<ul class="checklist">' + m.chk.map(function (c) { return '<li>' + rich(c) + '</li>'; }).join('') + '</ul>' : '<p class="muted">No checklist for this chapter.</p>') + '</section></div>';
  if (at.length) html += '<section class="card"><h2>Attempt history</h2>' + attemptsTable(at) + '</section>';
  layout(html);
}

function pageSlides(id, start) {
  var m = modById(id); if (!m || !m.slides.length) return notFound();
  var u = me(), total = m.slides.length, i = Math.min(Math.max(+start || 0, 0), total);
  var notesOn = localStorage.getItem('ashp.notes') === '1';
  document.body.className = 'deck-page';
  function slideHtml(k) {
    if (k >= total) return '<section class="slide kind-end"><div class="slide-inner slide-cover"><h1>End of presentation</h1><p class="cover-sub">You have reviewed all ' + total + ' slides.</p><p>' + (gradedQ(m).length ? '<a class="btn accent" href="#/quiz/' + id + '">Take the quiz</a> ' : '') + '<a class="btn" href="#/m/' + id + '">Back to chapter</a></p><p class="cover-credit">' + BRAND + '<br><span style="font-weight:400">' + esc(CREDIT) + '</span></p></div></section>';
    var s = m.slides[k], inner;
    if (s.kind === 'title') inner = '<div class="slide-cover"><div class="cover-kicker">' + esc(m.sec) + ' · Chapter ' + m.ch + '</div><h1>' + esc(modTitle(m)) + '</h1><p class="cover-sub">Competence training for pharmacy staff · ' + esc(DB.settings.facility) + '</p><p class="cover-credit">' + BRAND + '</p></div>';
    else if (s.kind === 'objectives') inner = '<h2>' + esc(s.title) + '</h2><ol class="slide-list">' + s.bullets.map(function (b) { return '<li>' + rich(b) + '</li>'; }).join('') + '</ol>';
    else inner = '<h2>' + esc(s.title) + '</h2><ul class="slide-list">' + (s.items || []).map(function (it) { return '<li class="lvl' + it.level + (it.h ? ' sub-h' : '') + '">' + rich(it.text) + '</li>'; }).join('') + '</ul>' + (s.kind === 'checklist' ? '<p class="slide-hint">Your supervisor will certify these items by direct observation.</p>' : '');
    return '<section class="slide kind-' + s.kind + '"><div class="slide-inner">' + inner + '</div>' + (s.notes && notesOn ? '<aside class="slide-notes"><h3>Study-guide text</h3><div>' + rich(s.notes) + '</div></aside>' : '') + '<div class="slide-foot"><span>' + BRAND + '</span><span>' + (k + 1) + ' / ' + total + '</span></div></section>';
  }
  function render() {
    var p = (DB.progress[u.id] = DB.progress[u.id] || {});
    var rec = p[id] || { last: 0, max: 0, done: false };
    rec.last = Math.min(i, total - 1); rec.max = Math.max(rec.max, rec.last); if (i >= total - 1) rec.done = true; p[id] = rec; DB.last = DB.last || {}; DB.last[u.id] = '#/slides/' + id + '/' + i; save();
    document.getElementById('app').innerHTML = '<div class="deck-bar"><a href="#/m/' + id + '" class="btn small">← Back to chapter</a><div class="deck-title">Ch ' + m.ch + ' · ' + esc(modTitle(m)) + '</div><div class="deck-tools"><button class="btn small" id="nb" aria-pressed="' + notesOn + '">Notes</button><button class="btn small" id="fs">Full screen</button></div></div>' +
      '<div class="deck">' + slideHtml(i) + '</div><div class="deck-nav"><button class="btn" id="pv"' + (i === 0 ? ' disabled' : '') + '>‹ Prev</button><div class="bar deck-progress"><i style="width:' + Math.round(Math.min(i + 1, total) / total * 100) + '%"></i></div><span class="muted">' + (i < total ? (i + 1) + ' / ' + total : 'Done') + '</span><button class="btn primary" id="nx"' + (i >= total ? ' disabled' : '') + '>Next ›</button></div>';
    $('#pv').onclick = function () { move(-1); }; $('#nx').onclick = function () { move(1); };
    $('#nb').onclick = toggleNotes;
    $('#fs').onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); };
    history.replaceState(null, '', '#/slides/' + id + '/' + i);
  }
  function move(d) { var n = Math.min(Math.max(i + d, 0), total); if (n !== i) { i = n; render(); } }
  function toggleNotes() { notesOn = !notesOn; localStorage.setItem('ashp.notes', notesOn ? '1' : '0'); render(); }
  keyHandler = function (e) {
    if (e.target.matches && e.target.matches('input,textarea,select')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'n' || e.key === 'N') toggleNotes();
    else if (e.key === 'Home') { i = 0; render(); } else if (e.key === 'End') { i = total; render(); }
  };
  render();
}
var keyHandler = null;
document.addEventListener('keydown', function (e) { if (keyHandler) keyHandler(e); });
var touchX = null;
document.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
document.addEventListener('touchend', function (e) { if (touchX == null || !keyHandler) return; var dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 60) keyHandler({ key: dx < 0 ? 'ArrowRight' : 'ArrowLeft', preventDefault: function () {}, target: {} }); touchX = null; });

function pickQuestions(m) {
  var graded = gradedQ(m), short = activeQ(m).filter(function (q) { return q.t === 'short'; });
  var groups = [];
  graded.forEach(function (q) { var g = groups[groups.length - 1]; if (g && q.c && g[0].c === q.c) g.push(q); else groups.push([q]); });
  if (DB.settings.shuffle) groups = shuffle(groups);
  var lim = +DB.settings.perQuiz || 0, out = [];
  groups.forEach(function (g) { g.forEach(function (q) { if (!lim || out.length < lim) out.push(q); }); });
  return out.concat(short);
}

function pageQuiz(id) {
  var m = modById(id); if (!m || !modActive(m)) return notFound();
  var u = me(), maxA = +DB.settings.maxAttempts || 0;
  var used = DB.attempts.filter(function (a) { return a.uid === u.id && a.mid === id; }).length;
  if (maxA && used >= maxA) { flash('error', 'You have used all ' + maxA + ' attempts. Ask an administrator to reset your attempts.'); return go('#/m/' + id); }
  var key = u.id + '|' + id, ids = DB.open[key];
  var qs = ids ? ids.map(function (q) { return qById(m, q); }).filter(Boolean) : null;
  if (!qs || !qs.length) { qs = pickQuestions(m); DB.open[key] = qs.map(function (q) { return q.id; }); save(); }
  var scored = qs.filter(function (q) { return GRADED[q.t]; }), short = qs.filter(function (q) { return q.t === 'short'; });
  var html = '<p class="crumbs"><a href="#/dashboard">My learning</a> › <a href="#/m/' + id + '">' + esc(modTitle(m)) + '</a> › Quiz</p><h1>' + esc(modTitle(m)) + ' — quiz</h1><p class="muted">' + scored.length + ' scored questions · pass mark ' + passMark(m) + '%. Calculations are accepted within ±2% of the answer key; enter the number in the unit shown.</p><form id="qf" class="quiz">';
  var last = null, n = 0;
  scored.forEach(function (q) {
    n++;
    if (q.c && q.c !== last) html += '<div class="case"><div class="case-label">Case / directions</div>' + rich(q.c) + '</div>';
    last = q.c;
    html += '<fieldset class="question" data-q="' + q.id + '"><legend><span class="qn">' + n + '.</span> ' + rich(q.s) + '</legend>';
    if (q.t === 'numeric') html += '<label class="num-answer">Answer <input type="text" inputmode="decimal" name="' + q.id + '" autocomplete="off"> <span class="unit">' + esc(q.u || '') + '</span></label>';
    else q.o.forEach(function (o) { html += '<label class="opt"><input type="radio" name="' + q.id + '" value="' + esc(o[0]) + '">' + (q.t === 'mcq' ? '<b>' + esc(o[0]) + '.</b> ' : '') + rich(o[1]) + '</label>'; });
    html += '</fieldset>';
  });
  if (short.length) {
    html += '<h2>Self-review questions (not scored)</h2><p class="muted">The model answer from the source is shown after you submit.</p>'; last = null;
    short.forEach(function (q, k) {
      if (q.c && q.c !== last) html += '<div class="case"><div class="case-label">Case / directions</div>' + rich(q.c) + '</div>'; last = q.c;
      html += '<fieldset class="question short"><legend><span class="qn">S' + (k + 1) + '.</span> ' + rich(q.s) + '</legend>' + (q.o ? '<ul class="plain">' + q.o.map(function (o) { return '<li><b>' + esc(o[0]) + '.</b> ' + rich(o[1]) + '</li>'; }).join('') + '</ul>' : '') + '<textarea name="' + q.id + '" rows="2"></textarea></fieldset>';
    });
  }
  html += '<div class="submit-bar"><span id="cnt" class="muted"></span><button class="btn accent">Submit answers</button></div></form>';
  layout(html);
  var form = $('#qf');
  function count() { var k = 0; $$('fieldset.question:not(.short)', form).forEach(function (fs) { var ok = $('input:checked', fs) || ($('input[type=text]', fs) && $('input[type=text]', fs).value.trim()); fs.classList.toggle('done', !!ok); if (ok) k++; }); $('#cnt').textContent = k + ' of ' + scored.length + ' answered'; return k; }
  var dk = u.id + '|' + id; DB.drafts = DB.drafts || {}; var dr = DB.drafts[dk] || {};
  Object.keys(dr).forEach(function (qid) { $$('[name="' + qid + '"]', form).forEach(function (el) { if (el.type === 'radio') el.checked = el.value === dr[qid]; else el.value = dr[qid]; }); });
  var saveDraft = function () { var o = {}; $$('input,textarea', form).forEach(function (el) { if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else if (el.value) o[el.name] = el.value; }); DB.drafts[dk] = o; save(); };
  form.oninput = form.onchange = function () { count(); saveDraft(); }; count();
  if (Object.keys(dr).length) $('#cnt').insertAdjacentHTML('beforebegin', '<span class="pill in_progress">Resumed your saved answers</span> ');
  form.onsubmit = function (e) {
    e.preventDefault();
    var k = count();
    if (k < scored.length && !confirm((scored.length - k) + ' question(s) are unanswered and will be marked wrong. Submit anyway?')) return;
    var answers = {}, correct = 0, total = 0;
    qs.forEach(function (q) {
      var el = form.elements[q.id], v = null;
      if (el) { if (el.length !== undefined && el.tagName !== 'TEXTAREA' && el.tagName !== 'INPUT') { $$('input', form).forEach(function (r) { if (r.name === q.id && r.checked) v = r.value; }); } else v = el.value; }
      if (q.t !== 'numeric' && GRADED[q.t]) { var c = $('input[name="' + q.id + '"]:checked', form); v = c ? c.value : null; }
      var g = grade(q, v); if (g !== null) { total++; if (g) correct++; }
      answers[q.id] = { r: v, ok: g };
    });
    var score = total ? Math.round(correct / total * 1000) / 10 : 0, pm = passMark(m);
    var a = { id: nid(), uid: u.id, mid: id, qids: qs.map(function (q) { return q.id; }), answers: answers, correct: correct, total: total, score: score, pm: pm, pass: total > 0 && score >= pm, at: now() };
    DB.attempts.push(a); delete DB.open[key]; delete DB.drafts[key]; save();
    go('#/result/' + a.id);
  };
}

function pageResult(aid) {
  var a = DB.attempts.filter(function (x) { return x.id === +aid; })[0], u = me();
  if (!a || (a.uid !== u.id && u.role !== 'admin')) return notFound();
  var m = modById(a.mid), owner = userById(a.uid), show = DB.settings.showAnswers || u.role === 'admin';
  var html = '<p class="crumbs">' + (u.role === 'admin' && a.uid !== u.id ? '<a href="#/admin/user/' + a.uid + '">' + esc(owner.name) + '</a>' : '<a href="#/dashboard">My learning</a>') + ' › <a href="#/m/' + m.id + '">' + esc(modTitle(m)) + '</a> › Result</p>' +
    '<div class="result-head ' + (a.pass ? 'pass' : 'fail') + '"><div class="score-ring" style="--p:' + a.score + '"><span>' + pct(a.score) + '</span></div><div><h1>' + (a.pass ? 'Passed' : 'Not passed yet') + '</h1><p>' + a.correct + ' of ' + a.total + ' scored questions correct · pass mark ' + a.pm + '% · ' + fmtDate(a.at) + (a.uid !== u.id ? ' · ' + esc(owner.name) : '') + '</p>' +
    '<p><a class="btn" href="#/m/' + m.id + '">Back to chapter</a> ' + (!a.pass && a.uid === u.id ? (m.slides.length ? '<a class="btn primary" href="#/slides/' + m.id + '/0">Review slides</a> ' : '') + '<a class="btn accent" href="#/quiz/' + m.id + '">Try again</a>' : '') + '</p></div></div>';
  if (show) {
    html += '<h2>Answer review</h2>'; var last = null, n = 0, s = 0;
    a.qids.forEach(function (qid) {
      var q = qById(m, qid); if (!q) return; var d = a.answers[qid] || {};
      if (q.t === 'short') s++; else n++;
      if (q.c && q.c !== last) html += '<details class="case"><summary>Case / directions</summary>' + rich(q.c) + '</details>'; last = q.c;
      html += '<div class="review ' + (d.ok === null || d.ok === undefined ? 'self' : d.ok ? 'right' : 'wrong') + '"><div class="review-q"><span class="qn">' + (q.t === 'short' ? 'S' + s : n) + '.</span> ' + rich(q.s) + '</div>';
      if (q.t === 'mcq' || q.t === 'tf') html += '<ul class="plain opts-review">' + q.o.map(function (o) { var ch = d.r === o[0], rt = o[0] === q.a; return '<li class="' + (rt ? 'is-right' : '') + (ch && !rt ? ' is-wrong' : '') + '">' + (q.t === 'mcq' ? '<b>' + esc(o[0]) + '.</b> ' : '') + rich(o[1]) + (ch ? '  ← your answer' : '') + '</li>'; }).join('') + '</ul>';
      else if (q.t === 'numeric') html += '<p>Your answer: <b>' + esc(d.r || '—') + '</b> ' + esc(q.u || '') + ' · Answer key: <b>' + esc(q.a) + '</b></p>';
      else html += (d.r ? '<p>Your answer: ' + esc(d.r) + '</p>' : '') + '<div class="model"><b>Model answer:</b> ' + rich(q.a) + '</div>';
      if (q.e) html += '<div class="model"><b>Explanation:</b> ' + rich(q.e) + '</div>';
      html += '</div>';
    });
  } else html += '<p class="muted">Answer review is turned off by the administrator.</p>';
  layout(html);
}

function pageHistory() {
  var u = me(), s = summary(u.id), at = DB.attempts.filter(function (a) { return a.uid === u.id; }).slice().reverse();
  var certs = DB.certs.filter(function (c) { return c.uid === u.id; }).slice().reverse();
  var html = '<div class="module-head"><h1>My results</h1><div class="actions"><a class="btn primary" href="#/report">Progress report / PDF</a></div></div>' + statsHtml([[pct(s.overall), 'Overall score'], [s.passed + '/' + s.quizCount, 'Chapters passed'], [at.length, 'Total attempts']]);
  html += '<section class="card"><h2>Chapter scores</h2><table class="table"><thead><tr><th>Ch</th><th>Chapter</th><th>Best</th><th>Attempts</th><th>Status</th><th>Checklist</th></tr></thead><tbody>' +
    s.mods.filter(function (x) { return x.graded; }).map(function (x) { return '<tr><td>' + x.m.ch + '</td><td><a href="#/m/' + x.m.id + '">' + esc(modTitle(x.m)) + '</a></td><td>' + pct(x.best) + '</td><td>' + x.attempts + '</td><td><span class="pill ' + x.status + '">' + STATUS[x.status] + '</span></td><td>' + (x.cert ? (x.cert.result === 'competent' ? 'Certified' : 'Not yet') : '—') + '</td></tr>'; }).join('') + '</tbody></table></section>';
  html += '<section class="card"><h2>All attempts</h2>' + attemptsTable(at, true) + '</section>';
  if (certs.length) html += '<section class="card"><h2>Checklist certifications</h2><table class="table"><thead><tr><th>Date</th><th>Chapter</th><th>Result</th><th>Certified by</th><th>Comments</th></tr></thead><tbody>' + certs.map(function (c) { var by = userById(c.by); return '<tr><td>' + fmtDate(c.at) + '</td><td>' + esc(modTitle(modById(c.mid))) + '</td><td><span class="pill ' + (c.result === 'competent' ? 'passed' : 'failed') + '">' + (c.result === 'competent' ? 'Competent' : 'Not yet') + '</span></td><td>' + esc(by ? by.name : '—') + '</td><td>' + esc(c.comments || '') + '</td></tr>'; }).join('') + '</tbody></table></section>';
  layout(html);
}

function pageAbout() {
  layout('<section class="card"><h1>About ' + esc(DB.settings.appName) + '</h1><p>This application supports orientation, ongoing education and competence assessment of pharmacy staff at ' + esc(DB.settings.facility) + '. Each chapter follows the ASHP reference <em>Competence Assessment Tools for Health-System Pharmacies</em> and contains:</p><ul>' +
    '<li><strong>Reading material as slides</strong>, built from the chapter learning objectives and study guide, with the full study-guide text in the slide notes.</li>' +
    '<li><strong>A scored quiz for every chapter</strong>, built from the chapter’s written test and answer key, with supplementary multiple-choice questions where the book’s test had few scorable items (each answer comes from that chapter’s own text and the source is cited). Calculations are accepted within ±2%. Short-answer items are shown with the model answer for self-review and are not scored. Facility-specific questions are left out.</li>' +
    '<li><strong>A competence checklist</strong> that a supervisor or administrator certifies after direct observation.</li></ul>' +
    '<h2>Scoring</h2><ul><li>Chapter score = correct scored answers ÷ scored questions × 100.</li><li>Pass when the score reaches the pass mark (currently <strong>' + DB.settings.passMark + '%</strong>).</li><li>Your result for a chapter is your best attempt; every attempt is kept.</li><li>Overall score = average of your best scores across attempted chapters. Completion = chapters passed ÷ chapters with a quiz.</li></ul>' +
    '<p class="muted">Items marked <mark class="local">local policy</mark> are facility-specific in the source; follow your department’s current policies and procedures.</p>' +
    '<h2>Credits</h2><p><strong>Shaikh Hussam Lateef</strong><br>BS-Pharm, PharmD, MSc Pharmacotherapy &amp; Medicines Management<br>Chief Pharmacist, Department of Pharmacy Services, Tabba Heart Institute, Karachi</p><p><strong>' + BRAND + '</strong></p></section>');
}

/* ---------- progress report (subscriber + admin) ---------- */
function reportFor(u) {
  var s = summary(u.id), at = DB.attempts.filter(function (a) { return a.uid === u.id; });
  var certs = DB.certs.filter(function (c) { return c.uid === u.id; });
  return { u: u, s: s, at: at, certs: certs };
}
function pageReport(uid) {
  var viewer = me(), u = uid ? userById(uid) : viewer;
  if (!u || (u.id !== viewer.id && viewer.role !== 'admin')) return notFound();
  var r = reportFor(u), s = r.s;
  var back = viewer.role === 'admin' && u.id !== viewer.id ? '<p class="crumbs"><a href="#/admin/users">Users</a> › <a href="#/admin/user/' + u.id + '">' + esc(u.name) + '</a> › Progress report</p>' : '';
  var html = back + '<div class="module-head"><div><span class="chap">Progress report</span><h1>' + esc(u.name) + '</h1><p class="muted">' + esc([u.desig, u.dept, u.empId ? 'Employee ID ' + u.empId : '', u.email].filter(Boolean).join(' · ')) + '</p></div><div class="actions"><button class="btn primary" id="pdfBtn">Download PDF</button></div></div>' +
    statsHtml([[pct(s.overall), 'Overall score'], [s.passed + '/' + s.quizCount, 'Chapters passed'], [s.completion + '%', 'Completion', s.completion], [s.readCount, 'Presentations finished'], [r.at.length, 'Quiz attempts'], [r.certs.filter(function (c) { return c.result === 'competent'; }).length, 'Checklists certified']]) +
    '<section class="card"><h2>Chapter progress</h2><table class="table compact"><thead><tr><th>Ch</th><th>Chapter</th><th>Slides read</th><th>Best score</th><th>Pass mark</th><th>Attempts</th><th>Last attempt</th><th>Status</th><th>Checklist</th></tr></thead><tbody>' +
    s.mods.map(function (x) { return '<tr><td>' + x.m.ch + '</td><td>' + esc(modTitle(x.m)) + '</td><td>' + (x.m.slides.length ? x.readPct + '%' : '—') + '</td><td>' + pct(x.best) + '</td><td>' + passMark(x.m) + '%</td><td>' + x.attempts + '</td><td>' + (x.last ? fmtDate(x.last) : '—') + '</td><td><span class="pill ' + x.status + '">' + STATUS[x.status] + '</span></td><td>' + (x.cert ? (x.cert.result === 'competent' ? 'Certified' : 'Not yet') : '—') + '</td></tr>'; }).join('') + '</tbody></table></section>' +
    '<p class="muted small">The PDF includes this table, every quiz attempt, checklist certifications and signature lines for the subscriber and supervisor.</p>';
  layout(html);
  $('#pdfBtn').onclick = function () { try { reportPdf(r); } catch (e) { console.error(e); alert('Could not create the PDF: ' + e.message); } };
}
function pdfText(t) {
  return String(t == null ? '' : t).replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[−–]/g, '-').replace(/—/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/·/g, '|').replace(/…/g, '...').replace(/×/g, 'x').replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, '');
}
function reportPdf(r) {
  var J = window.jspdf.jsPDF, doc = new J({ unit: 'pt', format: 'a4' }), u = r.u, s = r.s, W = doc.internal.pageSize.getWidth(), M = 40;
  var navy = [17, 60, 99], teal = [13, 128, 117];
  var d = function (x) { return x ? new Date(x).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'; };
  var p = function (v) { return v == null ? '-' : (Math.round(v * 10) / 10) + '%'; };
  doc.setFillColor.apply(doc, navy); doc.rect(0, 0, W, 70, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text(pdfText(DB.settings.appName), M, 32);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(pdfText(DB.settings.facility + ' | Pharmacy staff competency programme'), M, 50);
  doc.setFontSize(9); doc.text('Generated ' + d(now()), W - M, 50, { align: 'right' });
  doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text('Competency Progress Report', M, 100);
  doc.autoTable({ startY: 110, theme: 'plain', margin: { left: M, right: M }, styles: { fontSize: 10, cellPadding: 2 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 95 }, 2: { fontStyle: 'bold', cellWidth: 85 } },
    body: [['Name', pdfText(u.name), 'Employee ID', pdfText(u.empId || '-')], ['Designation', pdfText(u.desig || '-'), 'Department', pdfText(u.dept || '-')], ['Email', pdfText(u.email), 'Last sign-in', d(u.lastLogin)]] });
  var y = doc.lastAutoTable.finalY + 12, boxes = [[p(s.overall), 'Overall score'], [s.passed + ' / ' + s.quizCount, 'Chapters passed'], [s.completion + '%', 'Completion'], [String(s.readCount), 'Presentations done'], [String(r.at.length), 'Quiz attempts']];
  var bw = (W - 2 * M - 4 * 8) / 5;
  boxes.forEach(function (b, i) { var x = M + i * (bw + 8); doc.setFillColor(238, 245, 250); doc.roundedRect(x, y, bw, 48, 4, 4, 'F'); doc.setTextColor.apply(doc, navy); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(b[0], x + bw / 2, y + 22, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90); doc.text(b[1], x + bw / 2, y + 38, { align: 'center' }); });
  y += 60; doc.setFillColor(225, 230, 235); doc.rect(M, y, W - 2 * M, 6, 'F'); doc.setFillColor.apply(doc, teal); doc.rect(M, y, (W - 2 * M) * s.completion / 100, 6, 'F');
  var statusTxt = { passed: 'Passed', failed: 'Not passed', in_progress: 'In progress', not_started: 'Not started' };
  var head = function (t, yy) { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(20); doc.text(t, M, yy); };
  head('Chapter progress', y + 26);
  doc.autoTable({ startY: y + 32, margin: { left: M, right: M, bottom: 50 }, headStyles: { fillColor: navy, fontSize: 8 }, styles: { fontSize: 8, cellPadding: 3 }, alternateRowStyles: { fillColor: [246, 248, 250] },
    head: [['Ch', 'Chapter', 'Read', 'Best', 'Pass', 'Tries', 'Last attempt', 'Status', 'Checklist']],
    body: s.mods.map(function (x) { return [x.m.ch, pdfText(modTitle(x.m)), x.m.slides.length ? x.readPct + '%' : '-', p(x.best), passMark(x.m) + '%', x.attempts, d(x.last), statusTxt[x.status], x.cert ? (x.cert.result === 'competent' ? 'Certified' : 'Not yet') : '-']; }),
    columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 170 } },
    didParseCell: function (c) { if (c.section === 'body' && c.column.index === 7) { if (c.cell.raw === 'Passed') c.cell.styles.textColor = [16, 120, 60]; else if (c.cell.raw === 'Not passed') c.cell.styles.textColor = [180, 40, 40]; } } });
  y = doc.lastAutoTable.finalY + 24;
  if (y > 760) { doc.addPage(); y = 50; }
  head('Quiz attempts', y);
  if (r.at.length) doc.autoTable({ startY: y + 6, margin: { left: M, right: M, bottom: 50 }, headStyles: { fillColor: teal, fontSize: 8 }, styles: { fontSize: 8, cellPadding: 3 },
    head: [['Date', 'Ch', 'Chapter', 'Correct', 'Score', 'Result']],
    body: r.at.slice().reverse().map(function (a) { var m = modById(a.mid); return [d(a.at), m.ch, pdfText(modTitle(m)), a.correct + '/' + a.total, p(a.score), a.pass ? 'Pass' : 'Fail']; }) });
  else { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(110); doc.text('No quiz attempts yet.', M, y + 16); doc.lastAutoTable.finalY = y + 16; }
  y = (r.at.length ? doc.lastAutoTable.finalY : y + 16) + 24;
  if (y > 760) { doc.addPage(); y = 50; }
  head('Competence checklist certifications', y);
  if (r.certs.length) doc.autoTable({ startY: y + 6, margin: { left: M, right: M, bottom: 50 }, headStyles: { fillColor: teal, fontSize: 8 }, styles: { fontSize: 8, cellPadding: 3 },
    head: [['Date', 'Chapter', 'Result', 'Items met', 'Certified by', 'Comments']],
    body: r.certs.slice().reverse().map(function (c) { var by = userById(c.by), m = modById(c.mid); return [d(c.at), pdfText('Ch ' + m.ch + ' ' + modTitle(m)), c.result === 'competent' ? 'Competent' : 'Not yet', c.items.filter(function (i) { return i.met === 'yes'; }).length + '/' + c.items.length, pdfText(by ? by.name : '-'), pdfText(c.comments || '')]; }) });
  else { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(110); doc.text('No checklist certifications yet.', M, y + 16); }
  y = (r.certs.length ? doc.lastAutoTable.finalY : y + 16) + 30;
  if (y > 730) { doc.addPage(); y = 70; }
  doc.setFontSize(9); doc.setTextColor(60); doc.setFont('helvetica', 'normal');
  doc.text('Scoring: chapter score = correct scored answers / scored questions. Result per chapter is the best attempt.', M, y);
  doc.text('Overall score = mean of best scores of attempted chapters. Completion = chapters passed / chapters with a quiz.', M, y + 12);
  y += 50; doc.setDrawColor(120);
  [['Subscriber signature', M], ['Supervisor / preceptor signature', W / 2 + 10]].forEach(function (sg) { doc.line(sg[1], y, sg[1] + 200, y); doc.text(sg[0] + '          Date: __________', sg[1], y + 12); });
  var n = doc.getNumberOfPages();
  for (var i = 1; i <= n; i++) {
    doc.setPage(i); var H = doc.internal.pageSize.getHeight();
    doc.setDrawColor(200); doc.line(M, H - 40, W - M, H - 40);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor.apply(doc, navy); doc.text(BRAND, M, H - 28);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(110); doc.setFontSize(6.5); doc.text(pdfText(CREDIT), M, H - 18, { maxWidth: W - 2 * M - 50 });
    doc.setFontSize(8); doc.text('Page ' + i + ' of ' + n, W - M, H - 28, { align: 'right' });
  }
  doc.save('Progress-Report-' + u.name.replace(/[^A-Za-z0-9]+/g, '-') + '-' + new Date().toISOString().slice(0, 10) + '.pdf');
}

/* ---------- access keys ---------- */
var KEY_SECRET = 'AIONESOL|ASHP-Academy|key-signing|2026';
function b64u(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
function sign(s) { return sha256(KEY_SECRET + '|' + s).slice(0, 16); }
function makeKey(u, days) {
  u.keyNonce = newSalt().slice(0, 10);
  var exp = days ? new Date(Date.now() + days * 864e5).toISOString().slice(0, 10) : '';
  var body = b64u(JSON.stringify({ n: u.name, e: u.email, r: u.role, d: u.desig || '', p: u.dept || '', m: u.empId || '', k: u.keyNonce, x: exp }));
  u.key = 'AK1.' + body + '.' + sign(body); u.keyIssued = now(); u.keyExp = exp;
  return u.key;
}
function parseKey(key) {
  var parts = String(key || '').replace(/\s+/g, '').split('.');
  if (parts.length !== 3 || parts[0] !== 'AK1' || sign(parts[1]) !== parts[2]) return { err: 'That access key is not valid. Copy it again exactly as the administrator gave it.' };
  var d; try { d = JSON.parse(unb64u(parts[1])); } catch (e) { return { err: 'That access key is not valid.' }; }
  if (d.x && new Date(d.x + 'T23:59:59') < new Date()) return { err: 'This access key expired on ' + d.x + '. Ask the administrator for a new one.' };
  if ((DB.revoked || []).indexOf(d.k) >= 0) return { err: 'This access key has been revoked. Ask the administrator for a new one.' };
  return { d: d };
}
function keyLogin(key) {
  var r = parseKey(key); if (r.err) return r;
  var d = r.d, email = d.e.toLowerCase();
  if (d.r === 'admin') return { err: 'Access keys are only for subscribers. Admins use Admin sign-in.' };
  var u = DB.users.filter(function (x) { return x.email.toLowerCase() === email; })[0];
  if (u) {
    if (!u.active) return { err: 'This account is inactive.' };
    if (u.role === 'admin') return { err: 'This email belongs to an admin account. Use Admin sign-in.' };
    if (u.keyNonce && u.keyNonce !== d.k && u.key) return { err: 'This access key has been replaced by a newer key. Use the latest key from the administrator.' };
  } else {
    u = { id: nid(), name: d.n, email: email, role: 'staff', desig: d.d, dept: d.p, empId: d.m, salt: newSalt(), pw: null, active: true, mustChange: false, created: now(), lastLogin: null };
    DB.users.push(u);
  }
  u.keyNonce = d.k; u.keyExp = d.x; u.lastLogin = now(); u.viaKey = true; save();
  return { u: u };
}
function keyCard(u) {
  return '<div class="keybox"><code id="keytext">' + esc(u.key) + '</code><div class="row-actions"><button class="btn small" id="copyKey" type="button">Copy key</button><span class="muted small">Issued ' + fmtDate(u.keyIssued) + (u.keyExp ? ' · valid until ' + esc(u.keyExp) : ' · no expiry') + '</span></div></div>';
}
function wireCopy() { var b = $('#copyKey'); if (b) b.onclick = function () { var t = $('#keytext').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Copied'; }, function () { var r = document.createRange(); r.selectNodeContents($('#keytext')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected: press Ctrl+C'; }); }; }

/* ---------- progress files ---------- */
function progressPayload(u) {
  var strip = function (a) { var c = JSON.parse(JSON.stringify(a)); delete c.uid; return c; };
  var mine = function (k) { return k.split('|')[0] === String(u.id); };
  var open = {}, drafts = {};
  Object.keys(DB.open).forEach(function (k) { if (mine(k)) open[k.split('|')[1]] = DB.open[k]; });
  Object.keys(DB.drafts || {}).forEach(function (k) { if (mine(k)) drafts[k.split('|')[1]] = DB.drafts[k]; });
  var body = {
    type: 'ashp-progress', v: 1, app: DB.settings.appName, savedAt: now(),
    user: { name: u.name, email: u.email, role: u.role, desig: u.desig, dept: u.dept, empId: u.empId, salt: u.salt, pw: u.pw, keyNonce: u.keyNonce || '', key: u.key || '', keyExp: u.keyExp || '' },
    attempts: DB.attempts.filter(function (a) { return a.uid === u.id; }).map(strip),
    certs: DB.certs.filter(function (c) { return c.uid === u.id; }).map(function (c) { var x = strip(c); var by = userById(c.by); x.byName = by ? by.name : ''; delete x.by; return x; }),
    progress: DB.progress[u.id] || {}, open: open, drafts: drafts, last: (DB.last || {})[u.id] || ''
  };
  var s = JSON.stringify(body);
  return JSON.stringify({ data: body, sig: sha256(KEY_SECRET + '|file|' + s) });
}
function saveProgressFile(u) {
  download('ASHP-Progress-' + u.name.replace(/[^A-Za-z0-9]+/g, '-') + '-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json', progressPayload(u), 'application/json');
  u.lastSaved = now(); save();
}
function readProgressFile(text) {
  var f; try { f = JSON.parse(text); } catch (e) { return { err: 'This is not a progress file.' }; }
  if (!f || !f.data || f.data.type !== 'ashp-progress') return { err: 'This is not a progress file from this application.' };
  if (sha256(KEY_SECRET + '|file|' + JSON.stringify(f.data)) !== f.sig) return { err: 'This progress file has been changed outside the application and cannot be loaded.' };
  return { d: f.data };
}
/* merge a progress file into this browser; returns the local user */
function mergeProgress(d, opts) {
  opts = opts || {};
  var fu = d.user, email = fu.email.toLowerCase();
  var u = DB.users.filter(function (x) { return x.email.toLowerCase() === email; })[0], created = false;
  if (!u) {
    if (opts.noCreate) return { err: 'No account with email ' + fu.email + ' exists here.' };
    u = { id: nid(), name: fu.name, email: email, role: fu.role === 'admin' && opts.allowAdmin ? 'admin' : 'staff', desig: fu.desig, dept: fu.dept, empId: fu.empId, salt: fu.salt, pw: fu.pw, keyNonce: fu.keyNonce, key: fu.key, keyExp: fu.keyExp, active: true, mustChange: false, created: now(), lastLogin: null };
    DB.users.push(u); created = true;
  } else if (!opts.keepPassword && fu.pw && !u.pw) { u.salt = fu.salt; u.pw = fu.pw; }
  var seen = {}; DB.attempts.forEach(function (a) { if (a.uid === u.id) seen[a.mid + '|' + a.at] = 1; });
  var added = 0;
  (d.attempts || []).forEach(function (a) { if (seen[a.mid + '|' + a.at] || !modById(a.mid)) return; var c = JSON.parse(JSON.stringify(a)); c.uid = u.id; c.id = nid(); DB.attempts.push(c); added++; });
  DB.attempts.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
  var cseen = {}; DB.certs.forEach(function (c) { if (c.uid === u.id) cseen[c.mid + '|' + c.at] = 1; });
  (d.certs || []).forEach(function (c) { if (cseen[c.mid + '|' + c.at] || !modById(c.mid)) return; var x = JSON.parse(JSON.stringify(c)); x.uid = u.id; x.id = nid(); var by = DB.users.filter(function (z) { return z.name === c.byName && z.role === 'admin'; })[0]; x.by = by ? by.id : null; DB.certs.push(x); });
  DB.certs.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
  var p = (DB.progress[u.id] = DB.progress[u.id] || {});
  Object.keys(d.progress || {}).forEach(function (mid) { var a = p[mid], b = d.progress[mid]; if (!a) p[mid] = b; else { a.max = Math.max(a.max, b.max); a.done = a.done || b.done; if (opts.resume) a.last = b.last; } });
  if (opts.resume) {
    Object.keys(d.open || {}).forEach(function (mid) { DB.open[u.id + '|' + mid] = d.open[mid]; });
    DB.drafts = DB.drafts || {}; Object.keys(d.drafts || {}).forEach(function (mid) { DB.drafts[u.id + '|' + mid] = d.drafts[mid]; });
    DB.last = DB.last || {}; if (d.last) DB.last[u.id] = d.last;
  }
  u.lastSync = now(); save();
  return { u: u, added: added, created: created };
}
function filePicker(multiple, cb) {
  var i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.multiple = !!multiple;
  i.onchange = function () { var files = Array.prototype.slice.call(i.files), out = []; if (!files.length) return; files.forEach(function (f) { var r = new FileReader(); r.onload = function () { out.push({ name: f.name, text: r.result }); if (out.length === files.length) cb(out); }; r.readAsText(f); }); };
  document.body.appendChild(i); i.click(); setTimeout(function () { i.remove(); }, 60000);
}

function pageSave() {
  var u = me();
  var html = '<h1>Save &amp; resume</h1><div class="two-col"><section class="card"><h2>Save my progress</h2><p>Download a progress file with all your quiz attempts, slide positions, unfinished quiz answers and checklist sign-offs. Keep it safe (for example on your phone, a USB drive or email it to yourself).</p><p><button class="btn primary" id="saveP">Save progress file</button></p><p class="muted small">Last saved: ' + fmtDate(u.lastSaved) + '</p>' +
    '<h2>Progress report</h2><p>Download your progress report as a PDF at any time.</p><p class="row-actions"><button class="btn" id="pdfNow">Download progress report (PDF)</button><a class="btn" href="#/report">View report</a></p></section>' +
    '<section class="card"><h2>Load a saved progress file</h2><p>Bring back your earlier work, including on a different computer or browser. Results already here are kept, and you continue from the point where the file was saved.</p><p><button class="btn accent" id="loadP">Load progress file</button></p>' +
    '<p class="muted small">Your administrator can also load your progress file to update the department report.</p></section></div>';
  layout(html);
  $('#pdfNow').onclick = function () { reportPdf(reportFor(u)); };
  $('#saveP').onclick = function () { saveProgressFile(u); flash('success', 'Progress file saved to your downloads.'); pageSave(); };
  $('#loadP').onclick = function () {
    filePicker(false, function (files) {
      var r = readSignedFile(files[0].text); if (r.err) { flash('error', r.err); return pageSave(); }
      if (r.d.user.email.toLowerCase() !== u.email.toLowerCase()) { flash('error', 'That progress file belongs to ' + r.d.user.name + ', not to you.'); return pageSave(); }
      var m = mergeProgress(r.d, { resume: true, keepPassword: true });
      flash('success', 'Progress restored (' + m.added + ' attempt(s) added). Continuing from where you left off.');
      go(r.d.last || '#/dashboard');
    });
  };
}
function accessPayload(u) {
  var body = { type: 'ashp-access', v: 1, app: DB.settings.appName, issuedAt: now(), user: { name: u.name, email: u.email, role: 'staff', desig: u.desig, dept: u.dept, empId: u.empId, salt: u.salt, pw: u.pw, keyNonce: u.keyNonce || '', key: u.key || '', keyExp: u.keyExp || '' } };
  return JSON.stringify({ data: body, sig: sha256(KEY_SECRET + '|file|' + JSON.stringify(body)) });
}
function downloadAccessFile(u) { download('ASHP-Login-' + u.name.replace(/[^A-Za-z0-9]+/g, '-') + '.json', accessPayload(u), 'application/json'); }
function readSignedFile(text) {
  var f; try { f = JSON.parse(text); } catch (e) { return { err: 'This is not a login or progress file.' }; }
  if (!f || !f.data || (f.data.type !== 'ashp-progress' && f.data.type !== 'ashp-access')) return { err: 'This is not a login or progress file from this application.' };
  if (sha256(KEY_SECRET + '|file|' + JSON.stringify(f.data)) !== f.sig) return { err: 'This file has been changed outside the application and cannot be used.' };
  return { d: f.data };
}
function loginFromFile() {
  filePicker(false, function (files) {
    var r = readSignedFile(files[0].text); if (r.err) { flash('error', r.err); return pageLogin(); }
    var d = r.d, email = d.user.email.toLowerCase();
    if (d.user.role === 'admin') { flash('error', 'Admin accounts cannot sign in from a file.'); return pageLogin(); }
    if ((DB.revoked || []).indexOf(d.user.keyNonce) >= 0) { flash('error', 'This login has been revoked by the administrator.'); return pageLogin(); }
    var existing = DB.users.filter(function (x) { return x.email.toLowerCase() === email; })[0];
    if (existing && !existing.active) { flash('error', 'This account is inactive.'); return pageLogin(); }
    if (existing && existing.role === 'admin') { flash('error', 'This email belongs to an admin account.'); return pageLogin(); }
    var pw = prompt('Login file for ' + d.user.name + ' (' + d.user.email + ').\nEnter your password (or paste your access key):');
    if (pw == null) return;
    pw = pw.trim();
    var ok = (d.user.pw && hashPw(pw, d.user.salt) === d.user.pw) || (existing && existing.pw && hashPw(pw, existing.salt) === existing.pw);
    if (!ok && pw.indexOf('AK1.') === 0) { var k = parseKey(pw); ok = !k.err && k.d.e.toLowerCase() === email; }
    if (!ok) { flash('error', 'The password does not match this login file.'); return pageLogin(); }
    var newer = existing && d.user.pw && d.user.pw !== existing.pw && (d.issuedAt || d.savedAt) > (existing.pwSetAt || '');
    var m = mergeProgress(d, { resume: d.type === 'ashp-progress', keepPassword: !!existing && !newer });
    if (newer) { m.u.salt = d.user.salt; m.u.pw = d.user.pw; }
    if (d.user.key) { m.u.key = d.user.key; m.u.keyNonce = d.user.keyNonce; m.u.keyExp = d.user.keyExp; }
    m.u.lastLogin = now(); save(); sessionStorage.setItem('ashp.uid', m.u.id);
    flash('success', d.type === 'ashp-progress' ? 'Welcome back, ' + m.u.name.split(' ')[0] + '. Your progress has been restored and you are continuing from where you left off.' : 'Welcome, ' + m.u.name.split(' ')[0] + '. Next time in this browser you can sign in with your email and password.');
    go((d.type === 'ashp-progress' && d.last) || (DB.last || {})[m.u.id] || '#/dashboard');
  });
}

/* ---------- read-only chapter PDF library ---------- */
var PDFS = window.ASHP_PDFS || [];
function pageLibrary() {
  var secs = [], html = '<h1>Complete chapters</h1><p class="muted">The full chapter pages from the ASHP reference, for reading inside the application only. Downloading, printing and copying are turned off.</p>';
  PDFS.forEach(function (p, i) { var s = secs.filter(function (z) { return z.name === p.sec; })[0]; if (!s) { s = { name: p.sec, list: [] }; secs.push(s); } s.list.push([p, i]); });
  secs.forEach(function (s) {
    html += '<h2 class="section-title">' + esc(s.name) + '</h2><div class="grid">' + s.list.map(function (x) { var p = x[0]; return '<a class="module-card" href="#/read/' + x[1] + '"><div class="mc-top"><span class="chap">' + (p.ch > 0 && p.ch < 99 ? 'Chapter ' + p.ch : esc(p.sec)) + '</span><span class="pill not_started">PDF · ' + p.pages + ' page' + (p.pages > 1 ? 's' : '') + '</span></div><h3>' + esc(p.title) + '</h3><div class="mc-meta"><span>Book pages ' + esc(p.pp) + '</span><span>Read only</span></div></a>'; }).join('') + '</div>';
  });
  layout(html);
}
var pdfLibReady = false;
function pdfLib() {
  if (!pdfLibReady) {
    var src = document.getElementById('pdfworker').textContent;
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    pdfLibReady = true;
  }
  return window.pdfjsLib;
}
function pageRead(idx) {
  var p = PDFS[+idx]; if (!p) return notFound();
  var u = me(), scale = +(sessionStorage.getItem('ashp.zoom') || 1.3);
  layout('<div class="reader-bar"><a class="btn small" href="#/library">← All chapters</a><div class="deck-title">' + (p.ch > 0 && p.ch < 99 ? 'Chapter ' + p.ch + ' · ' : '') + esc(p.title) + '</div><div class="deck-tools"><button class="btn small" id="zo">−</button><span id="zl" class="muted small">' + Math.round(scale * 100) + '%</span><button class="btn small" id="zi">+</button></div></div><div id="reader" class="reader" oncontextmenu="return false"><p class="muted" id="rl">Loading…</p></div>', { bodyClass: 'reading' });
  var box = $('#reader'), wm = (u.name + ' · ' + u.email + ' · ' + new Date().toLocaleDateString('en-GB')).toUpperCase();
  var bin = atob(p.b), bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  var lib = pdfLib(), task = lib.getDocument({ data: bytes, isEvalSupported: false });
  var cur = location.hash;
  task.promise.then(function (doc) {
    if (location.hash !== cur) return;
    $('#rl').remove();
    var obs = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && !e.target.dataset.done) { e.target.dataset.done = 1; draw(e.target); } }); }, { rootMargin: '600px' });
    function build() {
      box.innerHTML = '';
      for (var n = 1; n <= doc.numPages; n++) { var d = document.createElement('div'); d.className = 'pdf-page'; d.dataset.n = n; d.style.width = (612 * scale) + 'px'; d.style.height = (792 * scale) + 'px'; box.appendChild(d); obs.observe(d); }
    }
    function draw(el) {
      doc.getPage(+el.dataset.n).then(function (pg) {
        var vp = pg.getViewport({ scale: scale }), dpr = Math.min(window.devicePixelRatio || 1, 2), c = document.createElement('canvas');
        c.width = vp.width * dpr; c.height = vp.height * dpr; c.style.width = vp.width + 'px'; c.style.height = vp.height + 'px';
        el.style.width = vp.width + 'px'; el.style.height = vp.height + 'px';
        var ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
        pg.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
          ctx.save(); ctx.globalAlpha = 0.09; ctx.fillStyle = '#113c63'; ctx.font = 'bold ' + Math.round(14 * scale) + 'px sans-serif'; ctx.translate(vp.width / 2, vp.height / 2); ctx.rotate(-Math.PI / 5); ctx.textAlign = 'center';
          for (var y = -vp.height; y < vp.height; y += 120 * scale) ctx.fillText(wm, 0, y);
          ctx.restore();
          ctx.globalAlpha = 0.6; ctx.fillStyle = '#113c63'; ctx.font = Math.round(8 * scale) + 'px sans-serif'; ctx.fillText(BRAND + ' · read-only copy for ' + u.name, 10, vp.height - 8);
          var lab = document.createElement('span'); lab.className = 'pg-no'; lab.textContent = el.dataset.n + ' / ' + doc.numPages;
          el.innerHTML = ''; el.appendChild(c); el.appendChild(lab);
        });
      });
    }
    build();
    var zoom = function (f) { scale = Math.min(3, Math.max(0.6, Math.round(scale * f * 10) / 10)); sessionStorage.setItem('ashp.zoom', scale); $('#zl').textContent = Math.round(scale * 100) + '%'; build(); };
    $('#zi').onclick = function () { zoom(1.15); }; $('#zo').onclick = function () { zoom(1 / 1.15); };
  }, function (e) { box.innerHTML = '<p class="flash error">This file could not be opened: ' + esc(e.message) + '</p>'; });
}
/* discourage saving/printing/copying while reading */
document.addEventListener('keydown', function (e) {
  if (document.body.className.indexOf('reading') < 0) return;
  var k = (e.key || '').toLowerCase();
  if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'c', 'a', 'u'].indexOf(k) >= 0) { e.preventDefault(); e.stopPropagation(); }
  if (k === 'printscreen') { e.preventDefault(); }
}, true);
document.addEventListener('contextmenu', function (e) { if (document.body.className.indexOf('reading') >= 0) e.preventDefault(); });
document.addEventListener('dragstart', function (e) { if (document.body.className.indexOf('reading') >= 0) e.preventDefault(); });

/* ---------- admin pages ---------- */
function staffList() { return DB.users.filter(function (u) { return u.role === 'staff' && u.active; }); }

function pageAdmin() {
  var staff = staffList(), at = DB.attempts;
  var avg = at.length ? at.reduce(function (s, a) { return s + a.score; }, 0) / at.length : null;
  var html = '<h1>Admin dashboard</h1>' + statsHtml([[staff.length, 'Active subscribers'], [MODULES.filter(modActive).length, 'Active chapters'], [MODULES.reduce(function (s, m) { return s + gradedQ(m).length; }, 0), 'Scored questions'], [at.length, 'Quiz attempts'], [pct(avg), 'Average score'], [at.length ? Math.round(at.filter(function (a) { return a.pass; }).length / at.length * 100) + '%' : '—', 'Attempt pass rate']]);
  html += '<div class="two-col"><section class="card"><h2>Chapter performance</h2><table class="table compact"><thead><tr><th>Ch</th><th>Chapter</th><th>Subscribers passed</th><th>Attempts</th><th>Avg</th></tr></thead><tbody>' +
    MODULES.filter(modActive).map(function (m) {
      var ma = at.filter(function (a) { return a.mid === m.id; }), passers = {};
      ma.forEach(function (a) { if (a.pass) passers[a.uid] = 1; });
      var pn = Object.keys(passers).length, mavg = ma.length ? ma.reduce(function (s, a) { return s + a.score; }, 0) / ma.length : null;
      return '<tr><td>' + m.ch + '</td><td><a href="#/admin/m/' + m.id + '">' + esc(modTitle(m)) + '</a></td><td>' + pn + '/' + staff.length + '<div class="bar small"><i style="width:' + (staff.length ? Math.round(pn / staff.length * 100) : 0) + '%"></i></div></td><td>' + ma.length + '</td><td>' + pct(mavg) + '</td></tr>';
    }).join('') + '</tbody></table></section>';
  var recent = at.slice(-10).reverse();
  html += '<section class="card"><h2>Recent attempts</h2>' + (recent.length ? '<table class="table compact"><thead><tr><th>When</th><th>Subscriber</th><th>Chapter</th><th>Score</th></tr></thead><tbody>' + recent.map(function (a) { var uu = userById(a.uid) || { name: '?' }; return '<tr><td>' + fmtDate(a.at) + '</td><td><a href="#/admin/user/' + a.uid + '">' + esc(uu.name) + '</a></td><td>' + esc(modTitle(modById(a.mid))) + '</td><td><a href="#/result/' + a.id + '"><span class="pill ' + (a.pass ? 'passed' : 'failed') + '">' + pct(a.score) + '</span></a></td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted">No attempts yet. Add subscribers under <a href="#/admin/users">Users</a>.</p>') +
    '<p><a class="btn" href="#/admin/reports">Open full report</a></p></section></div>';
  layout(html);
}

function userForm(u) {
  u = u || {};
  return '<label>Full name<input name="name" value="' + esc(u.name || '') + '" required></label><label>Email (used to sign in)<input type="email" name="email" value="' + esc(u.email || '') + '" required></label>' +
    '<div class="row"><label>Employee ID<input name="empId" value="' + esc(u.empId || '') + '"></label><label>Designation<select name="desig">' + DESIG.map(function (d) { return '<option' + (u.desig === d ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="row"><label>Department / area<input name="dept" value="' + esc(u.dept || '') + '"></label><label>Access<select name="role"><option value="staff"' + (u.role !== 'admin' ? ' selected' : '') + '>Subscriber (learner)</option><option value="admin"' + (u.role === 'admin' ? ' selected' : '') + '>Admin</option></select></label></div>';
}
function readUser(f) { return { name: f.name.value.trim(), email: f.email.value.trim().toLowerCase(), empId: f.empId.value.trim(), desig: f.desig.value, dept: f.dept.value.trim(), role: f.role.value === 'admin' ? 'admin' : 'staff' }; }

function pageUsers() {
  var q = (sessionStorage.getItem('ashp.userq') || '').toLowerCase();
  var list = DB.users.filter(function (u) { return !q || [u.name, u.email, u.empId, u.desig, u.dept].join(' ').toLowerCase().indexOf(q) >= 0; });
  var html = '<h1>Users</h1><form id="sf" class="searchbar"><input type="search" name="q" value="' + esc(q) + '" placeholder="Search name, email, employee ID, designation"><button class="btn">Search</button></form>' +
    '<table class="table"><thead><tr><th>Name</th><th>Email</th><th>Employee ID</th><th>Designation</th><th>Access</th><th>Chapters passed</th><th>Attempts</th><th>Sign-in</th><th>Last login</th><th>Status</th></tr></thead><tbody>' +
    list.map(function (u) { var at = DB.attempts.filter(function (a) { return a.uid === u.id; }), pm = {}; at.forEach(function (a) { if (a.pass) pm[a.mid] = 1; }); return '<tr class="' + (u.active ? '' : 'inactive') + '"><td><a href="#/admin/user/' + u.id + '">' + esc(u.name) + '</a></td><td>' + esc(u.email) + '</td><td>' + esc(u.empId || '') + '</td><td>' + esc(u.desig || '') + '</td><td>' + (u.role === 'admin' ? 'Admin' : 'Subscriber') + '</td><td>' + Object.keys(pm).length + '</td><td>' + at.length + '</td><td>' + (u.role === 'admin' ? 'Admin password' : [u.pw ? 'Password' : '', u.key ? 'Key' : ''].filter(Boolean).join(' + ')) + '</td><td>' + fmtDate(u.lastLogin) + '</td><td>' + (u.active ? 'Active' : 'Inactive') + '</td></tr>'; }).join('') + '</tbody></table>' +
    '<section class="card"><h2>Access keys and progress files</h2><p class="row-actions"><button class="btn" id="genAll">Generate keys for everyone without one</button><button class="btn" id="keysCsv">Download all access keys (CSV)</button><button class="btn accent" id="impP">Import subscriber progress files</button></p><p class="muted small">Subscribers send you their saved progress files; importing them adds their attempts to your reports here.</p></section>' +
    '<div class="two-col"><section class="card" id="add"><h2>Add a subscriber</h2><p class="muted small">Give the subscriber a password. The app also generates a personal access key, and downloads their login file to give them. Set Access to Admin only for another administrator.</p><form id="af" class="stack">' + userForm() + '<label>Password <span class="muted small">(for the subscriber, or for a new admin; 5+ characters)</span><input name="pw" minlength="5" autocomplete="new-password"></label><label>Key valid for (days, 0 = no expiry)<input type="number" name="days" min="0" max="3650" value="0"></label><button class="btn primary">Create user</button></form></section>' +
    '<section class="card"><h2>Bulk import subscribers</h2><p class="muted small">One person per line: <code>name,email,employee_id,designation,department,password</code>. Each person gets their own access key and password (if the password is left blank, one is generated). The login details download as a CSV.</p><form id="bf" class="stack"><textarea name="csv" rows="7" placeholder="Ayesha Khan,ayesha.khan@example.org,PH-102,Pharmacist,Inpatient"></textarea><button class="btn">Import and generate keys</button></form></section></div>';
  layout(html);
  $('#sf').onsubmit = function (e) { e.preventDefault(); sessionStorage.setItem('ashp.userq', this.q.value.trim()); pageUsers(); };
  $('#genAll').onclick = function () { var n = 0; DB.users.forEach(function (x) { if (x.role === 'staff' && x.active && !x.key) { makeKey(x, 0); n++; } }); save(); flash('success', 'Generated ' + n + ' new access key(s).'); pageUsers(); };
  $('#keysCsv').onclick = function () {
    var e = function (v) { var t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    var rows = [['Name', 'Email', 'Employee ID', 'Designation', 'Access', 'Access key', 'Valid until'].join(',')];
    DB.users.filter(function (x) { return x.key && x.active && x.role === 'staff'; }).forEach(function (x) { rows.push([x.name, x.email, x.empId, x.desig, x.role === 'admin' ? 'Admin' : 'Subscriber', x.key, x.keyExp || 'No expiry'].map(e).join(',')); });
    download('access-keys-' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + rows.join('\r\n'), 'text/csv');
  };
  $('#impP').onclick = function () {
    filePicker(true, function (files) {
      var ok = [], bad = [];
      files.forEach(function (f) { var r = readSignedFile(f.text); if (r.err) { bad.push(f.name + ': ' + r.err); return; } var m = mergeProgress(r.d, { keepPassword: true }); if (m.err) bad.push(f.name + ': ' + m.err); else ok.push(m.u.name + ' (+' + m.added + ' attempts' + (m.created ? ', new user' : '') + ')'); });
      flash(bad.length && !ok.length ? 'error' : 'success', (ok.length ? 'Imported: ' + ok.join('; ') + '. ' : '') + (bad.length ? 'Not imported: ' + bad.join('; ') : ''));
      pageUsers();
    });
  };
  $('#af').onsubmit = function (e) {
    e.preventDefault(); var d = readUser(this);
    if (!d.name || !emailOk(d.email)) { flash('error', 'Name and a valid email are required.'); return pageUsers(); }
    if (DB.users.some(function (x) { return x.email.toLowerCase() === d.email; })) { flash('error', 'A user with that email already exists.'); return pageUsers(); }
    var useKey = d.role !== 'admin';
    if (this.pw.value.length < 5) { flash('error', 'Enter a password of at least 5 characters.'); return pageUsers(); }
    if (d.role === 'admin' && DB.users.some(function (x) { return x.role === 'admin' && x.pw && hashPw(this.pw.value, x.salt) === x.pw; }, this)) { flash('error', 'Another admin already uses that password. Admins sign in by password only, so each admin needs a different one.'); return pageUsers(); }
    d.id = nid(); d.salt = newSalt(); d.pw = hashPw(this.pw.value, d.salt); d.pwSetAt = now(); d.active = true; d.mustChange = false; d.created = now(); d.lastLogin = null;
    if (useKey) makeKey(d, +this.days.value || 0);
    DB.users.push(d); save();
    if (useKey) downloadAccessFile(d);
    flash('success', 'Registered ' + d.name + '.' + (useKey ? ' Their login file has been downloaded: give it to them with their password. Their access key is below as well.' : ' They sign in on the Admin tab with the password you set.'));
    go('#/admin/user/' + d.id);
  };
  $('#bf').onsubmit = function (e) {
    e.preventDefault();
    var made = 0, skipped = [], creds = [];
    this.csv.value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (line) {
      var p = line.split(',').map(function (x) { return (x || '').trim(); });
      if (/^name$/i.test(p[0])) return;
      var email = (p[1] || '').toLowerCase();
      if (!p[0] || !emailOk(email) || DB.users.some(function (x) { return x.email.toLowerCase() === email; })) { skipped.push(p[1] || p[0]); return; }
      var pwd = p[5] && p[5].length >= 5 ? p[5] : String(Math.floor(10000000 + Math.random() * 89999999));
      var nu = { id: nid(), name: p[0], email: email, empId: p[2] || '', desig: p[3] || '', dept: p[4] || '', role: 'staff', salt: newSalt(), active: true, mustChange: false, created: now(), lastLogin: null };
      nu.pw = hashPw(pwd, nu.salt); nu.pwSetAt = now(); makeKey(nu, 0); DB.users.push(nu); made++; creds.push([nu.name, nu.email, nu.empId, pwd, nu.key]);
    });
    save(); flash(made ? 'success' : 'error', 'Registered ' + made + ' subscriber(s). Their login details (password and access key) were downloaded as a CSV.' + (skipped.length ? ' Skipped ' + skipped.length + ' (invalid or duplicate): ' + skipped.slice(0, 8).join(', ') : '')); if (creds.length) { var ce = function (v) { var t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }; download('subscriber-logins-' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + [['Name', 'Email', 'Employee ID', 'Password', 'Access key']].concat(creds).map(function (r) { return r.map(ce).join(','); }).join('\r\n'), 'text/csv'); } pageUsers();
  };
}

function pageUser(uid) {
  var u = userById(uid); if (!u) return notFound();
  var admin = me(), s = summary(u.id), at = DB.attempts.filter(function (a) { return a.uid === u.id; }).slice().reverse();
  var html = '<p class="crumbs"><a href="#/admin/users">Users</a> › ' + esc(u.name) + '</p><h1>' + esc(u.name) + (u.active ? '' : ' <span class="pill failed">Inactive</span>') + '</h1><p class="muted">' + esc([u.desig, u.dept, u.empId, u.email].filter(Boolean).join(' · ')) + ' · last login ' + fmtDate(u.lastLogin) + ' · <a href="#/admin/report/' + u.id + '">Progress report (PDF)</a></p>' +
    statsHtml([[pct(s.overall), 'Overall score'], [s.passed + '/' + s.quizCount, 'Chapters passed'], [s.completion + '%', 'Completion', s.completion], [at.length, 'Attempts']]) +
    (u.role === 'admin' ? '' : '<section class="card" id="access"><h2>Personal access key</h2>' + (u.key ? keyCard(u) : '<p class="muted">No access key yet.</p>') +
    '<form id="kg" class="row-actions"><label class="small">Valid for (days, 0 = no expiry) <input class="tiny" type="number" name="days" min="0" max="3650" value="0"></label><button class="btn primary">' + (u.key ? 'Generate new key (old key stops working)' : 'Generate access key') + '</button>' + (u.key ? '<button class="btn danger" type="button" id="revoke">Revoke key</button>' : '') + '</form>' +
    '<h2>Progress file</h2><p class="muted small">Download this person\'s progress file (includes your checklist sign-offs) to send to them, or import the file they saved.</p><p class="row-actions"><button class="btn" id="dlP" type="button">Download progress file</button><button class="btn" id="ulP" type="button">Import their progress file</button><a class="btn" href="#/admin/report/' + u.id + '">Progress report (PDF)</a></p></section>') +
    '<section class="card"><h2>Progress by chapter</h2><table class="table compact"><thead><tr><th>Ch</th><th>Chapter</th><th>Read</th><th>Best</th><th>Attempts</th><th>Status</th><th>Checklist</th><th></th></tr></thead><tbody>' +
    s.mods.map(function (x) { return '<tr><td>' + x.m.ch + '</td><td>' + esc(modTitle(x.m)) + '</td><td>' + (x.m.slides.length ? x.readPct + '%' : '—') + '</td><td>' + pct(x.best) + '</td><td>' + x.attempts + '</td><td><span class="pill ' + x.status + '">' + STATUS[x.status] + '</span></td><td>' + (x.cert ? '<span class="pill ' + (x.cert.result === 'competent' ? 'passed' : 'failed') + '">' + (x.cert.result === 'competent' ? 'Competent' : 'Not yet') + '</span>' : '—') + '</td><td class="nowrap">' + (x.m.chk.length ? '<a href="#/admin/certify/' + u.id + '/' + x.m.id + '">Certify</a>' : '') + (x.attempts ? ' <button class="link danger" data-reset="' + x.m.id + '">Reset attempts</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></section>' +
    '<section class="card"><h2>Attempt history</h2>' + attemptsTable(at, true) + '</section>' +
    '<div class="two-col"><section class="card"><h2>Edit details</h2><form id="ef" class="stack">' + userForm(u) + '<label>Status<select name="active"><option value="1"' + (u.active ? ' selected' : '') + '>Active</option><option value="0"' + (u.active ? '' : ' selected') + '>Inactive (cannot sign in)</option></select></label><button class="btn primary">Save</button></form></section>' +
    '<section class="card">' + (u.role === 'admin' ? '<h2>Reset password</h2><form id="pf" class="stack"><label>New admin password (5+ characters)<input name="pw" minlength="5" required></label><button class="btn">Set password</button></form>' : '<h2>Subscriber password</h2><form id="spf" class="stack"><label>New password (5+ characters)<input name="pw" minlength="5" required></label><button class="btn">Set password and download login file</button></form><h2>Login file</h2><p class="muted small">The login file lets this subscriber sign in on any computer with their password.</p><p><button class="btn" id="dlA" type="button">Download login file</button></p>') + '' +
    (u.id !== admin.id ? '<h2>Delete user</h2><p class="muted small">Deletes the account and all of its attempts and certifications.</p><button class="btn danger" id="del">Delete user</button>' : '') + '</section></div>';
  layout(html);
  $$('[data-reset]').forEach(function (b) { b.onclick = function () { if (!confirm('Delete all attempts for this chapter?')) return; var mid = b.getAttribute('data-reset'); DB.attempts = DB.attempts.filter(function (a) { return !(a.uid === u.id && a.mid === mid); }); save(); flash('success', 'Attempts reset.'); pageUser(uid); }; });
  $('#ef').onsubmit = function (e) {
    e.preventDefault(); var d = readUser(this), active = this.active.value === '1';
    if (!d.name || !emailOk(d.email)) { flash('error', 'Name and a valid email are required.'); return pageUser(uid); }
    if (DB.users.some(function (x) { return x.id !== u.id && x.email.toLowerCase() === d.email; })) { flash('error', 'Another user has that email.'); return pageUser(uid); }
    if (u.id === admin.id && (d.role !== 'admin' || !active)) { flash('error', 'You cannot remove your own admin access or deactivate yourself.'); return pageUser(uid); }
    Object.assign(u, d, { active: active }); if (u.role === 'staff' && !u.key) makeKey(u, 0); save(); flash('success', 'User updated.'); pageUser(uid);
  };
  wireCopy();
  if ($('#kg')) $('#kg').onsubmit = function (e) { e.preventDefault(); if (u.key) { DB.revoked = DB.revoked || []; DB.revoked.push(u.keyNonce); } makeKey(u, +this.days.value || 0); save(); flash('success', 'New access key generated. Send it to ' + u.name + '.'); pageUser(uid); };
  var rv = $('#revoke'); if (rv) rv.onclick = function () { if (!confirm('Revoke this access key?')) return; DB.revoked = DB.revoked || []; DB.revoked.push(u.keyNonce); u.key = null; u.keyNonce = null; u.keyExp = null; save(); flash('success', 'Access key revoked.' + (u.pw ? '' : ' This user has no password now, so generate a new key or set a password.')); pageUser(uid); };
  if ($('#dlP')) $('#dlP').onclick = function () { download('ASHP-Progress-' + u.name.replace(/[^A-Za-z0-9]+/g, '-') + '.json', progressPayload(u), 'application/json'); };
  if ($('#ulP')) $('#ulP').onclick = function () { filePicker(false, function (files) { var r = readSignedFile(files[0].text); if (r.err) { flash('error', r.err); return pageUser(uid); } if (r.d.user.email.toLowerCase() !== u.email.toLowerCase()) { flash('error', 'That file belongs to ' + r.d.user.email + '.'); return pageUser(uid); } var m = mergeProgress(r.d, { keepPassword: true }); flash('success', 'Imported ' + m.added + ' new attempt(s).'); pageUser(uid); }); };
  if ($('#spf')) $('#spf').onsubmit = function (e) { e.preventDefault(); if (this.pw.value.length < 5) { flash('error', 'At least 5 characters.'); return pageUser(uid); } u.salt = newSalt(); u.pw = hashPw(this.pw.value, u.salt); u.pwSetAt = now(); save(); downloadAccessFile(u); flash('success', 'Password set. The new login file has been downloaded; give it to ' + u.name + ' with the password.'); pageUser(uid); };
  if ($('#dlA')) $('#dlA').onclick = function () { downloadAccessFile(u); };
  if ($('#pf')) $('#pf').onsubmit = function (e) { e.preventDefault(); if (this.pw.value.length < 5) { flash('error', 'At least 5 characters.'); return pageUser(uid); } u.salt = newSalt(); u.pw = hashPw(this.pw.value, u.salt); u.mustChange = false; save(); flash('success', 'Password set.'); pageUser(uid); };
  var del = $('#del'); if (del) del.onclick = function () { if (!confirm('Delete ' + u.name + ' and all their results?')) return; DB.users = DB.users.filter(function (x) { return x.id !== u.id; }); DB.attempts = DB.attempts.filter(function (a) { return a.uid !== u.id; }); DB.certs = DB.certs.filter(function (c) { return c.uid !== u.id; }); delete DB.progress[u.id]; save(); flash('success', 'User deleted.'); go('#/admin/users'); };
}

function pageCertify(uid, mid) {
  var u = userById(uid), m = modById(mid); if (!u || !m || !m.chk.length) return notFound();
  var last = DB.certs.filter(function (c) { return c.uid === u.id && c.mid === m.id; }).slice(-1)[0];
  var html = '<p class="crumbs"><a href="#/admin/users">Users</a> › <a href="#/admin/user/' + u.id + '">' + esc(u.name) + '</a> › Certify</p><h1>Competence checklist</h1><p><strong>' + esc(modTitle(m)) + '</strong> (Chapter ' + m.ch + ') · Subscriber: <strong>' + esc(u.name) + '</strong></p>' +
    (last ? '<p class="muted">Last certified ' + fmtDate(last.at) + ': ' + (last.result === 'competent' ? 'Competent' : 'Not yet competent') + '. The form starts from that record.</p>' : '') +
    '<form id="cf" class="card"><table class="table checklist-table"><thead><tr><th>Knowledge and skills</th><th>Yes</th><th>No</th></tr></thead><tbody>' +
    m.chk.map(function (c, i) { var prev = last && last.items[i] ? last.items[i].met : null; return '<tr><td>' + rich(c) + '</td><td><input type="radio" name="i' + i + '" value="yes" required' + (prev === 'yes' ? ' checked' : '') + '></td><td><input type="radio" name="i' + i + '" value="no"' + (prev === 'no' ? ' checked' : '') + '></td></tr>'; }).join('') +
    '</tbody></table><label>Comments / follow-up plan<textarea name="comments" rows="3"></textarea></label><p class="muted small">The result is “Competent” only when every item is marked Yes.</p><button class="btn primary">Save certification</button></form>';
  layout(html);
  $('#cf').onsubmit = function (e) {
    e.preventDefault(); var f = this;
    var items = m.chk.map(function (c, i) { var r = $('input[name="i' + i + '"]:checked', f); return { text: c, met: r ? r.value : null }; });
    var result = items.every(function (x) { return x.met === 'yes'; }) ? 'competent' : 'not_yet';
    DB.certs.push({ id: nid(), uid: u.id, mid: m.id, items: items, result: result, comments: f.comments.value.trim(), by: me().id, at: now() }); save();
    flash('success', 'Checklist saved: ' + (result === 'competent' ? 'Competent' : 'Not yet competent') + '.'); go('#/admin/user/' + u.id);
  };
}

function pageModules() {
  var html = '<h1>Chapters (modules)</h1><p class="muted">Leave the pass mark blank to use the global pass mark (' + DB.settings.passMark + '%).</p><table class="table"><thead><tr><th>Ch</th><th>Title</th><th>Section</th><th>Slides</th><th>Questions (scored / all)</th><th>Checklist</th><th>Pass mark</th><th>Status</th><th></th></tr></thead><tbody>' +
    MODULES.map(function (m) { var o = DB.mods[m.id] || {}; return '<tr class="' + (modActive(m) ? '' : 'inactive') + '" data-m="' + m.id + '"><td>' + m.ch + '</td><td><input class="wide" name="title" value="' + esc(modTitle(m)) + '"></td><td class="small">' + esc(m.sec) + '</td><td>' + (m.slides.length ? '<a href="#/slides/' + m.id + '/0">' + m.slides.length + '</a>' : '—') + '</td><td><a href="#/admin/m/' + m.id + '">' + gradedQ(m).length + ' / ' + allQ(m).length + '</a></td><td>' + m.chk.length + '</td><td><input class="tiny" type="number" min="0" max="100" name="pm" value="' + (o.pm != null ? esc(o.pm) : '') + '" placeholder="' + DB.settings.passMark + '"></td><td><select name="hidden"><option value="0">Active</option><option value="1"' + (o.hidden ? ' selected' : '') + '>Hidden</option></select></td><td><button class="btn small" data-save>Save</button></td></tr>'; }).join('') + '</tbody></table>';
  layout(html);
  $$('[data-save]').forEach(function (b) {
    b.onclick = function () {
      var tr = b.closest('tr'), id = tr.getAttribute('data-m'), m = modById(id), pmv = $('[name=pm]', tr).value;
      DB.mods[id] = { title: $('[name=title]', tr).value.trim() || m.title, pm: pmv === '' ? null : Math.min(100, Math.max(0, +pmv)), hidden: $('[name=hidden]', tr).value === '1' };
      save(); flash('success', 'Saved chapter ' + m.ch + '.'); pageModules();
    };
  });
}

function pageQuestions(mid) {
  var m = modById(mid); if (!m) return notFound();
  var qs = allQ(m);
  var label = function (q) { return q.custom ? 'Custom' : q.sup ? 'Supplementary' : 'Book test'; };
  var html = '<p class="crumbs"><a href="#/admin/modules">Chapters</a> › ' + esc(modTitle(m)) + '</p><h1>Questions — ' + esc(modTitle(m)) + '</h1><p class="muted">' + gradedQ(m).length + ' active scored questions. Hidden questions are kept but not used in quizzes.</p>' +
    '<table class="table compact"><thead><tr><th>#</th><th>Type</th><th>Question</th><th>Answer</th><th>Source</th><th>Status</th><th></th></tr></thead><tbody>' +
    qs.map(function (q, i) { var hid = DB.qhidden[q.id]; return '<tr class="' + (hid ? 'inactive' : '') + '"><td>' + (i + 1) + '</td><td>' + ({ mcq: 'MCQ', tf: 'T/F', numeric: 'Calc', short: 'Short' })[q.t] + '</td><td>' + esc(q.s.length > 150 ? q.s.slice(0, 150) + '…' : q.s) + '</td><td>' + esc(q.a.length > 60 ? q.a.slice(0, 60) + '…' : q.a) + '</td><td>' + label(q) + '</td><td>' + (hid ? 'Hidden' : 'Active') + '</td><td class="nowrap"><button class="link" data-t="' + q.id + '">' + (hid ? 'Restore' : 'Hide') + '</button>' + (q.custom ? ' <button class="link danger" data-d="' + q.id + '">Delete</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table>' +
    '<section class="card"><h2>Add a multiple-choice question</h2><form id="qf" class="stack"><label>Case or directions (optional)<textarea name="c" rows="2"></textarea></label><label>Question<textarea name="s" rows="2" required></textarea></label>' +
    'abcde'.split('').map(function (k) { return '<label class="optrow"><b>' + k + '.</b><input name="o_' + k + '"></label>'; }).join('') +
    '<div class="row"><label>Correct option (letter)<input name="a" maxlength="1" required></label><label>Explanation (optional)<input name="e"></label></div><button class="btn primary">Add question</button></form></section>';
  layout(html);
  $$('[data-t]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-t'); if (DB.qhidden[id]) delete DB.qhidden[id]; else DB.qhidden[id] = 1; save(); pageQuestions(mid); }; });
  $$('[data-d]').forEach(function (b) { b.onclick = function () { if (!confirm('Delete this question?')) return; var id = b.getAttribute('data-d'); DB.customQ = DB.customQ.filter(function (q) { return q.id !== id; }); save(); pageQuestions(mid); }; });
  $('#qf').onsubmit = function (e) {
    e.preventDefault(); var f = this, opts = [];
    'abcde'.split('').forEach(function (k) { var t = f['o_' + k].value.trim(); if (t) opts.push([k, t]); });
    var a = f.a.value.trim().toLowerCase();
    if (opts.length < 2 || !opts.some(function (o) { return o[0] === a; })) { flash('error', 'Give at least two options and a correct letter that matches one of them.'); return pageQuestions(mid); }
    var q = { id: 'cust-' + nid(), mid: mid, t: 'mcq', s: f.s.value.trim(), a: a, o: opts, custom: 1 };
    if (f.c.value.trim()) q.c = f.c.value.trim(); if (f.e.value.trim()) q.e = f.e.value.trim();
    DB.customQ.push(q); save(); flash('success', 'Question added.'); pageQuestions(mid);
  };
}

function reportData() {
  var mods = MODULES.filter(function (m) { return modActive(m) && gradedQ(m).length; });
  var rows = staffList().map(function (u) { var s = summary(u.id); var by = {}; s.mods.forEach(function (x) { by[x.m.id] = x; }); return { u: u, s: s, cells: mods.map(function (m) { return by[m.id]; }) }; });
  return { mods: mods, rows: rows };
}
function pageReports() {
  var d = reportData();
  var html = '<h1>Subscriber competency report</h1><p><button class="btn" id="csv">Download CSV</button> <span class="muted small">Cells show each person’s best score; green = passed, red = attempted but not passed, blank = not attempted.</span></p><div class="table-scroll"><table class="table matrix"><thead><tr><th class="sticky">Subscriber</th><th>Overall</th><th>Passed</th>' +
    d.mods.map(function (m) { return '<th title="' + esc(modTitle(m)) + '">Ch' + m.ch + '</th>'; }).join('') + '</tr></thead><tbody>' +
    (d.rows.length ? d.rows.map(function (r) { return '<tr><td class="sticky"><a href="#/admin/user/' + r.u.id + '">' + esc(r.u.name) + '</a><div class="small muted">' + esc(r.u.desig || '') + ' · <a href="#/admin/report/' + r.u.id + '">PDF</a></div></td><td>' + pct(r.s.overall) + '</td><td>' + r.s.passed + '/' + r.s.quizCount + '</td>' + r.cells.map(function (c) { return '<td class="cell ' + (c && c.best != null ? (c.passed ? 'c-pass' : 'c-fail') : '') + '">' + (c && c.best != null ? Math.round(c.best) : '') + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + (d.mods.length + 3) + '" class="muted">No active subscribers yet.</td></tr>') +
    '</tbody></table></div><p class="small muted">' + d.mods.map(function (m) { return 'Ch' + m.ch + ' = ' + esc(modTitle(m)); }).join(' · ') + '</p>';
  layout(html);
  $('#csv').onclick = function () {
    var e = function (v) { var s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var lines = [['Name', 'Email', 'Employee ID', 'Designation', 'Department', 'Overall score %', 'Chapters passed', 'Completion %'].concat(d.mods.map(function (m) { return 'Ch' + m.ch + ' ' + modTitle(m) + ' (best %)'; })).map(e).join(',')];
    d.rows.forEach(function (r) { lines.push([r.u.name, r.u.email, r.u.empId, r.u.desig, r.u.dept, r.s.overall, r.s.passed + '/' + r.s.quizCount, r.s.completion].concat(r.cells.map(function (c) { return c && c.best != null ? c.best : ''; })).map(e).join(',')); });
    lines.push('', BRAND);
    download('competency-report-' + new Date().toISOString().slice(0, 10) + '.csv', '﻿' + lines.join('\r\n'), 'text/csv');
  };
}
function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

function pageSettings() {
  var s = DB.settings;
  var html = '<h1>Settings</h1><form id="sf" class="card stack narrow-form"><label>Application name<input name="appName" value="' + esc(s.appName) + '"></label><label>Facility name<input name="facility" value="' + esc(s.facility) + '"></label>' +
    '<label>Pass mark (%)<input type="number" name="passMark" min="0" max="100" value="' + s.passMark + '"></label><label>Scored questions per quiz <span class="muted small">(0 = all)</span><input type="number" name="perQuiz" min="0" max="200" value="' + s.perQuiz + '"></label><label>Maximum attempts per chapter <span class="muted small">(0 = unlimited)</span><input type="number" name="maxAttempts" min="0" max="50" value="' + s.maxAttempts + '"></label>' +
    '<label class="check"><input type="checkbox" name="shuffle"' + (s.shuffle ? ' checked' : '') + '> Shuffle question order (case-study groups stay together)</label><label class="check"><input type="checkbox" name="showAnswers"' + (s.showAnswers ? ' checked' : '') + '> Show correct answers and explanations to subscribers after they submit</label><button class="btn primary">Save settings</button></form>' +
    '<section class="card narrow-form"><h2>Backup and transfer</h2><p class="muted small">All users, results and settings are stored in this browser only. Download a backup regularly, and use Restore to move the data to another computer or browser.</p><p><button class="btn" id="bk">Download backup</button> <label class="btn" style="display:inline-block">Restore backup<input type="file" id="rs" accept="application/json" hidden></label></p><h2>Reset</h2><p class="muted small">Erases every user, result and setting in this browser and starts again with the default admin account.</p><button class="btn danger" id="wipe">Erase all data</button></section>';
  layout(html);
  $('#sf').onsubmit = function (e) {
    e.preventDefault(); var f = this, cl = function (v, lo, hi, d) { var n = parseInt(v, 10); return isNaN(n) ? d : Math.min(hi, Math.max(lo, n)); };
    Object.assign(s, { appName: f.appName.value.trim() || 'ASHP Competency Academy', facility: f.facility.value.trim() || 'our facility', passMark: cl(f.passMark.value, 0, 100, 75), perQuiz: cl(f.perQuiz.value, 0, 200, 0), maxAttempts: cl(f.maxAttempts.value, 0, 50, 0), shuffle: f.shuffle.checked, showAnswers: f.showAnswers.checked });
    save(); flash('success', 'Settings saved.'); pageSettings();
  };
  $('#bk').onclick = function () { download('ashp-academy-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(DB), 'application/json'); };
  $('#rs').onchange = function () {
    var file = this.files[0]; if (!file) return; var rd = new FileReader();
    rd.onload = function () { try { var d = JSON.parse(rd.result); if (!d.users || !d.settings) throw new Error('bad'); if (!confirm('Replace all data in this browser with the backup?')) return; DB = d; save(); load(); flash('success', 'Backup restored.'); sessionStorage.removeItem('ashp.uid'); go('#/login'); } catch (e) { flash('error', 'That file is not a valid backup.'); pageSettings(); } };
    rd.readAsText(file);
  };
  $('#wipe').onclick = function () { if (!confirm('Erase ALL users, results and settings in this browser?')) return; localStorage.removeItem(KEY); load(); sessionStorage.removeItem('ashp.uid'); go('#/login'); };
}

function notFound() { layout('<section class="card narrow"><h1>Not found</h1><p>That page does not exist.</p><p><a class="btn" href="#/">Go home</a></p></section>'); }
function denied() { layout('<section class="card narrow"><h1>Admins only</h1><p>This area is restricted to pharmacy administrators.</p><p><a class="btn" href="#/">Go home</a></p></section>'); }

/* ---------- router ---------- */
function route() {
  keyHandler = null;
  var h = (location.hash || '#/').slice(1), p = h.split('/').filter(Boolean), u = me();
  if (!u) return pageLogin();
  if (u.mustChange && u.role === 'admin' && p[0] !== 'password') return go('#/password');
  if (!p.length || p[0] === 'login') return go(u.role === 'admin' ? '#/admin' : '#/dashboard');
  if (['m', 'slides', 'quiz', 'read', 'library', 'dashboard'].indexOf(p[0]) >= 0) { DB.last = DB.last || {}; DB.last[u.id] = '#/' + p.join('/'); save(); }
  switch (p[0]) {
    case 'password': if (u.role !== 'admin') return go('#/dashboard'); return pagePassword();
    case 'dashboard': return pageDashboard();
    case 'm': return pageModule(p[1]);
    case 'slides': return pageSlides(p[1], p[2]);
    case 'quiz': return pageQuiz(p[1]);
    case 'result': return pageResult(p[1]);
    case 'history': return pageHistory();
    case 'about': return pageAbout();
    case 'library': return pageLibrary();
    case 'read': return pageRead(p[1]);
    case 'save': return pageSave();
    case 'report': return pageReport();
    case 'admin':
      if (u.role !== 'admin') return denied();
      switch (p[1]) {
        case undefined: return pageAdmin();
        case 'users': return pageUsers();
        case 'user': return pageUser(p[2]);
        case 'report': return pageReport(p[2]);
        case 'certify': return pageCertify(p[2], p[3]);
        case 'modules': return pageModules();
        case 'm': return pageQuestions(p[2]);
        case 'reports': return pageReports();
        case 'settings': return pageSettings();
      }
  }
  notFound();
}
window.addEventListener('hashchange', route);
window.addEventListener('storage', function (e) { if (e.key === KEY) { load(); } });
load();
route();
})();
