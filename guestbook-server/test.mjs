// Run from the project folder:  node --test guestbook-server/test.mjs   (Node 22.13 or newer)
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from './worker.js';
import { testEnv } from './mock.mjs';

const SITE = 'https://andrejskocins.github.io';
const HOUR = 3600000;
const T0 = Date.UTC(2030, 0, 1, 12, 0, 0);
mock.timers.enable({ apis: ['Date'], now: T0 });

async function call(env, method, path, { body, raw, origin = SITE, ip = '203.0.113.7', auth, type = 'application/json' } = {}) {
  const headers = { 'CF-Connecting-IP': ip };
  if (origin) headers.Origin = origin;
  if (auth) headers.Authorization = auth;
  const payload = raw ?? (body === undefined ? undefined : JSON.stringify(body));
  if (payload !== undefined && type) headers['Content-Type'] = type;
  const res = await worker.fetch(new Request('https://gb.test' + path, { method, headers, body: payload }), env);
  const text = await res.text();
  return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : null };
}
const admin = (env, method, path, token = env.ADMIN_TOKEN) => call(env, method, path, { origin: null, auth: 'Bearer ' + token });
async function post(env, fields = {}, opts = {}) {
  const { json } = await call(env, 'GET', '/entries');
  mock.timers.setTime(Date.now() + (opts.wait ?? 5000));
  return call(env, 'POST', '/entries', { body: { name: 'Test', message: 'Hello', avatar: 'cat', token: json.token, trap: '', ...fields }, ...opts });
}
const count = (env, t) => env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;

test('an entry is held, then approved, then deleted', async () => {
  const env = testEnv();
  const r = await post(env, { name: '  Ann \n Lee ', message: "Robert'); DROP TABLE entries;--\r\n\r\n\r\n\r\nend" });
  assert.equal(r.status, 201);
  assert.deepEqual(r.json, { status: 'pending' });
  assert.deepEqual((await call(env, 'GET', '/entries')).json.entries, []);
  const [e] = (await admin(env, 'GET', '/admin/entries')).json.entries;
  assert.equal(e.name, 'Ann Lee');
  assert.equal(e.message, "Robert'); DROP TABLE entries;--\n\nend");
  assert.equal((await admin(env, 'POST', `/admin/entries/${e.id}/approve`)).status, 200);
  const pub = (await call(env, 'GET', '/entries')).json.entries;
  assert.deepEqual(Object.keys(pub[0]).sort(), ['avatar', 'created_at', 'id', 'message', 'name']);
  assert.equal((await admin(env, 'DELETE', `/admin/entries/${e.id}`)).status, 200);
  assert.equal((await admin(env, 'DELETE', `/admin/entries/${e.id}`)).status, 404);
  assert.equal(count(env, 'entries'), 0);
});

test('AUTO_APPROVE must be exactly "true"', async () => {
  assert.equal((await post(testEnv({ AUTO_APPROVE: 'true' }))).json.status, 'approved');
  assert.equal((await post(testEnv({ AUTO_APPROVE: undefined }))).json.status, 'pending');
});

test('validation', async () => {
  const env = testEnv();
  const bad = async (fields, code, field) => {
    const r = await post(env, fields);
    assert.equal(r.status, 400, JSON.stringify(fields).slice(0, 80));
    assert.equal(r.json.error.code, code);
    if (field) assert.equal(r.json.error.field, field);
  };
  await bad({ message: ' \u200b\n ' }, 'invalid', 'message');
  await bad({ message: 'x'.repeat(501) }, 'invalid', 'message');
  await bad({ message: 42 }, 'invalid', 'message');
  await bad({ name: 'x'.repeat(41) }, 'invalid', 'name');
  await bad({ name: { a: 1 } }, 'invalid', 'name');
  await bad({ avatar: 'nope' }, 'invalid', 'avatar');
  await bad({ avatar: ['cat'] }, 'invalid', 'avatar');
  await bad({ name: 'buy.example.com' }, 'links', 'name');
  await bad({ message: 'https://a.example www.b.example' }, 'links', 'message');
  await bad({ trap: 'filled' }, 'spam');
  assert.equal(count(env, 'entries') + count(env, 'rate_limits'), 0, 'rejected entries store nothing');
  const ok = await post(env, { name: '', avatar: null, message: 'one link https://www.example.com ' + 'x'.repeat(400) });
  assert.equal(ok.status, 201);
  assert.equal((await admin(env, 'GET', '/admin/entries')).json.entries[0].name, 'Anonymous surfer');
});

