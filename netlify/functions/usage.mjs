// Anonymous usage counts for the private reports page (admin.html). No names, emails or WHOOP data are stored.
//   POST /api/usage  header x-iron-usage: <random id kept on the phone>, optional x-iron-key: <WHOOP device key>
//     Marks this phone, and the WHOOP account connected on it, as seen today. The app calls it at most once a day.
//     Only scrambled (hashed) ids are kept: one marker per phone per day, one per WHOOP account per day.
//   GET  /api/usage  header x-iron-admin: <ERROR_LOG_KEY>  -> counts only, never ids
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
import { hashKey, API } from '../lib/whoop-token.mjs';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const sha = async (s) => (await hashKey(s)).slice(0, 24);
const dayOf = (t) => new Date(t).toISOString().slice(0, 10);
const keys = async (store, prefix) => { const r = await store.list({ prefix }); return (r && r.blobs ? r.blobs : []).map((b) => b.key); };

// The WHOOP account behind a connected device, as a hash of its WHOOP user id. Uses the saved access token only
// while it is still fresh and never refreshes it, so this can't race the app's own WHOOP sync over a token rotation.
async function whoopAccount(store, deviceHash, whoopKey) {
  const tok = await getStore('whoop').get('tok:' + (await hashKey(whoopKey)), { type: 'json' });
  if (!tok) return null;
  const kh = (await hashKey(whoopKey)).slice(0, 16);
  const cached = await store.get('dw:' + deviceHash, { type: 'json' });
  if (cached && cached.k === kh) return cached.u;
  if (!tok.at || !(Date.now() < tok.exp)) return null; // try again on another day
  let u = null;
  try {
    const r = await fetch(API + '/v2/user/profile/basic', { headers: { Authorization: 'Bearer ' + tok.at, 'User-Agent': 'IRON/1.0' } });
    if (r.ok) { const j = await r.json(); if (j && j.user_id != null) u = await sha('iron-whoop|' + j.user_id); }
    else if (r.status === 401 || r.status === 403) u = 'c' + kh.slice(0, 23); // no profile access: count the connection instead
  } catch { return null; }
  if (u) await store.setJSON('dw:' + deviceHash, { k: kh, u });
  return u;
}

async function mark(store, kind, id, day) {
  const k = (kind === 'd' ? 'a:' : 'wa:') + day + ':' + id;
  if (await store.get(k)) return;
  await store.setJSON(k, 1);
  const first = (kind === 'd' ? 'd:' : 'w:') + id;
  if (!(await store.get(first))) {
    await store.setJSON(first, { f: day });
    if (kind === 'd' && !(await store.get('start'))) await store.setJSON('start', { day });
  }
}

// Unique ids active today, in the last 7 and 30 days, plus one count per day for the last 30 days.
async function activity(store, prefix, now) {
  const days = Array.from({ length: 30 }, (_, i) => dayOf(now - (29 - i) * 864e5));
  const months = [...new Set(days.map((d) => d.slice(0, 7)))];
  const byDay = new Map(days.map((d) => [d, new Set()]));
  for (const m of months) for (const k of await keys(store, prefix + m)) {
    const [, d, id] = k.split(':');
    if (byDay.has(d)) byDay.get(d).add(id);
  }
  const uniq = (n) => { const s = new Set(); for (const d of days.slice(30 - n)) for (const id of byDay.get(d)) s.add(id); return s.size; };
  return { today: uniq(1), d7: uniq(7), d30: uniq(30), daily: days.map((d) => ({ day: d, n: byDay.get(d).size })) };
}

export default async (req) => {
  const store = getStore('usage');
  if (req.method === 'GET') {
    { const lim = await rateLimit(getStore('limits'), req, 'usage-admin', 10, 200); if (lim) return lim; }
    const key = req.headers.get('x-iron-admin');
    if (!process.env.ERROR_LOG_KEY || key !== process.env.ERROR_LOG_KEY) return json({ error: 'forbidden' }, 403);
    const now = Date.now();
    const [devTotal, whoopTotal, connectedNow, devices, whoop, start] = await Promise.all([
      keys(store, 'd:'), keys(store, 'w:'), keys(getStore('whoop'), 'tok:'),
      activity(store, 'a:', now), activity(store, 'wa:', now), store.get('start', { type: 'json' }),
    ]);
    return json({
      since: start ? start.day : null,
      devices: { total: devTotal.length, ...devices },
      whoop: { total: whoopTotal.length, connectedNow: connectedNow.length, ...whoop },
    });
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  { const lim = await rateLimit(getStore('limits'), req, 'usage', 5, 20); if (lim) return lim; }
  const id = req.headers.get('x-iron-usage') || '';
  if (!/^[A-Za-z0-9]{16,64}$/.test(id)) return json({ error: 'bad_id' }, 400);
  const day = dayOf(Date.now()), dh = await sha('iron-device|' + id);
  await mark(store, 'd', dh, day);
  const wk = req.headers.get('x-iron-key') || '';
  if (wk.length >= 32) {
    const u = await whoopAccount(store, dh, wk).catch(() => null);
    if (u) await mark(store, 'w', u, day);
  }
  return json({ ok: true });
};
export const config = { path: '/api/usage' };
