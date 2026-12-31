// Storage for the movement videos a client sends to a coach. The phones encrypt every piece with the key from the
// coach link before it leaves, so what is stored here can't be watched by IRON or by the company that stores it.
//   Cloudflare R2: used when R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are all set. The phones
//                  send and fetch the pieces straight to and from the bucket with short-lived signed addresses.
//   Netlify Blobs: used when COACH_VIDEO is "on". The pieces pass through this site, which uses its credits.
//   Neither:       the feature is off and the app shows no video buttons.
// Records: v:<link>:<video> = { n, b, at, done }, pieces c:<link>:<video>:<i>, and the bytes sent in a month m:<yyyy-mm>.
export const LIMITS = { pieces: 14, piece: 3 * 1024 * 1024 + 28, perLink: 20, days: 30, urlSecs: 900 };
export const videoMode = (env = process.env) => (env.R2_ACCOUNT_ID && env.R2_BUCKET && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY ? 'r2' : env.COACH_VIDEO === 'on' ? 'blobs' : 'off');
export const monthCap = (env = process.env) => (+env.COACH_VIDEO_GB || (videoMode(env) === 'r2' ? 8 : 5)) * 1e9;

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
  const n = (rec && rec.n) || LIMITS.pieces;
  for (let i = 0; i < n; i++) { if (videoMode() === 'r2') { try { await fetch(await r2('DELETE', `${link}/${vid}/${i}`, null), { method: 'DELETE' }); } catch { /* the bucket's own 30-day rule removes it */ } } await store.delete(`c:${link}:${vid}:${i}`); }
  await store.delete(`v:${link}:${vid}`);
}
export async function listVideos(store, link) {
  const out = []; const { blobs } = await store.list({ prefix: `v:${link}:` });
  for (const b of blobs) { const rec = await store.get(b.key, { type: 'json' }); if (rec) out.push({ vid: b.key.split(':')[2], rec }); }
  return out;
}
export async function dropLink(store, link) { for (const v of await listVideos(store, link)) await dropVideo(store, link, v.vid, v.rec); }
// everything past its 30 days, and sends that never finished
export async function sweep(store, now = Date.now()) {
  let n = 0; const { blobs } = await store.list({ prefix: 'v:' });
  for (const b of blobs) { const rec = await store.get(b.key, { type: 'json' }), [, link, vid] = b.key.split(':'); if (!rec || now - rec.at > (rec.done ? LIMITS.days * 86400_000 : 86400_000)) { await dropVideo(store, link, vid, rec); n++; } }
  return n;
}
