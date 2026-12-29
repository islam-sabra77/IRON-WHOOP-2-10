// The parts of IRON accounts that more than one function needs: sessions, and the locked copy of the backup key.
// Used by account.mjs (username and password) and passkey.mjs (a passkey that signs in to the account).
import crypto from 'node:crypto';

export const HEX64 = /^[a-f0-9]{64}$/, DAY = 86_400_000, SESSION = 90 * DAY;
export const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const rand = (n = 32) => crypto.randomBytes(n).toString('hex');
export const userKey = (u) => 'acct:' + u;
export const pub = (a) => ({ username: a.name || a.u, email: a.email });

// The extra copy of the sync code, locked with a key made from ACCOUNT_SECRET and the username.
function lockKey(u) { return Buffer.from(crypto.hkdfSync('sha256', process.env.ACCOUNT_SECRET, 'iron-account-v1', 'escrow:' + u, 32)); }
export function seal(u, syncKey) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', lockKey(u), iv);
  const ct = Buffer.concat([c.update(syncKey, 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), ct: ct.toString('base64'), tag: c.getAuthTag().toString('base64') };
}
export function open(u, box) {
  const d = crypto.createDecipheriv('aes-256-gcm', lockKey(u), Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(box.ct, 'base64')), d.final()]).toString('utf8');
}

export async function newSession(store, acct) {
  const token = rand(), h = sha(token), now = Date.now();
  await store.setJSON('sess:' + h, { u: acct.u, exp: now + SESSION, at: now });
  acct.sess = [...(acct.sess || []), h].slice(-20);
  return token;
}
export async function fromSession(store, req) {
  const t = (req.headers.get('x-iron-session') || '').trim();
  if (!HEX64.test(t)) return null;
  const h = sha(t), s = await store.get('sess:' + h, { type: 'json' });
  if (!s || Date.now() > s.exp) return null;
  const acct = await store.get(userKey(s.u), { type: 'json' });
  if (!acct || !(acct.sess || []).includes(h)) return null;
  return { acct, h };
}
