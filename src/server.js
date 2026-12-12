'use strict';
const path = require('path');
const db = require('./db');
const { createApp } = require('./app');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const conn = db.open(path.join(DATA_DIR, 'ashp-lms.sqlite'));

const modCount = conn.prepare('SELECT COUNT(*) c FROM modules').get().c;
if (modCount === 0 || process.env.REIMPORT_CONTENT === '1') {
  const r = db.importContent(conn);
  console.log(`Imported ${r.modules} modules and ${r.questions} questions from content/modules.json`);
}
const created = db.ensureAdmin(conn, {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
  name: process.env.ADMIN_NAME,
});
if (created) {
  console.log(`Created first admin account: ${created.email}` +
    (created.defaultPassword ? ' (temporary password: ChangeMe!2026, change it at first sign-in)' : ''));
}
if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not set; sessions will be invalidated on every restart. Set it in production.');
}

const port = parseInt(process.env.PORT, 10) || 3000;
createApp(conn).listen(port, () => console.log(`ASHP Competency app listening on http://localhost:${port}`));
