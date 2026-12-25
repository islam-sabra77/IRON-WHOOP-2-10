// IRON accounts: a username and password that unlock your cloud backup on any phone.
//
// How it fits the encrypted backup: the phone still encrypts everything with its private sync code. The account
// keeps one extra copy of that code, locked with ACCOUNT_SECRET (a Netlify environment variable), so signing in or
// resetting a forgotten password can hand the code back to a new phone. The password itself never reaches the
// server: the phone stretches it first (PBKDF2, 600,000 rounds) and the server stores only a salted scrypt hash of that.
//
//   POST /api/account?step=status                         -> { enabled }
//   POST /api/account?step=signup   {username,email,verifier,syncKey,lang}  -> { ok, pending }   (emails a 6-digit code)
//   POST /api/account?step=verify   {username,code}        -> { ok, token, username, email }
//   POST /api/account?step=resend   {username}             -> { ok }
//   POST /api/account?step=login    {username,verifier}    -> { ok, token, username, email, syncKey }
//   POST /api/account?step=reset-start  {id,lang}          -> { ok }   (id = username or email; never says if it exists)
//   POST /api/account?step=reset-code   {id,code}          -> { ok, username, ticket }
//   POST /api/account?step=reset-finish {ticket,verifier}  -> { ok, token, username, email, syncKey }
// With the x-iron-session header:
//   me -> { username, email } · password {verifier,next} · synckey {syncKey} · logout · delete {verifier}
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
import crypto from 'node:crypto';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k.toString('hex')))));
const same = (a, b) => { const x = Buffer.from(String(a), 'hex'), y = Buffer.from(String(b), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
const rand = (n = 32) => crypto.randomBytes(n).toString('hex');

const USER_RE = /^[a-z0-9][a-z0-9_.]{2,19}$/;
const RESERVED = new Set(['admin', 'administrator', 'iron', 'support', 'root', 'help', 'owner', 'coach', 'system', 'trainiron']);
const HEX64 = /^[a-f0-9]{64}$/, SYNC = /^[a-f0-9]{48,128}$/;
const MIN = 60_000, DAY = 86_400_000;
const CODE_TTL = 30 * MIN, CODE_TRIES = 5, SENDS_PER_HOUR = 5, FAILS = 5, LOCK = 15 * MIN, SESSION = 90 * DAY, PENDING_TTL = DAY, TICKET_TTL = 15 * MIN;

const userKey = (u) => 'acct:' + u;
const emailKey = (e) => 'email:' + sha(e);
const normUser = (u) => String(u || '').trim().toLowerCase();
const normEmail = (e) => String(e || '').trim().toLowerCase();
const okEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

const enabled = () => !!(process.env.ACCOUNT_SECRET && process.env.ACCOUNT_SECRET.length >= 16 && (process.env.RESEND_API_KEY || globalThis.__ironMail));

// The extra copy of the sync code, locked with a key made from ACCOUNT_SECRET and the username.
function lockKey(u) { return Buffer.from(crypto.hkdfSync('sha256', process.env.ACCOUNT_SECRET, 'iron-account-v1', 'escrow:' + u, 32)); }
function seal(u, syncKey) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', lockKey(u), iv);
  const ct = Buffer.concat([c.update(syncKey, 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), ct: ct.toString('base64'), tag: c.getAuthTag().toString('base64') };
}
function open(u, box) {
  const d = crypto.createDecipheriv('aes-256-gcm', lockKey(u), Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(box.ct, 'base64')), d.final()]).toString('utf8');
}

