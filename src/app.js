'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const SqliteStore = require('./session-store');
const { getSettings, setSetting, importContent } = require('./db');
const { scoreAttempt, shuffle, GRADED } = require('./scoring');

const CREDIT = {
  brand: 'AIONESOL | Ask Your Pharmacist',
  name: 'Shaikh Hussam Lateef',
  qualifications: 'BS-Pharm, PharmD, MSc Pharmacotherapy & Medicines Management',
  position: 'Chief Pharmacist, Department of Pharmacy Services, Tabba Heart Institute, Karachi',
};
const DESIGNATIONS = ['Pharmacist', 'Clinical Pharmacist', 'Pharmacy Technician', 'Pharmacy Assistant', 'Pharmacy Intern', 'Supervisor', 'Administrator', 'Other'];

function parseJSON(s, fallback) {
  try { return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}

function escapeHtml(t) {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/** Escape text, substitute the facility name and flag facility-specific placeholders. */
function richText(t, facility) {
  return escapeHtml(t)
    .replace(/\((?:I|i)nsert name of facility\)/g, escapeHtml(facility || 'our facility'))
    .replace(/\((?:I|i)nsert ([^()]*)\)/g, '<mark class="local" title="Facility-specific: follow local policy">local policy: $1</mark>')
    .replace(/\n/g, '<br>');
}

function createApp(db, opts = {}) {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));
  app.use(express.json({ limit: '200kb' }));
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'SAMEORIGIN');
    res.set('Referrer-Policy', 'same-origin');
    next();
  });
  app.use(session({
    store: new SqliteStore(db),
    secret: opts.sessionSecret || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    name: 'ashp.sid',
    cookie: { httpOnly: true, sameSite: 'lax', secure: opts.secureCookies ?? process.env.NODE_ENV === 'production', maxAge: 8 * 3600 * 1000 },
  }));

  // ---------------------------------------------------------------- helpers
  const q = {
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    activeModules: db.prepare('SELECT * FROM modules WHERE active = 1 ORDER BY chapter'),
    allModules: db.prepare('SELECT * FROM modules ORDER BY chapter'),
    module: db.prepare('SELECT * FROM modules WHERE id = ?'),
    gradedCount: db.prepare(`SELECT module_id, COUNT(*) c FROM questions WHERE active = 1 AND type IN ('mcq','tf','numeric') GROUP BY module_id`),
    questionsFor: db.prepare('SELECT * FROM questions WHERE module_id = ? AND active = 1 ORDER BY number, id'),
    best: db.prepare(`SELECT module_id, MAX(score) best, COUNT(*) attempts, MAX(passed) passed, MAX(submitted_at) last
                      FROM attempts WHERE user_id = ? AND submitted_at IS NOT NULL GROUP BY module_id`),
    progress: db.prepare('SELECT * FROM progress WHERE user_id = ?'),
    certs: db.prepare(`SELECT c.* FROM certifications c WHERE c.user_id = ? AND c.id IN
                       (SELECT MAX(id) FROM certifications WHERE user_id = ? GROUP BY module_id)`),
  };

  function settings() { return getSettings(db); }
  function passMarkFor(mod, s = settings()) { return mod.pass_mark ?? parseInt(s.pass_mark, 10); }
  function hydrate(m) {
    return { ...m, objectives: parseJSON(m.objectives, []), slides: parseJSON(m.slides, []), checklist: parseJSON(m.checklist, []), source: parseJSON(m.source, []) };
  }
  function hydrateQ(x) { return { ...x, options: parseJSON(x.options, null) }; }

  function userSummary(userId) {
    const s = settings();
    const graded = Object.fromEntries(q.gradedCount.all().map((r) => [r.module_id, r.c]));
    const best = Object.fromEntries(q.best.all(userId).map((r) => [r.module_id, r]));
    const prog = Object.fromEntries(q.progress.all(userId).map((r) => [r.module_id, r]));
    const certs = Object.fromEntries(q.certs.all(userId, userId).map((r) => [r.module_id, r]));
    const modules = q.activeModules.all().map((m) => {
      const slides = parseJSON(m.slides, []);
      const b = best[m.id];
      const p = prog[m.id];
      const status = b ? (b.passed ? 'passed' : 'failed') : p ? 'in_progress' : 'not_started';
      return {
        id: m.id, chapter: m.chapter, title: m.title, section: m.section,
        slideCount: slides.length, gradedCount: graded[m.id] || 0,
        passMark: passMarkFor(m, s),
        best: b ? b.best : null, attempts: b ? b.attempts : 0, passed: !!(b && b.passed), lastAttempt: b ? b.last : null,
        readPct: p && slides.length ? Math.min(100, Math.round(((p.max_slide + 1) / slides.length) * 100)) : 0,
        readDone: !!(p && p.completed_at), lastSlide: p ? p.last_slide : 0,
        cert: certs[m.id] || null, status,
      };
    });
    const quizModules = modules.filter((m) => m.gradedCount > 0);
    const attempted = quizModules.filter((m) => m.best !== null);
    const overall = attempted.length ? Math.round((attempted.reduce((a, m) => a + m.best, 0) / attempted.length) * 10) / 10 : null;
    const passedCount = quizModules.filter((m) => m.passed).length;
    return {
      modules, overall, passedCount, quizCount: quizModules.length, attemptedCount: attempted.length,
      completion: quizModules.length ? Math.round((passedCount / quizModules.length) * 100) : 0,
      readCount: modules.filter((m) => m.readDone).length,
    };
  }

  function csrfToken(req) {
    if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
    return req.session.csrf;
  }

  app.use((req, res, next) => {
    const s = settings();
    res.locals.settings = s;
    res.locals.credit = CREDIT;
    res.locals.path = req.path;
    res.locals.user = null;
    res.locals.flash = req.session.flash || null;
    delete req.session.flash;
    if (req.session.userId) {
      const u = q.userById.get(req.session.userId);
      if (u && u.active) { req.user = u; res.locals.user = u; } else { delete req.session.userId; }
    }
    res.locals.csrf = req.session ? csrfToken(req) : '';
    res.locals.fmtDate = (d) => (d ? new Date(d.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
    res.locals.rich = (t) => richText(t, s.facility_name);
    res.locals.fmtPct = (v) => (v === null || v === undefined ? '—' : `${Math.round(v * 10) / 10}%`);
    next();
  });

  app.use((req, res, next) => {
    if (req.method !== 'POST') return next();
    const token = (req.body && req.body._csrf) || req.get('X-CSRF-Token');
    if (!token || token !== req.session.csrf) return res.status(403).render('error', { title: 'Session expired', message: 'Your form session expired. Please go back, refresh the page and try again.' });
    next();
  });

  function flash(req, type, msg) { req.session.flash = { type, msg }; }
  function requireLogin(req, res, next) {
    if (!req.user) return res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));
    if (req.user.must_change_password && !['/profile/password', '/logout'].includes(req.path)) {
      flash(req, 'info', 'Please set a new password before continuing.');
      return res.redirect('/profile/password');
    }
    next();
  }
  function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') return res.status(403).render('error', { title: 'Admins only', message: 'This area is restricted to pharmacy administrators.' });
    next();
  }
  function getModuleOr404(req, res, includeInactive = false) {
    const m = q.module.get(req.params.id);
    if (!m || (!m.active && !includeInactive)) { res.status(404).render('error', { title: 'Not found', message: 'That module does not exist.' }); return null; }
    return hydrate(m);
  }

  // ---------------------------------------------------------------- auth
  const failures = new Map();
  function tooMany(key) {
    const f = failures.get(key);
    if (!f) return false;
    if (Date.now() - f.first > 15 * 60 * 1000) { failures.delete(key); return false; }
    return f.count >= 10;
  }
  function fail(key) {
    const f = failures.get(key) || { count: 0, first: Date.now() };
    f.count++; failures.set(key, f);
  }

  app.get('/', (req, res) => res.redirect(req.user ? (req.user.role === 'admin' ? '/admin' : '/dashboard') : '/login'));
  app.get('/login', (req, res) => {
    if (req.user) return res.redirect('/');
    res.render('login', { title: 'Sign in', next: req.query.next || '', error: null, email: '' });
  });
  app.post('/login', (req, res) => {
    const email = String(req.body.email || '').trim();
    const password = String(req.body.password || '');
    const key = `${req.ip}|${email.toLowerCase()}`;
    const render = (error) => res.status(401).render('login', { title: 'Sign in', next: req.body.next || '', error, email });
    if (tooMany(key)) return render('Too many failed attempts. Please wait 15 minutes and try again.');
    const u = q.userByEmail.get(email);
    if (!u || !u.active || !bcrypt.compareSync(password, u.password_hash)) { fail(key); return render('Incorrect email or password.'); }
    failures.delete(key);
    req.session.regenerate((err) => {
      if (err) return render('Could not start a session. Please try again.');
      req.session.userId = u.id;
      db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(u.id);
      const nxt = String(req.body.next || '');
      res.redirect(nxt.startsWith('/') && !nxt.startsWith('//') ? nxt : (u.role === 'admin' ? '/admin' : '/dashboard'));
    });
  });
  app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

  app.get('/profile/password', requireLogin, (req, res) => res.render('password', { title: 'Change password', error: null }));
  app.post('/profile/password', requireLogin, (req, res) => {
    const { current, password, confirm } = req.body;
    const err = (m) => res.status(400).render('password', { title: 'Change password', error: m });
    if (!bcrypt.compareSync(String(current || ''), req.user.password_hash)) return err('Your current password is incorrect.');
    if (String(password || '').length < 8) return err('The new password must be at least 8 characters.');
    if (password !== confirm) return err('The new passwords do not match.');
    if (password === current) return err('Choose a password different from the current one.');
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(bcrypt.hashSync(password, 10), req.user.id);
    flash(req, 'success', 'Password updated.');
    res.redirect('/');
  });

  app.get('/about', (req, res) => res.render('about', { title: 'About' }));

  // ---------------------------------------------------------------- staff
  app.get('/dashboard', requireLogin, (req, res) => {
    const summary = userSummary(req.user.id);
    const sections = [];
    for (const m of summary.modules) {
      let sec = sections.find((s) => s.name === m.section);
      if (!sec) { sec = { name: m.section, modules: [] }; sections.push(sec); }
      sec.modules.push(m);
    }
    const recent = db.prepare(`SELECT a.*, m.title FROM attempts a JOIN modules m ON m.id = a.module_id
      WHERE a.user_id = ? AND a.submitted_at IS NOT NULL ORDER BY a.submitted_at DESC LIMIT 5`).all(req.user.id);
    res.render('dashboard', { title: 'My learning', summary, sections, recent });
  });

  app.get('/modules/:id', requireLogin, (req, res) => {
    const m = getModuleOr404(req, res); if (!m) return;
    const summary = userSummary(req.user.id).modules.find((x) => x.id === m.id);
    const attempts = db.prepare(`SELECT * FROM attempts WHERE user_id = ? AND module_id = ? AND submitted_at IS NOT NULL ORDER BY submitted_at DESC`).all(req.user.id, m.id);
    const shortCount = db.prepare(`SELECT COUNT(*) c FROM questions WHERE module_id = ? AND active = 1 AND type = 'short'`).get(m.id).c;
    const s = settings();
    const maxAttempts = parseInt(s.max_attempts, 10) || 0;
    res.render('module', { title: m.title, m, summary, attempts, shortCount, maxAttempts });
  });

  app.get('/modules/:id/slides', requireLogin, (req, res) => {
    const m = getModuleOr404(req, res); if (!m) return;
    const p = db.prepare('SELECT * FROM progress WHERE user_id = ? AND module_id = ?').get(req.user.id, m.id);
    const start = Math.min(Math.max(parseInt(req.query.s ?? (p ? p.last_slide : 0), 10) || 0, 0), Math.max(m.slides.length - 1, 0));
    res.render('slides', { title: `${m.title} — slides`, m, start, layout: 'slides' });
  });

  app.post('/modules/:id/progress', requireLogin, (req, res) => {
    const m = q.module.get(req.params.id);
    if (!m) return res.status(404).json({ ok: false });
    const total = parseJSON(m.slides, []).length;
    const slide = Math.min(Math.max(parseInt(req.body.slide, 10) || 0, 0), Math.max(total - 1, 0));
    db.prepare(`INSERT INTO progress (user_id, module_id, last_slide, max_slide, completed_at, updated_at)
      VALUES (@u, @m, @s, @s, CASE WHEN @s >= @last THEN datetime('now') END, datetime('now'))
      ON CONFLICT(user_id, module_id) DO UPDATE SET last_slide = @s, max_slide = MAX(max_slide, @s),
        completed_at = COALESCE(completed_at, CASE WHEN @s >= @last THEN datetime('now') END), updated_at = datetime('now')`)
      .run({ u: req.user.id, m: m.id, s: slide, last: total - 1 });
    res.json({ ok: true });
  });

  function attemptsUsed(userId, moduleId) {
    return db.prepare('SELECT COUNT(*) c FROM attempts WHERE user_id = ? AND module_id = ? AND submitted_at IS NOT NULL').get(userId, moduleId).c;
  }

  function pickQuestions(moduleId, s) {
    const all = q.questionsFor.all(moduleId).map(hydrateQ);
    let graded = all.filter((x) => GRADED.has(x.type));
    const short = all.filter((x) => x.type === 'short');
    // keep case-study groups together (same context), shuffle groups
    const groups = [];
    for (const x of graded) {
      const g = groups[groups.length - 1];
      if (g && x.context && g[0].context === x.context) g.push(x); else groups.push([x]);
    }
    let ordered = s.shuffle_questions === '1' ? shuffle(groups) : groups;
    const limit = parseInt(s.questions_per_quiz, 10) || 0;
    if (limit > 0) {
      const out = [];
      for (const g of ordered) { if (out.length >= limit) break; out.push(...g.slice(0, limit - out.length)); }
      graded = out;
    } else graded = ordered.flat();
    return [...graded, ...short];
  }

  app.get('/modules/:id/quiz', requireLogin, (req, res) => {
    const m = getModuleOr404(req, res); if (!m) return;
    const s = settings();
    const maxAttempts = parseInt(s.max_attempts, 10) || 0;
    if (maxAttempts && attemptsUsed(req.user.id, m.id) >= maxAttempts) {
      flash(req, 'error', `You have used all ${maxAttempts} attempts for this module. Ask an administrator to reset your attempts.`);
      return res.redirect(`/modules/${m.id}`);
    }
    const questions = pickQuestions(m.id, s);
    if (!questions.some((x) => GRADED.has(x.type))) {
      flash(req, 'info', 'This module has no scored questions yet.');
      return res.redirect(`/modules/${m.id}`);
    }
    // reuse an open attempt so a refresh keeps the same paper
    let attempt = db.prepare('SELECT * FROM attempts WHERE user_id = ? AND module_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1').get(req.user.id, m.id);
    let qs;
    if (attempt) {
      const ids = parseJSON(attempt.question_ids, []);
      const byId = Object.fromEntries(q.questionsFor.all(m.id).map((x) => [x.id, hydrateQ(x)]));
      qs = ids.map((id) => byId[id]).filter(Boolean);
      if (!qs.length) attempt = null;
    }
    if (!attempt) {
      qs = questions;
      const info = db.prepare('INSERT INTO attempts (user_id, module_id, question_ids, pass_mark) VALUES (?, ?, ?, ?)')
        .run(req.user.id, m.id, JSON.stringify(qs.map((x) => x.id)), passMarkFor(m, s));
      attempt = { id: info.lastInsertRowid };
    }
    res.render('quiz', { title: `${m.title} — quiz`, m, questions: qs, attemptId: attempt.id, passMark: passMarkFor(m, s) });
  });

  app.post('/modules/:id/quiz', requireLogin, (req, res) => {
    const m = getModuleOr404(req, res); if (!m) return;
    const attempt = db.prepare('SELECT * FROM attempts WHERE id = ? AND user_id = ? AND module_id = ?').get(req.body.attempt_id, req.user.id, m.id);
    if (!attempt) return res.status(400).render('error', { title: 'Quiz not found', message: 'This quiz attempt could not be found. Please start the quiz again.' });
    if (attempt.submitted_at) return res.redirect(`/attempts/${attempt.id}`);
    const ids = parseJSON(attempt.question_ids, []);
    const byId = Object.fromEntries(db.prepare(`SELECT * FROM questions WHERE module_id = ?`).all(m.id).map((x) => [x.id, hydrateQ(x)]));
    const qs = ids.map((id) => byId[id]).filter(Boolean);
    const responses = {};
    for (const x of qs) {
      const v = req.body[`q_${x.id}`];
      if (v !== undefined) responses[x.id] = String(v).slice(0, 4000);
    }
    const result = scoreAttempt(qs, responses, attempt.pass_mark);
    db.prepare(`UPDATE attempts SET submitted_at = datetime('now'), answers = ?, correct = ?, total = ?, score = ?, passed = ? WHERE id = ?`)
      .run(JSON.stringify(result.detail), result.correct, result.total, result.score, result.passed ? 1 : 0, attempt.id);
    res.redirect(`/attempts/${attempt.id}`);
  });

  app.get('/attempts/:id', requireLogin, (req, res) => {
    const a = db.prepare('SELECT a.*, u.name user_name FROM attempts a JOIN users u ON u.id = a.user_id WHERE a.id = ?').get(req.params.id);
    if (!a || !a.submitted_at || (a.user_id !== req.user.id && req.user.role !== 'admin')) {
      return res.status(404).render('error', { title: 'Not found', message: 'That attempt does not exist.' });
    }
    const m = hydrate(q.module.get(a.module_id));
    const detail = parseJSON(a.answers, []);
    const byId = Object.fromEntries(db.prepare('SELECT * FROM questions WHERE module_id = ?').all(m.id).map((x) => [x.id, hydrateQ(x)]));
    const items = detail.map((d) => ({ ...d, q: byId[d.id] })).filter((d) => d.q);
    const s = settings();
    res.render('result', { title: 'Quiz result', a, m, items, showAnswers: s.show_answers === '1' || req.user.role === 'admin' });
  });

  app.get('/history', requireLogin, (req, res) => {
    const attempts = db.prepare(`SELECT a.*, m.title, m.chapter FROM attempts a JOIN modules m ON m.id = a.module_id
      WHERE a.user_id = ? AND a.submitted_at IS NOT NULL ORDER BY a.submitted_at DESC`).all(req.user.id);
    const certs = db.prepare(`SELECT c.*, m.title, u.name certifier FROM certifications c JOIN modules m ON m.id = c.module_id
      LEFT JOIN users u ON u.id = c.certified_by WHERE c.user_id = ? ORDER BY c.certified_at DESC`).all(req.user.id);
    res.render('history', { title: 'My results', attempts, certs, summary: userSummary(req.user.id) });
  });

  // ---------------------------------------------------------------- admin
  const admin = express.Router();
  admin.use(requireLogin, requireAdmin);

  admin.get('/', (req, res) => {
    const staff = db.prepare("SELECT COUNT(*) c FROM users WHERE role = 'staff' AND active = 1").get().c;
    const totals = db.prepare(`SELECT COUNT(*) attempts, AVG(score) avg, SUM(passed) passed FROM attempts WHERE submitted_at IS NOT NULL`).get();
    const perModule = db.prepare(`SELECT m.id, m.chapter, m.title, COUNT(a.id) attempts, AVG(a.score) avg,
        COUNT(DISTINCT CASE WHEN a.passed = 1 THEN a.user_id END) passers, COUNT(DISTINCT a.user_id) takers,
        (SELECT COUNT(*) FROM questions x WHERE x.module_id = m.id AND x.active = 1 AND x.type IN ('mcq','tf','numeric')) graded
      FROM modules m LEFT JOIN attempts a ON a.module_id = m.id AND a.submitted_at IS NOT NULL
      WHERE m.active = 1 GROUP BY m.id ORDER BY m.chapter`).all();
    const recent = db.prepare(`SELECT a.*, u.name, m.title FROM attempts a JOIN users u ON u.id = a.user_id JOIN modules m ON m.id = a.module_id
      WHERE a.submitted_at IS NOT NULL ORDER BY a.submitted_at DESC LIMIT 10`).all();
    const qcount = db.prepare('SELECT COUNT(*) c FROM questions WHERE active = 1').get().c;
    res.render('admin/dashboard', { title: 'Admin dashboard', staff, totals, perModule, recent, qcount, modCount: q.activeModules.all().length });
  });

  // users
  admin.get('/users', (req, res) => {
    const term = String(req.query.q || '').trim();
    const like = `%${term}%`;
    const users = db.prepare(`SELECT u.*, (SELECT COUNT(*) FROM attempts a WHERE a.user_id = u.id AND a.submitted_at IS NOT NULL) attempts,
        (SELECT COUNT(DISTINCT module_id) FROM attempts a WHERE a.user_id = u.id AND a.passed = 1) passed
      FROM users u WHERE (? = '' OR u.name LIKE ? OR u.email LIKE ? OR IFNULL(u.employee_id,'') LIKE ? OR IFNULL(u.designation,'') LIKE ?)
      ORDER BY u.active DESC, u.role, u.name`).all(term, like, like, like, like);
    res.render('admin/users', { title: 'Users', users, term, designations: DESIGNATIONS });
  });

  function userFromBody(b) {
    return {
      name: String(b.name || '').trim().slice(0, 120),
      email: String(b.email || '').trim().toLowerCase().slice(0, 160),
      employee_id: String(b.employee_id || '').trim().slice(0, 40) || null,
      designation: String(b.designation || '').trim().slice(0, 60) || null,
      department: String(b.department || '').trim().slice(0, 80) || null,
      role: b.role === 'admin' ? 'admin' : 'staff',
    };
  }
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  admin.post('/users', (req, res) => {
    const u = userFromBody(req.body);
    const password = String(req.body.password || '');
    if (!u.name || !EMAIL_RE.test(u.email)) { flash(req, 'error', 'Name and a valid email are required.'); return res.redirect('/admin/users'); }
    if (password.length < 8) { flash(req, 'error', 'Temporary password must be at least 8 characters.'); return res.redirect('/admin/users'); }
    if (q.userByEmail.get(u.email)) { flash(req, 'error', `A user with email ${u.email} already exists.`); return res.redirect('/admin/users'); }
    db.prepare(`INSERT INTO users (name, email, employee_id, designation, department, role, password_hash, must_change_password)
      VALUES (@name, @email, @employee_id, @designation, @department, @role, @hash, 1)`).run({ ...u, hash: bcrypt.hashSync(password, 10) });
    flash(req, 'success', `Created ${u.name}. They will be asked to change the temporary password at first sign-in.`);
    res.redirect('/admin/users');
  });

  admin.post('/users/import', (req, res) => {
    const password = String(req.body.password || '');
    if (password.length < 8) { flash(req, 'error', 'Temporary password must be at least 8 characters.'); return res.redirect('/admin/users'); }
    const hash = bcrypt.hashSync(password, 10);
    const rows = String(req.body.csv || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let created = 0; const skipped = [];
    const ins = db.prepare(`INSERT INTO users (name, email, employee_id, designation, department, role, password_hash, must_change_password)
      VALUES (@name, @email, @employee_id, @designation, @department, 'staff', @hash, 1)`);
    db.transaction(() => {
      for (const line of rows) {
        const [name, email, employee_id, designation, department] = line.split(',').map((x) => (x || '').trim());
        if (/^name$/i.test(name)) continue;
        const u = userFromBody({ name, email, employee_id, designation, department });
        if (!u.name || !EMAIL_RE.test(u.email) || q.userByEmail.get(u.email)) { skipped.push(email || name); continue; }
        ins.run({ ...u, hash }); created++;
      }
    })();
    flash(req, created ? 'success' : 'error', `Imported ${created} user(s).${skipped.length ? ` Skipped ${skipped.length} (invalid or duplicate): ${skipped.slice(0, 8).join(', ')}` : ''}`);
    res.redirect('/admin/users');
  });

  admin.get('/users/:uid', (req, res) => {
    const u = q.userById.get(req.params.uid);
    if (!u) return res.status(404).render('error', { title: 'Not found', message: 'User not found.' });
    const summary = userSummary(u.id);
    const attempts = db.prepare(`SELECT a.*, m.title, m.chapter FROM attempts a JOIN modules m ON m.id = a.module_id
      WHERE a.user_id = ? AND a.submitted_at IS NOT NULL ORDER BY a.submitted_at DESC`).all(u.id);
    res.render('admin/user', { title: u.name, u, summary, attempts, designations: DESIGNATIONS });
  });

  admin.post('/users/:uid', (req, res) => {
    const target = q.userById.get(req.params.uid);
    if (!target) return res.redirect('/admin/users');
    const u = userFromBody(req.body);
    const active = req.body.active === '1' ? 1 : 0;
    if (!u.name || !EMAIL_RE.test(u.email)) { flash(req, 'error', 'Name and a valid email are required.'); return res.redirect(`/admin/users/${target.id}`); }
    const clash = q.userByEmail.get(u.email);
    if (clash && clash.id !== target.id) { flash(req, 'error', 'Another user already has that email.'); return res.redirect(`/admin/users/${target.id}`); }
    if (target.id === req.user.id && (u.role !== 'admin' || !active)) { flash(req, 'error', 'You cannot remove your own admin access or deactivate yourself.'); return res.redirect(`/admin/users/${target.id}`); }
    db.prepare(`UPDATE users SET name=@name, email=@email, employee_id=@employee_id, designation=@designation, department=@department, role=@role, active=@active WHERE id=@id`)
      .run({ ...u, active, id: target.id });
    flash(req, 'success', 'User updated.');
    res.redirect(`/admin/users/${target.id}`);
  });

  admin.post('/users/:uid/password', (req, res) => {
    const pw = String(req.body.password || '');
    if (pw.length < 8) { flash(req, 'error', 'Temporary password must be at least 8 characters.'); return res.redirect(`/admin/users/${req.params.uid}`); }
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(bcrypt.hashSync(pw, 10), req.params.uid);
    flash(req, 'success', 'Temporary password set. The user must change it at next sign-in.');
    res.redirect(`/admin/users/${req.params.uid}`);
  });

  admin.post('/users/:uid/reset-attempts', (req, res) => {
    const mid = String(req.body.module_id || '');
    const r = db.prepare('DELETE FROM attempts WHERE user_id = ? AND module_id = ?').run(req.params.uid, mid);
    flash(req, 'success', `Removed ${r.changes} attempt(s) for this module.`);
    res.redirect(`/admin/users/${req.params.uid}`);
  });

  // competence checklist certification
  admin.get('/users/:uid/certify/:id', (req, res) => {
    const u = q.userById.get(req.params.uid);
    const m = getModuleOr404(req, res, true); if (!m || !u) return;
    const last = db.prepare('SELECT * FROM certifications WHERE user_id = ? AND module_id = ? ORDER BY id DESC LIMIT 1').get(u.id, m.id);
    res.render('admin/certify', { title: `Certify — ${m.title}`, u, m, last: last ? { ...last, items: parseJSON(last.items, []) } : null });
  });
  admin.post('/users/:uid/certify/:id', (req, res) => {
    const u = q.userById.get(req.params.uid);
    const m = getModuleOr404(req, res, true); if (!m || !u) return;
    const items = m.checklist.map((text, i) => ({ text, met: req.body[`item_${i}`] === 'yes' ? 'yes' : req.body[`item_${i}`] === 'no' ? 'no' : null }));
    const result = items.length && items.every((x) => x.met === 'yes') ? 'competent' : 'not_yet';
    db.prepare('INSERT INTO certifications (user_id, module_id, items, result, comments, certified_by) VALUES (?, ?, ?, ?, ?, ?)')
      .run(u.id, m.id, JSON.stringify(items), result, String(req.body.comments || '').slice(0, 2000) || null, req.user.id);
    flash(req, 'success', `Checklist saved: ${result === 'competent' ? 'Competent' : 'Not yet competent'}.`);
    res.redirect(`/admin/users/${u.id}`);
  });

  // modules & questions
  admin.get('/modules', (req, res) => {
    const graded = Object.fromEntries(q.gradedCount.all().map((r) => [r.module_id, r.c]));
    const counts = Object.fromEntries(db.prepare('SELECT module_id, COUNT(*) c FROM questions GROUP BY module_id').all().map((r) => [r.module_id, r.c]));
    const modules = q.allModules.all().map((m) => ({ ...hydrate(m), graded: graded[m.id] || 0, qtotal: counts[m.id] || 0 }));
    res.render('admin/modules', { title: 'Modules', modules });
  });
  admin.post('/modules/:id', (req, res) => {
    const m = q.module.get(req.params.id); if (!m) return res.redirect('/admin/modules');
    const pm = req.body.pass_mark === '' || req.body.pass_mark === undefined ? null : Math.min(100, Math.max(0, parseInt(req.body.pass_mark, 10) || 0));
    const title = String(req.body.title || m.title).trim().slice(0, 200) || m.title;
    db.prepare('UPDATE modules SET title = ?, pass_mark = ?, active = ? WHERE id = ?').run(title, pm, req.body.active === '1' ? 1 : 0, m.id);
    flash(req, 'success', `Saved “${title}”.`);
    res.redirect(req.body.back || '/admin/modules');
  });
  admin.post('/modules-import', (req, res) => {
    const r = importContent(db);
    flash(req, 'success', `Content refreshed from the source file: ${r.modules} modules, ${r.questions} source questions. Custom questions and admin settings were kept.`);
    res.redirect('/admin/modules');
  });

  admin.get('/modules/:id/questions', (req, res) => {
    const m = getModuleOr404(req, res, true); if (!m) return;
    const questions = db.prepare('SELECT * FROM questions WHERE module_id = ? ORDER BY custom, number, id').all(m.id).map(hydrateQ);
    res.render('admin/questions', { title: `Questions — ${m.title}`, m, questions });
  });

  function questionFromBody(b) {
    const type = ['mcq', 'tf', 'numeric', 'short'].includes(b.type) ? b.type : 'mcq';
    const out = {
      type, stem: String(b.stem || '').trim(), context: String(b.context || '').trim() || null,
      explanation: String(b.explanation || '').trim() || null, options: null, answer: '', value: null, unit: null,
    };
    if (type === 'mcq') {
      const opts = [];
      'abcdef'.split('').forEach((k) => { const t = String(b[`opt_${k}`] || '').trim(); if (t) opts.push({ key: k, text: t }); });
      out.options = opts;
      out.answer = String(b.answer || '').trim().toLowerCase();
      if (opts.length < 2 || !opts.some((o) => o.key === out.answer)) return { error: 'Multiple-choice questions need at least two options and a correct option that exists.' };
    } else if (type === 'tf') {
      out.options = [{ key: 'true', text: 'True' }, { key: 'false', text: 'False' }];
      out.answer = String(b.answer || '').trim().toLowerCase();
      if (!['true', 'false'].includes(out.answer)) return { error: 'True/false questions need the answer “true” or “false”.' };
    } else if (type === 'numeric') {
      out.value = parseFloat(String(b.value || '').replace(/,/g, ''));
      out.unit = String(b.unit || '').trim() || null;
      if (Number.isNaN(out.value)) return { error: 'Numeric questions need a numeric answer value.' };
      out.answer = `${out.value}${out.unit ? ' ' + out.unit : ''}`;
    } else {
      out.answer = String(b.answer || '').trim();
      if (!out.answer) return { error: 'Short-answer questions need a model answer.' };
    }
    if (!out.stem) return { error: 'The question text is required.' };
    return { q: out };
  }

  admin.post('/modules/:id/questions', (req, res) => {
    const m = getModuleOr404(req, res, true); if (!m) return;
    const { q: x, error } = questionFromBody(req.body);
    if (error) { flash(req, 'error', error); return res.redirect(`/admin/modules/${m.id}/questions#add`); }
    const n = db.prepare('SELECT COALESCE(MAX(number), 0) + 1 n FROM questions WHERE module_id = ?').get(m.id).n;
    db.prepare(`INSERT INTO questions (id, module_id, number, type, context, stem, options, answer, value, unit, explanation, custom)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
      .run(`${m.id.slice(0, 4)}-c${crypto.randomBytes(4).toString('hex')}`, m.id, n, x.type, x.context, x.stem, x.options ? JSON.stringify(x.options) : null, x.answer, x.value, x.unit, x.explanation);
    flash(req, 'success', 'Question added.');
    res.redirect(`/admin/modules/${m.id}/questions`);
  });

  admin.get('/questions/:qid', (req, res) => {
    const x = db.prepare('SELECT * FROM questions WHERE id = ?').get(req.params.qid);
    if (!x) return res.status(404).render('error', { title: 'Not found', message: 'Question not found.' });
    const m = hydrate(q.module.get(x.module_id));
    res.render('admin/question_edit', { title: 'Edit question', m, x: hydrateQ(x) });
  });
  admin.post('/questions/:qid', (req, res) => {
    const x = db.prepare('SELECT * FROM questions WHERE id = ?').get(req.params.qid);
    if (!x) return res.redirect('/admin/modules');
    if (req.body.action === 'toggle') {
      db.prepare('UPDATE questions SET active = 1 - active WHERE id = ?').run(x.id);
      flash(req, 'success', x.active ? 'Question hidden from quizzes.' : 'Question restored to quizzes.');
      return res.redirect(`/admin/modules/${x.module_id}/questions`);
    }
    if (req.body.action === 'delete' && x.custom) {
      db.prepare('DELETE FROM questions WHERE id = ?').run(x.id);
      flash(req, 'success', 'Custom question deleted.');
      return res.redirect(`/admin/modules/${x.module_id}/questions`);
    }
    const { q: nq, error } = questionFromBody(req.body);
    if (error) { flash(req, 'error', error); return res.redirect(`/admin/questions/${x.id}`); }
    // editing a source question turns it into a custom one so a content refresh will not overwrite the edit
    db.prepare(`UPDATE questions SET type=?, context=?, stem=?, options=?, answer=?, value=?, unit=?, explanation=?, custom=1 WHERE id=?`)
      .run(nq.type, nq.context, nq.stem, nq.options ? JSON.stringify(nq.options) : null, nq.answer, nq.value, nq.unit, nq.explanation, x.id);
    flash(req, 'success', 'Question saved.');
    res.redirect(`/admin/modules/${x.module_id}/questions`);
  });

  // reports
  function reportMatrix() {
    const modules = q.activeModules.all().filter((m) => (q.gradedCount.all().find((r) => r.module_id === m.id) || {}).c);
    const users = db.prepare("SELECT * FROM users WHERE role = 'staff' AND active = 1 ORDER BY name").all();
    const rows = users.map((u) => {
      const sum = userSummary(u.id);
      const by = Object.fromEntries(sum.modules.map((x) => [x.id, x]));
      return { u, sum, cells: modules.map((m) => by[m.id]) };
    });
    return { modules, rows };
  }
  admin.get('/reports', (req, res) => {
    res.render('admin/reports', { title: 'Reports', ...reportMatrix() });
  });
  admin.get('/reports.csv', (req, res) => {
    const { modules, rows } = reportMatrix();
    const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const head = ['Name', 'Email', 'Employee ID', 'Designation', 'Department', 'Overall score %', 'Modules passed', 'Completion %',
      ...modules.map((m) => `Ch${m.chapter} ${m.title} (best %)`)];
    const lines = [head.map(esc).join(',')];
    for (const r of rows) {
      lines.push([r.u.name, r.u.email, r.u.employee_id, r.u.designation, r.u.department, r.sum.overall, `${r.sum.passedCount}/${r.sum.quizCount}`, r.sum.completion,
        ...r.cells.map((c) => (c && c.best !== null ? c.best : ''))].map(esc).join(','));
    }
    lines.push('', esc(`${CREDIT.brand}`));
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="competency-report-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send('﻿' + lines.join('\r\n'));
  });

  admin.get('/settings', (req, res) => res.render('admin/settings', { title: 'Settings' }));
  admin.post('/settings', (req, res) => {
    const b = req.body;
    const clampInt = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isNaN(n) ? d : Math.min(hi, Math.max(lo, n)); };
    setSetting(db, 'pass_mark', clampInt(b.pass_mark, 0, 100, 75));
    setSetting(db, 'questions_per_quiz', clampInt(b.questions_per_quiz, 0, 200, 0));
    setSetting(db, 'max_attempts', clampInt(b.max_attempts, 0, 50, 0));
    setSetting(db, 'shuffle_questions', b.shuffle_questions === '1' ? '1' : '0');
    setSetting(db, 'show_answers', b.show_answers === '1' ? '1' : '0');
    setSetting(db, 'facility_name', String(b.facility_name || '').trim().slice(0, 120) || 'our facility');
    setSetting(db, 'app_name', String(b.app_name || '').trim().slice(0, 80) || 'ASHP Competency Academy');
    flash(req, 'success', 'Settings saved.');
    res.redirect('/admin/settings');
  });

  app.use('/admin', admin);

  app.get('/healthz', (req, res) => res.json({ ok: true }));
  app.use((req, res) => res.status(404).render('error', { title: 'Not found', message: 'The page you asked for does not exist.' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).render('error', { title: 'Something went wrong', message: 'An unexpected error occurred. Please try again.' });
  });

  return app;
}

module.exports = { createApp, CREDIT, richText };
