// Local server for tests: serves the app and runs the Netlify functions with an in-memory Blobs store.
// Usage: node tests/dev-server.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = +(process.argv[2] || process.env.PORT || 8790);
process.env.IRON_NO_LIMITS = process.env.IRON_NO_LIMITS || '1';
// accounts: a test secret, and emails kept in memory instead of sent (tests read them from /__test/mail)
process.env.COACH_VIDEO = process.env.COACH_VIDEO || 'on'; // client videos pass through the in-memory store
process.env.ACCOUNT_SECRET = process.env.ACCOUNT_SECRET || 'local-test-secret-0123456789';
const MAILS = [], REPORTS = []; let STOP = { n: 0, name: '', state: 'go' }, SNAP = ''; globalThis.__ironMail = async (m) => { MAILS.push(m); };
// the same security policy as production (netlify.toml), minus the https upgrade that localhost can't use
const CSP = (fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'netlify.toml'), 'utf8').match(/Content-Security-Policy = "([^"]+)"/) || [])[1].replace(/;\s*upgrade-insecure-requests/, '');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

// in-memory replacement for @netlify/blobs
const stores = new Map();
globalThis.__ironStore = (name) => {
  if (!stores.has(name)) stores.set(name, new Map());
  const m = stores.get(name);
  return { get: async (k, o) => (m.has(k) ? (o && o.type === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), setJSON: async (k, v) => { m.set(k, JSON.stringify(v)); }, delete: async (k) => { m.delete(k); }, list: async (o = {}) => ({ blobs: [...m.keys()].filter((k) => k.startsWith(o.prefix || '')).map((key) => ({ key, etag: '' })), directories: [] }) };
};
await globalThis.__ironStore('coachvideo').setJSON('cfg', { who: 'free' }); // the tests use client videos; live they start off
const tmp = path.join(root, 'netlify', '.fn-tmp'); fs.mkdirSync(tmp, { recursive: true }); // inside netlify/ so functions find node_modules and ../lib
const fns = {};
for (const f of fs.readdirSync(path.join(root, 'netlify/functions'))) {
  if (!f.endsWith('.mjs')) continue;
  const src = fs.readFileSync(path.join(root, 'netlify/functions', f), 'utf8').replace(/^import \{ getStore \} from '@netlify\/blobs';/m, 'const getStore = (n) => globalThis.__ironStore(n);');
  if (/from '@anthropic-ai\/sdk'|from 'zod'/.test(src)) continue; // needs real API; tests mock it in the browser
  const out = path.join(tmp, f);
  fs.writeFileSync(out, src);
  const mod = await import(pathToFileURL(out).href);
  const name = f.replace(/\.mjs$/, '');
  if (mod.config && mod.config.path) fns[mod.config.path] = mod.default;
  else if (name.endsWith('-background')) fns['/.netlify/functions/' + name] = async (req) => { mod.default(req).catch(() => {}); return new Response(null, { status: 202 }); };
  else fns['/.netlify/functions/' + name] = mod.default; // scheduled functions can be triggered by hand in tests
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/__test/mail') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(MAILS.filter((m) => !url.searchParams.get('to') || m.to === url.searchParams.get('to')))); return; }
  // the iPhone app's test run reports here, and gets a stand-in for WHOOP's sign-in page
  if (url.pathname === '/__test/report') {
    if (req.method === 'POST') { const b = []; for await (const c of req) b.push(c); const r = JSON.parse(Buffer.concat(b).toString()); REPORTS.push(r); console.log((r.ok ? 'ok    ' : 'FAILED ') + r.name + (r.info ? '  [' + r.info + ']' : '')); }
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(REPORTS)); return;
  }
  // stops of that run: the app waits at each one until pictures.mjs has its picture and, where Apple asks something, the UI test is ready
  if (url.pathname === '/__test/stop') {
    if (req.method === 'POST') { const b = []; for await (const c of req) b.push(c); const o = JSON.parse(Buffer.concat(b).toString()); STOP = { n: STOP.n + 1, name: o.name, url: o.url, state: 'picture' }; }
    const to = url.searchParams.get('state'); if (to && +url.searchParams.get('n') === STOP.n) STOP.state = to;
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(STOP)); return;
  }
  if (url.pathname === '/__test/snap') {
    if (url.searchParams.get('want')) SNAP = url.searchParams.get('want'); if (url.searchParams.get('done')) SNAP = '';
    res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end(SNAP); return;
  }
  if (url.pathname === '/__test/note') { console.log('note  ' + url.searchParams.get('text')); res.writeHead(200); res.end(); return; }
  if (url.pathname === '/__test/signin') { res.writeHead(302, { Location: 'trainiron://back?whoop=connected' }); res.end(); return; }
  if (fns[url.pathname]) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
    const r = await fns[url.pathname](new Request('http://localhost' + req.url, { method: req.method, headers: req.headers, body }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  let p = decodeURIComponent(url.pathname); if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP, 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log('IRON test server on http://localhost:' + port));
