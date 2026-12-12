'use strict';
const test = require('node:test');
const assert = require('node:assert');
const db = require('../src/db');
const { createApp } = require('../src/app');

function cookieJar() {
  let cookie = '';
  return {
    async req(base, path, opts = {}) {
      const res = await fetch(base + path, { redirect: 'manual', ...opts, headers: { ...(opts.headers || {}), cookie } });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return res;
    },
  };
}
const csrfOf = (html) => (html.match(/name="_csrf" value="([^"]+)"/) || [])[1];
const form = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });

test('content, login, quiz scoring and admin access end to end', async (t) => {
  const conn = db.open(':memory:');
  const imported = db.importContent(conn);
  assert.ok(imported.modules >= 30, 'modules imported');
  assert.ok(imported.questions >= 400, 'questions imported');
  db.ensureAdmin(conn, { email: 'admin@test.local', password: 'AdminPass1' });
  const server = createApp(conn, { sessionSecret: 'test', secureCookies: false }).listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  // anonymous is redirected to login
  const anon = await fetch(base + '/dashboard', { redirect: 'manual' });
  assert.strictEqual(anon.status, 302);

  // admin signs in and creates a staff user
  const a = cookieJar();
  let html = await (await a.req(base, '/login')).text();
  let res = await a.req(base, '/login', form({ _csrf: csrfOf(html), email: 'admin@test.local', password: 'AdminPass1' }));
  assert.strictEqual(res.headers.get('location'), '/admin');
  html = await (await a.req(base, '/admin/users')).text();
  res = await a.req(base, '/admin/users', form({ _csrf: csrfOf(html), name: 'Test Staff', email: 'staff@test.local', password: 'TempPass1', role: 'staff' }));
  assert.strictEqual(res.status, 302);

  // bad CSRF is rejected
  res = await a.req(base, '/admin/settings', form({ _csrf: 'nope', pass_mark: '10' }));
  assert.strictEqual(res.status, 403);

  // staff signs in, must change password
  const s = cookieJar();
  html = await (await s.req(base, '/login')).text();
  res = await s.req(base, '/login', form({ _csrf: csrfOf(html), email: 'staff@test.local', password: 'TempPass1' }));
  res = await s.req(base, '/dashboard');
  assert.strictEqual(res.headers.get('location'), '/profile/password');
  html = await (await s.req(base, '/profile/password')).text();
  res = await s.req(base, '/profile/password', form({ _csrf: csrfOf(html), current: 'TempPass1', password: 'StaffPass1', confirm: 'StaffPass1' }));
  assert.strictEqual(res.status, 302);

  // staff cannot open admin
  assert.strictEqual((await s.req(base, '/admin')).status, 403);

  // take the Confidentiality quiz with every answer correct
  const mod = conn.prepare("SELECT id FROM modules WHERE chapter = 13").get();
  html = await (await s.req(base, `/modules/${mod.id}/quiz`)).text();
  const attemptId = html.match(/name="attempt_id" value="(\d+)"/)[1];
  const ids = [...new Set([...html.matchAll(/name="q_([^"]+)"/g)].map((m) => m[1]))];
  const body = { _csrf: csrfOf(html), attempt_id: attemptId };
  for (const id of ids) {
    const qq = conn.prepare('SELECT * FROM questions WHERE id = ?').get(id);
    body[`q_${id}`] = qq.type === 'numeric' ? String(qq.value) : qq.answer;
  }
  res = await s.req(base, `/modules/${mod.id}/quiz`, form(body));
  assert.strictEqual(res.headers.get('location'), `/attempts/${attemptId}`);
  const att = conn.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
  assert.strictEqual(att.score, 100);
  assert.strictEqual(att.passed, 1);
  html = await (await s.req(base, `/attempts/${attemptId}`)).text();
  assert.match(html, /Passed/);
  assert.match(html, /AIONESOL \| Ask Your Pharmacist/);
  assert.doesNotMatch(html, /RPh/);

  // admin sees it in the CSV report
  const csv = await (await a.req(base, '/admin/reports.csv')).text();
  assert.match(csv, /Test Staff/);
  assert.match(csv, /100/);
});
