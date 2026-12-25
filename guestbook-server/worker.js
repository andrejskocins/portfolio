// Guestbook API: Cloudflare Worker + D1, no dependencies. Setup steps are in README.md.
//
//   GET    /entries?limit=10&before=ID          approved entries, newest first, plus a form token
//   POST   /entries                             {name, message, avatar, token, trap}
//   GET    /admin/entries?status=pending|approved&limit=&before=    (bearer ADMIN_TOKEN)
//   POST   /admin/entries/ID/approve                                (bearer ADMIN_TOKEN)
//   DELETE /admin/entries/ID                                        (bearer ADMIN_TOKEN)

// Keep in step with AVATARS in apps/guestbook.js (test.mjs checks this).
const AVATARS = ['cat', 'robot', 'ghost', 'alien', 'computer', 'floppy', 'mushroom', 'duck'];
const MAX_NAME = 40;
const MAX_MESSAGE = 500;
const MAX_LINKS = 1;
const MAX_BODY_BYTES = 8192;
const MAX_PENDING = 300;
const MIN_FILL_MS = 3000;
const MAX_FORM_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT = 3;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const DEFAULT_ORIGINS = 'https://andrejskocins.github.io';

class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message);
    this.status = status;
    this.body = { error: { code, message, ...extra } };
  }
}

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

// Hashing first gives equal lengths, so neither length nor content leaks through timing.
async function safeEqual(a, b) {
  const [x, y] = (await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))))).map((d) => new Uint8Array(d));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function requireSecret(env, name) {
  const v = env[name];
  if (typeof v !== 'string' || v.length < 32) throw new HttpError(503, 'not_configured', 'The guestbook is not set up yet.');
  return v;
}

/* ---------- validation ---------- */

function cleanText(value, field, multiline) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new HttpError(400, 'invalid', 'This must be text.', { field });
  let s = value.normalize('NFC').replace(/\r\n?|[\u2028\u2029]/g, '\n');
  // Control characters, zero-width spaces and text-direction overrides
  s = s.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, (c) => (c === '\t' ? ' ' : ''));
  s = multiline ? s.replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  return s.trim();
}

const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|info|biz|ru|cn|xyz|top|io|co|me|shop|site|online|club|link|lv|eu|app|dev|ly)\b/gi;
function countLinks(s) {
  // Count "https://www.example.com" once
  return s.split(/\s+/).filter((word) => word.match(LINK)).length;
}

function validateEntry(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'invalid', 'Send a JSON object.');
  if (body.trap !== undefined && body.trap !== '') throw new HttpError(400, 'spam', 'This entry looks like spam.');
  const name = cleanText(body.name, 'name', false) || 'Anonymous surfer';
  const message = cleanText(body.message, 'message', true);
  if (!message) throw new HttpError(400, 'invalid', 'Write a message first.', { field: 'message' });
  if (name.length > MAX_NAME) throw new HttpError(400, 'invalid', `Use ${MAX_NAME} characters or fewer.`, { field: 'name' });
  if (message.length > MAX_MESSAGE) throw new HttpError(400, 'invalid', `Use ${MAX_MESSAGE} characters or fewer.`, { field: 'message' });
  if (countLinks(name) > 0) throw new HttpError(400, 'links', 'Names cannot contain links.', { field: 'name' });
  if (countLinks(message) > MAX_LINKS) throw new HttpError(400, 'links', `Use ${MAX_LINKS} link at most.`, { field: 'message' });
  const avatar = body.avatar === undefined || body.avatar === null || body.avatar === '' ? null : body.avatar;
  if (avatar !== null && !AVATARS.includes(avatar)) throw new HttpError(400, 'invalid', 'Unknown picture.', { field: 'avatar' });
  return { name, message, avatar };
}

async function readJson(request) {
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new HttpError(415, 'json_only', 'Send application/json.');
  const tooBig = () => new HttpError(413, 'too_large', 'That is too long.');
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) throw tooBig();
  const chunks = [];
  let size = 0;
  if (request.body) {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) { await reader.cancel(); throw tooBig(); }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.byteLength; }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, 'invalid', 'That is not valid JSON.');
  }
}

/* ---------- spam protection ---------- */

// The start time is signed, so a script cannot simply claim it took its time.
async function makeFormToken(secret, now) {
  return `${now}.${await hmac(secret, `form:${now}`)}`;
}

async function checkFormToken(secret, token, now) {
  const [ts, sig, rest] = typeof token === 'string' && token.length < 100 ? token.split('.') : [];
  const good = /^\d{1,15}$/.test(ts || '') && sig && rest === undefined && (await safeEqual(sig, await hmac(secret, `form:${ts}`)));
  const age = now - Number(ts);
  if (!good || age < 0 || age > MAX_FORM_MS) throw new HttpError(400, 'form_expired', 'The form has expired. Try again.');
  if (age < MIN_FILL_MS) throw new HttpError(400, 'too_fast', 'That was very quick. Wait a few seconds and try again.');
}

