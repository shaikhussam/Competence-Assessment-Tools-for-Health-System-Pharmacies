'use strict';
const session = require('express-session');

/** Minimal SQLite-backed session store so logins survive restarts. */
class SqliteStore extends session.Store {
  constructor(db, ttlMs = 8 * 3600 * 1000) {
    super();
    this.db = db;
    this.ttl = ttlMs;
    this.getQ = db.prepare('SELECT sess FROM sessions WHERE sid = ? AND expires > ?');
    this.setQ = db.prepare(`INSERT INTO sessions (sid, sess, expires) VALUES (?, ?, ?)
      ON CONFLICT(sid) DO UPDATE SET sess = excluded.sess, expires = excluded.expires`);
    this.delQ = db.prepare('DELETE FROM sessions WHERE sid = ?');
    this.touchQ = db.prepare('UPDATE sessions SET expires = ? WHERE sid = ?');
    this.purgeQ = db.prepare('DELETE FROM sessions WHERE expires <= ?');
    this.timer = setInterval(() => this.purgeQ.run(Date.now()), 15 * 60 * 1000);
    this.timer.unref();
  }
  expiry(sess) {
    const e = sess && sess.cookie && sess.cookie.expires;
    return e ? new Date(e).getTime() : Date.now() + this.ttl;
  }
  get(sid, cb) {
    try {
      const row = this.getQ.get(sid, Date.now());
      cb(null, row ? JSON.parse(row.sess) : null);
    } catch (e) { cb(e); }
  }
  set(sid, sess, cb) {
    try { this.setQ.run(sid, JSON.stringify(sess), this.expiry(sess)); cb && cb(null); } catch (e) { cb && cb(e); }
  }
  destroy(sid, cb) {
    try { this.delQ.run(sid); cb && cb(null); } catch (e) { cb && cb(e); }
  }
  touch(sid, sess, cb) {
    try { this.touchQ.run(this.expiry(sess), sid); cb && cb(null); } catch (e) { cb && cb(e); }
  }
}

module.exports = SqliteStore;
