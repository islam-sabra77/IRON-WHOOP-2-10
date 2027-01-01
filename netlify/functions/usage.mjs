// Anonymous usage counts for the private reports page (admin.html). No names, emails or WHOOP data are stored.
//   POST /api/usage  header x-iron-usage: <random id kept on the phone>, optional x-iron-key: <WHOOP device key>
//     Marks this phone, and the WHOOP account connected on it, as seen today. The app calls it at most once a day, and
//     with x-iron-use: 1 since it only does so where IRON is in use (not for someone who just opens the first page).
//     Only scrambled (hashed) ids are kept: one marker per phone per day, one per WHOOP account per day.
//   GET  /api/usage  header x-iron-admin: <ERROR_LOG_KEY>  -> counts only, never ids
//   POST /api/usage  header x-iron-admin, body { whoopLimit }  -> how many members WHOOP lets IRON connect
// Days are UTC days. A comparison is null until there are enough counted days behind it.
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
import { sha, keysOf, ownerOf, census, mark, dayOf } from '../lib/whoop-members.mjs';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const WHOOP_LIMIT = 10; // WHOOP's limit for a new app, until it approves more

// Who was active: today, the last 7 and 30 days and the same stretch before each, plus one entry per day for the last
// 30 days with how many of that day's phones (or members) were there for the first time.
//
// A phone counts when IRON is in use on it. The app itself keeps quiet on a phone that only opened the first page, but
// versions before that (up to the day in "clean") reported every visit, robots and test browsers included. From that
// time a phone counts only if it was there on a second day; the rest are in "once".
async function activity(store, kind, since, clean, now) {
  const N = 60, days = Array.from({ length: N }, (_, i) => dayOf(now - (N - 1 - i) * 864e5)), byDay = new Map(days.map((d) => [d, new Set()]));
  const first = new Map(), back = new Set(), seen = [];
  for (const k of (await keysOf(store, kind === 'd' ? 'a:' : 'wa:')).sort()) { // sorted by day
    const [, d, id] = k.split(':');
    if (!/^[a-f0-9]{24}$/.test(id)) continue; // older markers that stand for a login, not a member
    seen.push([d, id]);
    if (!first.has(id)) first.set(id, d); else back.add(id);
  }
  const counts = (id) => kind === 'w' || back.has(id) || (!!clean && first.get(id) > clean);
  for (const [d, id] of seen) if (byDay.has(d) && counts(id)) byDay.get(d).add(id);
  const total = [...first.keys()].filter(counts).length;
  const span = (n, back) => { const s = new Set(); for (const d of days.slice(N - n - back, N - back)) for (const id of byDay.get(d)) s.add(id); return s; };
  const known = (n) => !!since && since <= days[N - n]; // counting had begun by then
  // on the very first counted day everyone looks new, so nobody is called new there
  const fresh = (n, back) => { const from = days[N - n - back], to = days[N - 1 - back]; return [...span(n, back)].filter((id) => { const f = first.get(id); return f && f !== since && f >= from && f <= to; }).length; };
  return {
    total, once: first.size - total,
    today: span(1, 0).size, yesterday: known(2) ? span(1, 1).size : null,
    d7: span(7, 0).size, prev7: known(14) ? span(7, 7).size : null, new7: fresh(7, 0), newPrev7: known(14) ? fresh(7, 7) : null,
    d30: span(30, 0).size, prev30: known(60) ? span(30, 30).size : null,
    daily: days.slice(N - 30).filter((d) => !since || d >= since).map((d) => ({ day: d, n: byDay.get(d).size, fresh: [...byDay.get(d)].filter((id) => first.get(id) === d && d !== since).length })),
  };
}

export default async (req, context) => {
  const store = getStore('usage'), key = req.headers.get('x-iron-admin');
  if (req.method === 'GET' || key != null) {
    { const lim = await rateLimit(getStore('limits'), req, 'usage-admin', 10, 200); if (lim) return lim; }
    if (!process.env.ERROR_LOG_KEY || key !== process.env.ERROR_LOG_KEY) return json({ error: 'forbidden' }, 403);
    if (req.method === 'POST') {
      let b; try { b = await req.json(); } catch { return json({ error: 'bad_body' }, 400); }
      const n = Math.round(+(b && b.whoopLimit));
      if (!Number.isFinite(n) || n < 1 || n > 1e6) return json({ error: 'bad_limit' }, 400);
      await store.setJSON('cfg', { whoopLimit: n });
      return json({ ok: true, whoopLimit: n });
    }
    if (req.method !== 'GET') return json({ error: 'method' }, 405);
    const now = Date.now(), start = await store.get('start', { type: 'json' }), since = start ? start.day : null;
    const c = await store.get('clean', { type: 'json' }), clean = c ? c.day : null;
    const [everWhoop, cfg, connected] = await Promise.all([keysOf(store, 'w:'), store.get('cfg', { type: 'json' }), census(getStore('whoop'), store, now)]);
    const [devices, whoop] = await Promise.all([activity(store, 'd', since, clean, now), activity(store, 'w', since, clean, now)]);
    return json({
      at: now, since, clean, devices,
      whoop: { ...whoop, total: everWhoop.filter((k) => /^w:[a-f0-9]{24}$/.test(k)).length, limit: (cfg && cfg.whoopLimit) || WHOOP_LIMIT, connected },
    });
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  // test copies of the site share this store with the real one, so opening one doesn't count
  if (context && context.deploy && context.deploy.context && context.deploy.context !== 'production') return json({ ok: true });
  { const lim = await rateLimit(getStore('limits'), req, 'usage', 10, 100); if (lim) return lim; }
  const id = req.headers.get('x-iron-usage') || '';
  if (!/^[A-Za-z0-9]{16,64}$/.test(id)) return json({ error: 'bad_id' }, 400);
  const day = dayOf(Date.now()), dh = await sha('iron-device|' + id);
  await mark(store, 'd', dh, day);
  if (req.headers.get('x-iron-use') === '1' && !(await store.get('clean'))) await store.setJSON('clean', { day });
  const wk = req.headers.get('x-iron-key') || '';
  if (wk.length >= 32) {
    const u = await ownerOf(getStore('whoop'), store, wk, dh).catch(() => null);
    if (u) await mark(store, 'w', u, day);
  }
  return json({ ok: true });
};
export const config = { path: '/api/usage' };