// ---------- email ----------
const MAIL = {
  verify: {
    en: (c) => ({ subject: 'Your IRON code: ' + c, text: `Welcome to IRON.\n\nYour code to confirm this email is ${c}\n\nIt works for 30 minutes. If you didn't create an IRON account, you can ignore this email.` }),
    ar: (c) => ({ subject: 'رمز IRON الخاص بك: ' + c, text: `أهلًا بك في IRON.\n\nرمز تأكيد بريدك الإلكتروني هو ${c}\n\nيعمل لمدة 30 دقيقة. إن لم تُنشئ حسابًا في IRON فتجاهل هذه الرسالة.` }),
  },
  reset: {
    en: (c, u) => ({ subject: 'Reset your IRON password', text: `Someone asked to reset the password for the IRON account ${u}.\n\nYour code is ${c}\n\nIt works for 30 minutes. If this wasn't you, ignore this email and your password stays the same.` }),
    ar: (c, u) => ({ subject: 'إعادة تعيين كلمة مرور IRON', text: `طلب أحدهم إعادة تعيين كلمة المرور لحساب IRON ‏${u}.\n\nرمزك هو ${c}\n\nيعمل لمدة 30 دقيقة. إن لم تكن أنت فتجاهل هذه الرسالة وستبقى كلمة مرورك كما هي.` }),
  },
};
async function sendMail(to, kind, lang, code, u) {
  const m = (MAIL[kind][lang === 'ar' ? 'ar' : 'en'])(code, u);
  const html = '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#191A4A"' + (lang === 'ar' ? ' dir="rtl"' : '') + '>' +
    m.text.split('\n\n').map((p) => '<p>' + p.replace(code, '<b style="font-size:28px;letter-spacing:4px">' + code + '</b>') + '</p>').join('') + '</div>';
  if (globalThis.__ironMail) { await globalThis.__ironMail({ to, kind, code, subject: m.subject, text: m.text }); return true; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'IRON <no-reply@trainiron.com>', to: [to], subject: m.subject, text: m.text, html }),
  });
  return r.ok;
}

// A 6-digit code for one purpose (verify or reset), with a send limit per hour and a try limit.
async function newCode(store, purpose, u) {
  const k = 'code:' + purpose + ':' + u, now = Date.now();
  const cur = (await store.get(k, { type: 'json' })) || {};
  const sent = (cur.sent || []).filter((t) => now - t < 60 * MIN);
  if (sent.length >= SENDS_PER_HOUR) return null;
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await store.setJSON(k, { h: sha(code + ':' + u), exp: now + CODE_TTL, tries: 0, sent: [...sent, now] });
  return code;
}
async function useCode(store, purpose, u, code) {
  const k = 'code:' + purpose + ':' + u, cur = await store.get(k, { type: 'json' });
  if (!cur || !cur.h || Date.now() > cur.exp) return 'expired';
  if (cur.tries >= CODE_TRIES) return 'too_many';
  if (!/^\d{6}$/.test(String(code || '')) || sha(code + ':' + u) !== cur.h) { cur.tries++; await store.setJSON(k, cur); return cur.tries >= CODE_TRIES ? 'too_many' : 'wrong_code'; }
  await store.setJSON(k, { sent: cur.sent || [] }); // used once; keep the send history for the hourly limit
  return 'ok';
}

// ---------- sessions ----------
async function newSession(store, acct) {
  const token = rand(), h = sha(token), now = Date.now();
  await store.setJSON('sess:' + h, { u: acct.u, exp: now + SESSION, at: now });
  acct.sess = [...(acct.sess || []), h].slice(-20);
  return token;
}
async function endSessions(store, acct, keep) {
  for (const h of acct.sess || []) if (h !== keep) await store.delete('sess:' + h);
  acct.sess = keep ? [keep] : [];
}
async function fromSession(store, req) {
  const t = (req.headers.get('x-iron-session') || '').trim();
  if (!HEX64.test(t)) return null;
  const h = sha(t), s = await store.get('sess:' + h, { type: 'json' });
  if (!s || Date.now() > s.exp) return null;
  const acct = await store.get(userKey(s.u), { type: 'json' });
  if (!acct || !(acct.sess || []).includes(h)) return null;
  return { acct, h };
}
const pub = (a) => ({ username: a.name || a.u, email: a.email });

// An account that never confirmed its email frees its username and email after a day.
async function loadUser(store, u) {
  const a = await store.get(userKey(u), { type: 'json' });
  if (a && !a.verified && Date.now() - a.created > PENDING_TTL) { await dropAccount(store, a); return null; }
  return a;
}
async function dropAccount(store, a) {
  await endSessions(store, a);
  await store.delete(userKey(a.u));
  const em = await store.get(emailKey(a.email), { type: 'json' });
  if (em && em.u === a.u) await store.delete(emailKey(a.email));
  await store.delete('code:verify:' + a.u); await store.delete('code:reset:' + a.u);
}
async function findById(store, id) {
  const v = normUser(id);
  if (v.includes('@')) { const em = await store.get(emailKey(v), { type: 'json' }); return em ? loadUser(store, em.u) : null; }
  return USER_RE.test(v) ? loadUser(store, v) : null;
}