test('JSON only, with a size cap', async () => {
  const env = testEnv();
  assert.equal((await call(env, 'POST', '/entries', { raw: 'a=1', type: 'application/x-www-form-urlencoded' })).status, 415);
  assert.equal((await call(env, 'POST', '/entries', { raw: '{oops' })).status, 400);
  assert.equal((await call(env, 'POST', '/entries', { raw: '[]' })).status, 400);
  assert.equal((await call(env, 'POST', '/entries', { raw: 'null' })).status, 400);
  assert.equal((await call(env, 'POST', '/entries', { raw: JSON.stringify({ message: 'x'.repeat(9000) }) })).status, 413);
});

test('form token: minimum time, expiry and tampering', async () => {
  const env = testEnv();
  assert.equal((await post(env, {}, { wait: 2999 })).json.error.code, 'too_fast');
  assert.equal((await post(env, {}, { wait: 24 * HOUR + 1 })).json.error.code, 'form_expired');
  const { token } = (await call(env, 'GET', '/entries')).json;
  const forged = `${Date.now() - 60000}.${token.split('.')[1]}`;
  for (const t of [undefined, '', 5, 'x', forged, token + '.x']) assert.equal((await post(env, { token: t })).json.error.code, 'form_expired');
  assert.equal(count(env, 'entries'), 0);
});

test('rate limit: three an hour, hashed, expiring', async () => {
  const env = testEnv();
  mock.timers.setTime(T0 + 1000 * HOUR);
  for (let i = 0; i < 3; i++) assert.equal((await post(env)).status, 201);
  const r = await post(env);
  assert.equal(r.status, 429);
  assert.ok(r.json.error.retryMinutes > 0 && r.json.error.retryMinutes <= 60);
  assert.equal((await post(env, {}, { ip: '203.0.113.8' })).status, 201, 'other visitors are not affected');
  const rows = env.DB.raw.prepare('SELECT * FROM rate_limits').all();
  assert.ok(rows.every((x) => /^[0-9a-f]{64}$/.test(x.ip_hash)));
  assert.ok(!JSON.stringify(rows).includes('203.0'));
  mock.timers.setTime(Date.now() + HOUR);
  await worker.scheduled({}, env);
  assert.equal(count(env, 'rate_limits'), 0);
  assert.equal((await post(env)).status, 201);
});

test('one IPv6 /64 shares a limit', async () => {
  const env = testEnv();
  mock.timers.setTime(T0 + 2000 * HOUR);
  for (const ip of ['2001:db8:1:2::1', '2001:db8:1:2:aaaa::2', '2001:0db8:0001:0002:0:0:0:3']) assert.equal((await post(env, {}, { ip })).status, 201);
  assert.equal((await post(env, {}, { ip: '2001:db8:1:2:ffff::9' })).status, 429);
  assert.equal((await post(env, {}, { ip: '2001:db8:1:3::1' })).status, 201);
});

test('the approval queue has a cap', async () => {
  const env = testEnv();
  const add = env.DB.raw.prepare("INSERT INTO entries (name, message, created_at) VALUES ('a', 'b', 1)");
  for (let i = 0; i < 300; i++) add.run();
  assert.equal((await post(env)).json.error.code, 'queue_full');
  assert.equal(count(env, 'entries'), 300);
});

test('CORS allow-list', async () => {
  const env = testEnv();
  for (const origin of [SITE, 'http://localhost:8765']) {
    const pre = await call(env, 'OPTIONS', '/entries', { origin });
    assert.equal(pre.status, 204);
    assert.equal(pre.headers.get('Access-Control-Allow-Origin'), origin);
    assert.match(pre.headers.get('Access-Control-Allow-Headers'), /Content-Type/);
    const get = await call(env, 'GET', '/entries', { origin });
    assert.equal(get.headers.get('Access-Control-Allow-Origin'), origin);
    assert.equal(get.headers.get('Vary'), 'Origin');
  }
  for (const origin of ['https://evil.example', SITE + '.evil.example', 'http://andrejskocins.github.io', 'http://localhost:9999', 'null']) {
    for (const method of ['OPTIONS', 'GET', 'POST']) {
      const r = await call(env, method, '/entries', { origin });
      assert.equal(r.status, 403);
      assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
    }
  }
  assert.equal((await post(env, {}, { origin: null })).status, 403, 'posting needs an allowed origin');
  const bad = await call(env, 'GET', '/entries?limit=x');
  assert.equal(bad.status, 400);
  assert.equal(bad.headers.get('Access-Control-Allow-Origin'), SITE, 'errors stay readable by the site');
});

