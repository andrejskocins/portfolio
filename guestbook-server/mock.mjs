// In-memory stand-in for D1, used by test.mjs. Also a local server for trying the front end:
//   node guestbook-server/mock.mjs        http://localhost:8811, made-up entries, nothing saved
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import worker from './worker.js';

export function mockD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  return {
    raw: db,
    prepare(sql) {
      const st = db.prepare(sql);
      const bound = (args) => ({
        all: async () => ({ results: st.all(...args).map((r) => ({ ...r })) }),
        first: async () => { const r = st.all(...args)[0]; return r ? { ...r } : null; },
        run: async () => ({ success: true, meta: { changes: Number(st.run(...args).changes) } })
      });
      return { bind: (...args) => bound(args), ...bound([]) };
    }
  };
}

export const testEnv = (over) => ({
  DB: mockD1(),
  ADMIN_TOKEN: 'test-only-admin-token-0123456789abcdef',
  HASH_SECRET: 'test-only-hash-secret-0123456789abcdef',
  ALLOWED_ORIGINS: 'https://andrejskocins.github.io,http://localhost:8765',
  AUTO_APPROVE: 'false',
  ...over
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = testEnv();
  const add = env.DB.raw.prepare('INSERT INTO entries (name, message, avatar, approved, created_at) VALUES (?, ?, ?, 1, ?)');
  const pics = ['cat', 'robot', 'ghost', 'alien', 'computer', 'floppy', 'mushroom', 'duck', null];
  if (!process.argv.includes('--empty')) {
    for (let i = 1; i <= 23; i++) {
      add.run(`Made-up visitor ${i}`, i === 22 ? '<img src=x onerror="document.title=\'XSS\'"> <b>not bold</b>\nsecond line' : i === 21 ? 'W'.repeat(300) : `Demo entry number ${i}.`, pics[i % pics.length], Date.now() - (24 - i) * 86400000 * 9);
    }
  }
  createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = new Headers(Object.entries(req.headers).filter(([k]) => k !== 'connection'));
    headers.set('CF-Connecting-IP', req.socket.remoteAddress);
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && chunks.length;
    const r = await worker.fetch(new Request('http://localhost:8811' + req.url, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  }).listen(8811, 'localhost', () => console.log('mock guestbook on http://localhost:8811'));
}