// One home network usually owns a whole IPv6 /64, so count those together.
function networkOf(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return full.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

const purgeExpired = (env, now) => env.DB.prepare('DELETE FROM rate_limits WHERE expires_at <= ?').bind(now).run();

async function checkRate(env, secret, request, now) {
  await purgeExpired(env, now);
  const slot = Math.floor(now / RATE_WINDOW_MS);
  const expires = (slot + 1) * RATE_WINDOW_MS;
  const ip = networkOf(request.headers.get('CF-Connecting-IP') || 'unknown');
  const hash = await hmac(secret, `ip:${slot}:${ip}`);
  const row = await env.DB.prepare(
    'INSERT INTO rate_limits (ip_hash, hits, expires_at) VALUES (?, 1, ?) ON CONFLICT (ip_hash) DO UPDATE SET hits = hits + 1 RETURNING hits'
  ).bind(hash, expires).first();
  if (row.hits > RATE_LIMIT) {
    const minutes = Math.ceil((expires - now) / 60000);
    throw new HttpError(429, 'rate_limited', 'Too many entries. Try again later.', { retryMinutes: minutes });
  }
}

/* ---------- routes ---------- */

function pageParams(url, max, fallback) {
  const read = (key) => {
    const raw = url.searchParams.get(key);
    if (raw === null) return null;
    if (!/^[1-9]\d{0,14}$/.test(raw)) throw new HttpError(400, 'invalid', `Bad ${key}.`);
    return Number(raw);
  };
  return { limit: Math.min(read('limit') ?? fallback, max), before: read('before') ?? Number.MAX_SAFE_INTEGER };
}

async function listEntries(env, url, approved, max, fallback) {
  const { limit, before } = pageParams(url, max, fallback);
  const { results } = await env.DB.prepare(
    'SELECT id, name, message, avatar, created_at FROM entries WHERE approved = ? AND id < ? ORDER BY id DESC LIMIT ?'
  ).bind(approved, before, limit + 1).all();
  const entries = results.slice(0, limit);
  return { entries, next: results.length > limit ? entries[entries.length - 1].id : null };
}

async function createEntry(request, env, now) {
  const secret = requireSecret(env, 'HASH_SECRET');
  const body = await readJson(request);
  const { name, message, avatar } = validateEntry(body);
  await checkFormToken(secret, body.token, now);
  await checkRate(env, secret, request, now);
  const approved = env.AUTO_APPROVE === 'true' ? 1 : 0;
  // The cap stops a flood from filling the free database while nobody is looking.
  const row = await env.DB.prepare(
    'INSERT INTO entries (name, message, avatar, approved, created_at) SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM entries WHERE approved = 0) < ? RETURNING id'
  ).bind(name, message, avatar, approved, now, MAX_PENDING).first();
  if (!row) throw new HttpError(503, 'queue_full', 'Too many entries are waiting for approval. Try again another day.');
  return [201, { status: approved ? 'approved' : 'pending' }];
}

async function requireAdmin(request, env) {
  const expected = requireSecret(env, 'ADMIN_TOKEN');
  const m = /^Bearer (\S{1,512})$/i.exec(request.headers.get('Authorization') || '');
  if (!(await safeEqual(m ? m[1] : '', expected))) throw new HttpError(401, 'unauthorized', 'Wrong or missing token.');
}

async function admin(request, env, url, path) {
  await requireAdmin(request, env);
  if (path === '/admin/entries' && request.method === 'GET') {
    const status = url.searchParams.get('status') || 'pending';
    if (status !== 'pending' && status !== 'approved') throw new HttpError(400, 'invalid', 'Status is pending or approved.');
    return [200, await listEntries(env, url, status === 'approved' ? 1 : 0, 100, 50)];
  }
  const m = /^\/admin\/entries\/([1-9]\d{0,14})(\/approve)?$/.exec(path);
  if (m && request.method === (m[2] ? 'POST' : 'DELETE')) {
    const id = Number(m[1]);
    const sql = m[2] ? 'UPDATE entries SET approved = 1 WHERE id = ? RETURNING id' : 'DELETE FROM entries WHERE id = ? RETURNING id';
    const row = await env.DB.prepare(sql).bind(id).first();
    if (!row) throw new HttpError(404, 'not_found', 'No entry with that id.');
    return [200, { id, status: m[2] ? 'approved' : 'deleted' }];
  }
  throw new HttpError(404, 'not_found', 'Not found.');
}

async function route(request, env, url, path, origin, now) {
  if (path.startsWith('/admin/')) return admin(request, env, url, path);
  if (path !== '/entries') throw new HttpError(404, 'not_found', 'Not found.');
  if (request.method === 'GET') {
    const secret = requireSecret(env, 'HASH_SECRET');
    return [200, { ...(await listEntries(env, url, 1, 50, 10)), token: await makeFormToken(secret, now) }];
  }
  if (request.method === 'POST') {
    if (!origin) throw new HttpError(403, 'origin', 'This site may not use the guestbook.');
    return createEntry(request, env, now);
  }
  throw new HttpError(405, 'method', 'Method not allowed.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const isAdmin = path.startsWith('/admin/');
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(',').map((s) => s.trim()).filter(Boolean);
    const originOk = origin !== null && allowed.includes(origin);

    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    // Admin routes never get CORS headers: they are for the command line, not for web pages.
    if (originOk && !isAdmin) headers['Access-Control-Allow-Origin'] = origin;
    const reply = (status, body) =>
      new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });

    try {
      if (origin !== null && (!originOk || isAdmin)) throw new HttpError(403, 'origin', 'This site may not use the guestbook.');
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' }
        });
      }
      return reply(...(await route(request, env, url, path, origin, Date.now())));
    } catch (e) {
      if (e instanceof HttpError) return reply(e.status, e.body);
      console.error('guestbook error', e && e.message);
      return reply(500, { error: { code: 'server', message: 'Something went wrong.' } });
    }
  },

  async scheduled(_event, env) {
    await purgeExpired(env, Date.now());
  }
};