test('admin auth', async () => {
  const env = testEnv();
  await post(env);
  for (const [m, p] of [['GET', '/admin/entries'], ['POST', '/admin/entries/1/approve'], ['DELETE', '/admin/entries/1']]) {
    assert.equal((await call(env, m, p, { origin: null })).status, 401);
    assert.equal((await admin(env, m, p, 'wrong')).status, 401);
    assert.equal((await admin(env, m, p, env.ADMIN_TOKEN + 'x')).status, 401);
    assert.equal((await call(env, m, p, { auth: 'Bearer ' + env.ADMIN_TOKEN })).status, 403, 'never from a web page');
  }
  assert.equal(count(env, 'entries'), 1);
  for (const ADMIN_TOKEN of [undefined, '', 'short']) assert.equal((await admin(testEnv({ ADMIN_TOKEN }), 'GET', '/admin/entries')).status, 503);
  assert.equal((await call(testEnv({ HASH_SECRET: undefined }), 'GET', '/entries')).status, 503);
  assert.equal((await admin(env, 'GET', '/admin/entries?status=all')).status, 400);
  assert.equal((await admin(env, 'DELETE', '/admin/entries/1%20OR%201=1')).status, 404);
});

test('pagination', async () => {
  const env = testEnv();
  const add = env.DB.raw.prepare('INSERT INTO entries (name, message, approved, created_at) VALUES (?, ?, ?, ?)');
  for (let i = 1; i <= 60; i++) add.run('n' + i, 'm', i % 5 ? 1 : 0, i);
  const seen = [];
  let before = '';
  let pages = 0;
  do {
    const { json } = await call(env, 'GET', '/entries?limit=10' + before);
    seen.push(...json.entries.map((e) => e.id));
    before = json.next ? '&before=' + json.next : '';
    pages++;
  } while (before);
  assert.equal(pages, 5);
  assert.equal(seen.length, 48);
  assert.ok(seen.every((id, i) => id % 5 && (i === 0 || id < seen[i - 1])));
  assert.equal((await call(env, 'GET', '/entries')).json.entries.length, 10);
  assert.equal((await call(env, 'GET', '/entries?limit=9999')).json.entries.length, 48);
  for (const q of ['limit=0', 'limit=-1', 'before=abc', 'before=1;DROP']) assert.equal((await call(env, 'GET', '/entries?' + q)).status, 400);
});

test('unknown routes and database failures answer in JSON', async () => {
  const env = testEnv();
  assert.equal((await call(env, 'GET', '/')).status, 404);
  assert.equal((await call(env, 'PUT', '/entries', { body: {} })).status, 405);
  const err = mock.method(console, 'error', () => {});
  const r = await call(testEnv({ DB: { prepare() { throw new Error('secret detail'); } } }), 'GET', '/entries');
  err.mock.restore();
  assert.equal(r.status, 500);
  assert.ok(!JSON.stringify(r.json).includes('secret detail'));
});

test('the page and the worker agree on avatars and lengths', () => {
  const page = readFileSync(new URL('../apps/guestbook.js', import.meta.url), 'utf8');
  const src = readFileSync(new URL('./worker.js', import.meta.url), 'utf8');
  const ids = [...page.matchAll(/^    \{ id: '([a-z]+)', label:/gm)].map((m) => m[1]);
  assert.deepEqual(ids, [...src.match(/AVATARS = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]));
  for (const k of ['MAX_NAME', 'MAX_MESSAGE', 'MIN_FILL_MS']) {
    const get = (s) => s.match(new RegExp(`const ${k} = (\\d+)`))[1];
    assert.equal(get(page), get(src));
  }
});