export default async (req) => {
  { const lim = await rateLimit(getStore('limits'), req, 'account', 20, 300); if (lim) return lim; }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const step = new URL(req.url).searchParams.get('step');
  if (step === 'status') return json({ enabled: enabled() });
  if (!enabled()) return json({ error: 'not_set_up' }, 501);
  const store = getStore('accounts');
  let b = {}; try { b = await req.json(); } catch {}
  const lang = b.lang === 'ar' ? 'ar' : 'en';

  if (step === 'signup') {
    const name = String(b.username || '').trim(), u = normUser(name), email = normEmail(b.email);
    if (!USER_RE.test(u)) return json({ error: 'bad_username' }, 400);
    if (RESERVED.has(u)) return json({ error: 'username_taken' }, 409);
    if (!okEmail(email)) return json({ error: 'bad_email' }, 400);
    if (!HEX64.test(String(b.verifier || '')) || !SYNC.test(String(b.syncKey || ''))) return json({ error: 'bad_body' }, 400);
    if (await loadUser(store, u)) return json({ error: 'username_taken' }, 409);
    const em = await store.get(emailKey(email), { type: 'json' });
    if (em && em.u !== u && (await loadUser(store, em.u))) return json({ error: 'email_taken' }, 409);
    const salt = rand(16);
    const acct = { u, name, email, salt, hash: await scrypt(b.verifier, salt), box: seal(u, b.syncKey), verified: false, created: Date.now(), lang, fails: 0, sess: [] };
    await store.setJSON(userKey(u), acct);
    await store.setJSON(emailKey(email), { u, at: Date.now() });
    const code = await newCode(store, 'verify', u);
    if (!code || !(await sendMail(email, 'verify', lang, code, name).catch(() => false))) { await dropAccount(store, acct); return json({ error: 'mail_failed' }, 502); }
    return json({ ok: true, pending: true });
  }

  if (step === 'verify' || step === 'resend') {
    const u = normUser(b.username), acct = USER_RE.test(u) ? await loadUser(store, u) : null;
    if (!acct) return json({ error: 'expired' }, 404);
    if (acct.verified) return json({ error: 'already_verified' }, 409);
    if (step === 'resend') {
      const code = await newCode(store, 'verify', u);
      if (!code) return json({ error: 'too_many_emails' }, 429);
      if (!(await sendMail(acct.email, 'verify', lang, code, acct.name).catch(() => false))) return json({ error: 'mail_failed' }, 502);
      return json({ ok: true });
    }
    const r = await useCode(store, 'verify', u, b.code);
    if (r !== 'ok') return json({ error: r }, r === 'too_many' ? 429 : 400);
    acct.verified = Date.now();
    const token = await newSession(store, acct);
    await store.setJSON(userKey(u), acct);
    return json({ ok: true, token, ...pub(acct) });
  }

  if (step === 'login') {
    const u = normUser(b.username);
    if (!USER_RE.test(u) || !HEX64.test(String(b.verifier || ''))) return json({ error: 'wrong' }, 401);
    const acct = await loadUser(store, u);
    if (!acct) { await scrypt(b.verifier, 'no-such-user'); return json({ error: 'wrong' }, 401); } // same work either way
    if (acct.lock && Date.now() < acct.lock) return json({ error: 'locked', retryAfter: Math.ceil((acct.lock - Date.now()) / 1000) }, 429);
    if (!same(await scrypt(b.verifier, acct.salt), acct.hash)) {
      acct.fails = (acct.fails || 0) + 1;
      if (acct.fails >= FAILS) { acct.lock = Date.now() + LOCK; acct.fails = 0; }
      await store.setJSON(userKey(u), acct);
      return json({ error: acct.lock && Date.now() < acct.lock ? 'locked' : 'wrong' }, acct.lock && Date.now() < acct.lock ? 429 : 401);
    }
    if (!acct.verified) return json({ error: 'unverified', email: acct.email }, 403);
    acct.fails = 0; acct.lock = 0; acct.last = Date.now();
    const token = await newSession(store, acct);
    await store.setJSON(userKey(u), acct);
    return json({ ok: true, token, ...pub(acct), syncKey: open(u, acct.box) });
  }

  if (step === 'reset-start') {
    const acct = await findById(store, b.id);
    if (acct && acct.verified) {
      const code = await newCode(store, 'reset', acct.u);
      if (code) await sendMail(acct.email, 'reset', lang, code, acct.name).catch(() => false);
    }
    return json({ ok: true }); // the same answer whether or not the account exists
  }
  if (step === 'reset-code') {
    const acct = await findById(store, b.id);
    if (!acct || !acct.verified) return json({ error: 'wrong_code' }, 400);
    const r = await useCode(store, 'reset', acct.u, b.code);
    if (r !== 'ok') return json({ error: r }, r === 'too_many' ? 429 : 400);
    const ticket = rand();
    await store.setJSON('ticket:' + sha(ticket), { u: acct.u, exp: Date.now() + TICKET_TTL });
    return json({ ok: true, username: acct.name || acct.u, ticket });
  }
  if (step === 'reset-finish') {
    const t = String(b.ticket || '');
    if (!HEX64.test(t) || !HEX64.test(String(b.verifier || ''))) return json({ error: 'bad_body' }, 400);
    const tk = await store.get('ticket:' + sha(t), { type: 'json' });
    await store.delete('ticket:' + sha(t));
    if (!tk || Date.now() > tk.exp) return json({ error: 'expired' }, 400);
    const acct = await loadUser(store, tk.u);
    if (!acct) return json({ error: 'expired' }, 400);
    acct.salt = rand(16); acct.hash = await scrypt(b.verifier, acct.salt); acct.fails = 0; acct.lock = 0; acct.last = Date.now();
    await endSessions(store, acct);
    const token = await newSession(store, acct);
    await store.setJSON(userKey(acct.u), acct);
    return json({ ok: true, token, ...pub(acct), syncKey: open(acct.u, acct.box) });
  }

  // ---------- signed in ----------
  const ses = await fromSession(store, req);
  if (!ses) return json({ error: 'signed_out' }, 401);
  const { acct, h } = ses;
  if (step === 'me') return json({ ok: true, ...pub(acct) });
  if (step === 'logout') { await store.delete('sess:' + h); acct.sess = (acct.sess || []).filter((x) => x !== h); await store.setJSON(userKey(acct.u), acct); return json({ ok: true }); }
  if (step === 'synckey') {
    if (!SYNC.test(String(b.syncKey || ''))) return json({ error: 'bad_body' }, 400);
    acct.box = seal(acct.u, b.syncKey); await store.setJSON(userKey(acct.u), acct); return json({ ok: true });
  }
  if (step === 'password' || step === 'delete') {
    if (!HEX64.test(String(b.verifier || ''))) return json({ error: 'bad_body' }, 400);
    if (acct.lock && Date.now() < acct.lock) return json({ error: 'locked' }, 429);
    if (!same(await scrypt(b.verifier, acct.salt), acct.hash)) {
      acct.fails = (acct.fails || 0) + 1; if (acct.fails >= FAILS) { acct.lock = Date.now() + LOCK; acct.fails = 0; }
      await store.setJSON(userKey(acct.u), acct); return json({ error: 'wrong' }, 401);
    }
    if (step === 'delete') { await dropAccount(store, acct); return json({ ok: true }); }
    if (!HEX64.test(String(b.next || ''))) return json({ error: 'bad_body' }, 400);
    acct.salt = rand(16); acct.hash = await scrypt(b.next, acct.salt); acct.fails = 0;
    await endSessions(store, acct, h); // every other phone signs out
    await store.setJSON(userKey(acct.u), acct);
    return json({ ok: true });
  }
  return json({ error: 'step' }, 400);
};
export const config = { path: '/api/account' };
