'use strict';
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const CONTENT_FILE = path.join(__dirname, '..', 'content', 'modules.json');

const DEFAULT_SETTINGS = {
  pass_mark: '75',            // % required to pass a module quiz (book suggests e.g. 75%)
  questions_per_quiz: '0',    // 0 = all active auto-graded questions in the module
  shuffle_questions: '1',
  max_attempts: '0',          // 0 = unlimited
  show_answers: '1',          // show correct answers and explanations after submission
  facility_name: 'Tabba Heart Institute',
  app_name: 'ASHP Competency Academy',
};

function open(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      employee_id TEXT,
      designation TEXT,
      department TEXT,
      role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('staff','admin')),
      password_hash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login TEXT
    );
    CREATE TABLE IF NOT EXISTS modules (
      id TEXT PRIMARY KEY,
      chapter INTEGER NOT NULL,
      title TEXT NOT NULL,
      section TEXT,
      objectives TEXT NOT NULL DEFAULT '[]',
      slides TEXT NOT NULL DEFAULT '[]',
      checklist TEXT NOT NULL DEFAULT '[]',
      source TEXT NOT NULL DEFAULT '[]',
      pass_mark INTEGER,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      number INTEGER,
      type TEXT NOT NULL CHECK (type IN ('mcq','tf','numeric','short')),
      section TEXT,
      context TEXT,
      stem TEXT NOT NULL,
      options TEXT,
      answer TEXT NOT NULL,
      value REAL,
      unit TEXT,
      explanation TEXT,
      custom INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_questions_module ON questions(module_id);
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      question_ids TEXT NOT NULL,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      submitted_at TEXT,
      answers TEXT,
      correct INTEGER,
      total INTEGER,
      score REAL,
      pass_mark INTEGER,
      passed INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_attempts_user ON attempts(user_id, module_id);
    CREATE TABLE IF NOT EXISTS progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      last_slide INTEGER NOT NULL DEFAULT 0,
      max_slide INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, module_id)
    );
    CREATE TABLE IF NOT EXISTS certifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      items TEXT NOT NULL,
      result TEXT NOT NULL CHECK (result IN ('competent','not_yet')),
      comments TEXT,
      certified_by INTEGER REFERENCES users(id),
      certified_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, sess TEXT NOT NULL, expires INTEGER NOT NULL);
  `);
  const ins = db.prepare('INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) ins.run(k, v);
}

/** Load (or refresh) modules and source questions from content/modules.json.
 *  Keeps admin edits to module flags/pass marks and never touches custom questions. */
function importContent(db, file = CONTENT_FILE) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const upMod = db.prepare(`
    INSERT INTO modules (id, chapter, title, section, objectives, slides, checklist, source)
    VALUES (@id, @chapter, @title, @section, @objectives, @slides, @checklist, @source)
    ON CONFLICT(id) DO UPDATE SET chapter=excluded.chapter, title=excluded.title, section=excluded.section,
      objectives=excluded.objectives, slides=excluded.slides, checklist=excluded.checklist, source=excluded.source`);
  const upQ = db.prepare(`
    INSERT INTO questions (id, module_id, number, type, section, context, stem, options, answer, value, unit, explanation)
    VALUES (@id, @module_id, @number, @type, @section, @context, @stem, @options, @answer, @value, @unit, @explanation)
    ON CONFLICT(id) DO UPDATE SET number=excluded.number, type=excluded.type, section=excluded.section,
      context=excluded.context, stem=excluded.stem, options=excluded.options, answer=excluded.answer,
      value=excluded.value, unit=excluded.unit, explanation=excluded.explanation
    WHERE questions.custom = 0`);
  let mods = 0, qs = 0;
  db.transaction(() => {
    for (const m of data.modules) {
      upMod.run({
        id: m.id, chapter: m.chapter, title: m.title, section: m.section,
        objectives: JSON.stringify(m.objectives || []), slides: JSON.stringify(m.slides || []),
        checklist: JSON.stringify(m.checklist || []), source: JSON.stringify(m.source || []),
      });
      mods++;
      for (const q of m.questions || []) {
        upQ.run({
          id: q.id, module_id: m.id, number: q.number, type: q.type, section: q.section || null,
          context: q.context || null, stem: q.stem, options: q.options ? JSON.stringify(q.options) : null,
          answer: q.answer, value: q.value ?? null, unit: q.unit || null, explanation: q.explanation || null,
        });
        qs++;
      }
    }
  })();
  return { modules: mods, questions: qs };
}

function ensureAdmin(db, { email, password, name } = {}) {
  const count = db.prepare("SELECT COUNT(*) c FROM users WHERE role='admin'").get().c;
  if (count > 0) return null;
  const e = email || 'admin@pharmacy.local';
  const p = password || 'ChangeMe!2026';
  db.prepare(`INSERT INTO users (name, email, role, designation, password_hash, must_change_password)
              VALUES (?, ?, 'admin', 'Administrator', ?, ?)`)
    .run(name || 'Pharmacy Administrator', e, bcrypt.hashSync(p, 10), password ? 0 : 1);
  return { email: e, defaultPassword: !password };
}

function getSettings(db) {
  const out = {};
  for (const r of db.prepare('SELECT key, value FROM settings').all()) out[r.key] = r.value;
  return out;
}

function setSetting(db, key, value) {
  db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .run(key, String(value));
}

module.exports = { open, importContent, ensureAdmin, getSettings, setSetting, DEFAULT_SETTINGS };
