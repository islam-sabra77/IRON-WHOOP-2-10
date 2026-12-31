// Storage for the movement videos a client sends to a coach. The phones encrypt every piece with the key from the
// coach link before it leaves, so what is stored here can't be watched by IRON or by the company that stores it.
//   Cloudflare R2: used when R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are all set. The phones
//                  send and fetch the pieces straight to and from the bucket with short-lived signed addresses.
//   Netlify Blobs: used when COACH_VIDEO is "on". The pieces pass through this site, which uses its credits.
//   Neither:       the feature is off and the app shows no video buttons.
// Records: v:<link>:<video> = { n, b, at, done }, pieces c:<link>:<video>:<i>, sends not finished yet u:<link>:<video>, and
// the bytes sent in a month m:<yyyy-mm>. A video's name starts with the second it was made, so the daily clean-up can tell
// its age without opening each record: with a video for every move there are about 90 a month for each client.
import { who, status } from './allowance.mjs';
export const LIMITS = { pieces: 14, piece: 3 * 1024 * 1024 + 28, perLink: 150, days: 30, urlSecs: 900 };
export const videoMode = (env = process.env) => (env.R2_ACCOUNT_ID && env.R2_BUCKET && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY ? 'r2' : env.COACH_VIDEO === 'on' ? 'blobs' : 'off');
export const monthCap = (env = process.env) => (+env.COACH_VIDEO_GB || (videoMode(env) === 'r2' ? 8 : 5)) * 1e9;

// The owner's switch on the reports page, record cfg in the coachvideo store: { who, gb }.
//   who  'off': nobody, where it starts (client videos come later, for paid users only; see tests/client-videos-later.md).
//        'coach' or 'client': only when that side is on the paid plan. 'free': everyone. It stops new videos only;
//        what was already sent can be watched, answered and deleted until its 30 days are over.
//   gb   the month's ceiling, 0 for the default above
export const WHO = ['off', 'coach', 'client', 'free'];
export async function videoCfg(store) { const c = (await store.get('cfg', { type: 'json' }).catch(() => null)) || {}; return { who: WHO.includes(c.who) ? c.who : 'off', gb: +c.gb > 0 ? +c.gb : 0 }; }
export const capOf = (cfg) => (cfg.gb ? cfg.gb * 1e9 : monthCap());
// May this link send new videos? When only one side needs the paid plan, the server learns whether they have it from
// their own signed-in request, and keeps just yes or no beside the link (p:<link>), never which account it was.
export async function maySend(getStore, req, link, side, cfg) {
  if (cfg.who === 'free') return true; if (cfg.who === 'off') return false;
  const st = getStore('coachlink'), key = 'p:' + link, had = await st.get(key, { type: 'json' }).catch(() => null); if (side !== cfg.who) return had === 1;
  const w = await who(getStore, req), paid = !!w && w.kind === 'account' && (await status(getStore('aiuse'), w)).plan === 'paid' ? 1 : 0;
  if (paid !== had) await st.setJSON(key, paid); return !!paid;
}

const enc = new TextEncoder(), hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hmac = async (key, s) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(s));
const uri = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

// AWS Signature Version 4 in the address itself (the way S3 and R2 both read it). A signed length means the address
// can store exactly the piece it was made for and nothing bigger.
export async function presign({ method, host, path, keyId, secret, region = 'auto', secs = LIMITS.urlSecs, now = new Date(), length = null }) {
  const at = now.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = at.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const heads = length == null ? [['host', host]] : [['content-length', String(length)], ['host', host]], names = heads.map((h) => h[0]).join(';');
  const q = [['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'], ['X-Amz-Credential', `${keyId}/${scope}`], ['X-Amz-Date', at], ['X-Amz-Expires', String(secs)], ['X-Amz-SignedHeaders', names]].map(([k, v]) => `${uri(k)}=${uri(v)}`).join('&');
  const p = path.split('/').map(uri).join('/');
  const canon = [method, p, q, heads.map((h) => `${h[0]}:${h[1]}\n`).join(''), names, 'UNSIGNED-PAYLOAD'].join('\n');
  const text = ['AWS4-HMAC-SHA256', at, scope, await sha(canon)].join('\n');
  let k = await hmac('AWS4' + secret, day); for (const s of [region, 's3', 'aws4_request']) k = await hmac(k, s);
  return `https://${host}${p}?${q}&X-Amz-Signature=${hex(await hmac(k, text))}`;
}
const r2 = (method, key, length, env = process.env) => presign({ method, host: `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, path: `/${env.R2_BUCKET}/${key}`, keyId: env.R2_ACCESS_KEY_ID, secret: env.R2_SECRET_ACCESS_KEY, length });
export const putUrl = (link, vid, i, length) => r2('PUT', `${link}/${vid}/${i}`, length);
export const getUrl = (link, vid, i) => r2('GET', `${link}/${vid}/${i}`, null);

export async function dropVideo(store, link, vid, rec) {
  const n = (rec && rec.n) || LIMITS.pieces, inR2 = videoMode() === 'r2';
  await Promise.all(Array.from({ length: n }, async (_, i) => { if (inR2) { try { await fetch(await r2('DELETE', `${link}/${vid}/${i}`, null), { method: 'DELETE' }); } catch { /* the bucket's own 30-day rule removes it */ } } else await store.delete(`c:${link}:${vid}:${i}`); }));
  await store.delete(`u:${link}:${vid}`); await store.delete(`v:${link}:${vid}`);
}
const inTurn = async (l, n, f) => { let i = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) await f(l[i++]); })); };
export const newVid = (now = Date.now()) => Math.floor(now / 1000).toString(16).padStart(8, '0') + hex(crypto.getRandomValues(new Uint8Array(8)));
const madeAt = (vid, now) => { const t = /^[a-f0-9]{24}$/.test(vid) ? parseInt(vid.slice(0, 8), 16) * 1000 : 0; return t > 1.7e12 && t < now + 86400_000 ? t : 0; };
export const countVideos = async (store, link) => (await store.list({ prefix: `v:${link}:` })).blobs.length;
export async function listVideos(store, link) {
  const out = []; const { blobs } = await store.list({ prefix: `v:${link}:` });
  await inTurn(blobs, 20, async (b) => { const rec = await store.get(b.key, { type: 'json' }); if (rec) out.push({ vid: b.key.split(':')[2], rec }); });
  return out;
}
export async function dropLink(store, link) { await inTurn(await listVideos(store, link), 10, (v) => dropVideo(store, link, v.vid, v.rec)); }
// everything past its 30 days, and sends that never finished. What doesn't fit in the time is done on the next run;
// nobody can open a video past its 30 days in the meantime
export async function sweep(store, now = Date.now(), secs = 20) {
  let n = 0; const end = Date.now() + secs * 1000, part = (b) => b.key.split(':'), age = (b) => { const t = madeAt(part(b)[2], now); return t ? now - t : null; };
  const old = (await store.list({ prefix: 'v:' })).blobs.filter((b) => { const a = age(b); return a == null || a > LIMITS.days * 86400_000; }), undone = (await store.list({ prefix: 'u:' })).blobs.filter((b) => { const a = age(b); return a == null || a > 86400_000; });
  await inTurn([...old, ...undone], 30, async (b) => { if (Date.now() > end) return; const [, link, vid] = part(b), rec = await store.get(`v:${link}:${vid}`, { type: 'json' }); if (!rec) { await dropVideo(store, link, vid, rec); return; } if (now - rec.at > (rec.done ? LIMITS.days * 86400_000 : 86400_000)) { await dropVideo(store, link, vid, rec); n++; } });
  return n;
}
