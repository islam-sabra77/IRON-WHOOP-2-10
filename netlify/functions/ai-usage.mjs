// Monthly AI allowance: the person's own meter, and the owner's controls on the reports page (admin.html).
//   GET  /api/ai-usage  headers x-iron-key [, x-iron-session]  -> { plan, used, limit, left, resets, firstPlanFree, tiers }
//   GET  /api/ai-usage?month=YYYY-MM  header x-iron-admin: <ERROR_LOG_KEY>
//        -> { month, tiers, brake: { cap, used, env }, totals, shared, users: [{ id, label, kind, plan, used, limit, usd, by, last, extra, custom }] }
//   GET  /api/ai-usage?view=accounts  header x-iron-admin
//        -> { total, confirmed, paid, accounts: [{ username, email (masked), confirmed, joined, lastSignIn, plan, used, limit }] }
//        every IRON account, including people who have never used AI
//   POST /api/ai-usage  header x-iron-admin, body one of:
//        { action: 'tiers', guest, free, paid }                        the allowance per plan
//        { action: 'brake', cap }                                      overall monthly ceiling in AI calls (0 = AI_MONTHLY_CAP)
//        { action: 'video', who: free|coach|client, gb }               client videos: who can send them, GB a month (0 = default)
//        { action: 'user', id | username, plan?, limit?, extra? }      one person: paid or free, own limit (null = plan's), extra uses this month
// Guests show as "Guest phone" plus a short code, never a real id.
import { getStore } from '@netlify/blobs';
import { rateLimit, aiCap } from '../lib/guard.mjs';
import { videoMode, videoCfg, capOf, monthCap, WHO } from '../lib/coach-video.mjs';
import { who, status, config as tiersOf, monthOf, DEFAULTS, PLANS } from '../lib/allowance.mjs';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const int = (v, lo, hi) => (v === null || v === '' || v === undefined || !Number.isFinite(+v) ? null : Math.max(lo, Math.min(hi, Math.round(+v))));
const ID_RE = /^(u:[a-z0-9][a-z0-9_.]{2,19}|d:[a-f0-9]{24})$/;
const admin = (req) => !!process.env.ERROR_LOG_KEY && req.headers.get('x-iron-admin') === process.env.ERROR_LOG_KEY;
const label = (id, rec) => (id.startsWith('u:') ? (rec && rec.name) || id.slice(2) : 'Guest phone ' + id.slice(2, 8));

// The email is shown masked (first letter and the domain): enough to tell accounts apart, without the full address.
const maskEmail = (e) => { const [u, d] = String(e || '').split('@'); return d ? (u ? u[0] : '') + '\u2022\u2022\u2022@' + d : ''; };
async function accountsList(store) {
  const accts = getStore('accounts'), keys = ((await accts.list({ prefix: 'acct:' })).blobs || []).map((b) => b.key), mo = monthOf(), out = [];
  for (let i = 0; i < keys.length; i += 25) {
    const part = await Promise.all(keys.slice(i, i + 25).map(async (k) => {
      const a = await accts.get(k, { type: 'json' }).catch(() => null);
      if (!a || !a.u || (!a.verified && Date.now() - a.created > 864e5)) return null; // never confirmed: its name and email are free again after a day
      const st = await status(store, { id: 'u:' + a.u, kind: 'account' }, mo);
      return { username: a.name || a.u, id: 'u:' + a.u, email: maskEmail(a.email), confirmed: !!a.verified, joined: a.created || null, lastSignIn: a.last || a.verified || null, plan: st.plan, used: st.used, limit: st.limit };
    }));
    out.push(...part.filter(Boolean));
  }
  out.sort((x, y) => (y.joined || 0) - (x.joined || 0));
  return { total: out.length, confirmed: out.filter((a) => a.confirmed).length, paid: out.filter((a) => a.plan === 'paid').length, accounts: out.slice(0, 2000), more: Math.max(0, out.length - 2000) };
}

async function report(store, mo) {
  const tiers = await tiersOf(store), list = (await store.list({ prefix: 'm:' + mo + ':' })).blobs || [];
  const users = [], totals = { people: 0, uses: 0, usd: 0, atLimit: 0, by: {}, byPlan: { guest: 0, free: 0, paid: 0 } };
  let sharedRec = null;
  for (let i = 0; i < list.length; i += 25) {
    const part = await Promise.all(list.slice(i, i + 25).map(async (b) => {
      const id = b.key.slice(('m:' + mo + ':').length);
      if (id === 'shared') { sharedRec = await store.get(b.key, { type: 'json' }); return null; }
      if (!ID_RE.test(id)) return null;
      const w = { id, kind: id.startsWith('u:') ? 'account' : 'guest' }, st = await status(store, w, mo), rec = st.rec || {};
      return { id, label: label(id, rec), kind: w.kind, plan: st.plan, used: st.used, limit: st.limit, usd: rec.usd || 0, by: rec.by || {}, last: rec.last || null, extra: st.extra, custom: st.custom };
    }));
    users.push(...part.filter(Boolean));
  }
  // a person counts once the AI has answered them; a plan without AI (limit 0) is not "at the limit"
  for (const u of users) { if (Object.values(u.by).some((n) => n > 0)) totals.people++; totals.uses += u.used; totals.usd += u.usd; totals.byPlan[u.plan]++; if (u.limit > 0 && u.used >= u.limit) totals.atLimit++; for (const [f, n] of Object.entries(u.by)) totals.by[f] = (totals.by[f] || 0) + n; }
  if (sharedRec) totals.usd += sharedRec.usd || 0;
  users.sort((a, b) => b.usd - a.usd || b.used - a.used);
  const limits = getStore('limits');
  const brakeSet = await limits.get('ai:brake', { type: 'json' }).catch(() => null);
  const brake = { cap: await aiCap(limits), used: (await limits.get('ai:' + mo, { type: 'json' }).catch(() => null)) || 0, set: Number.isFinite(brakeSet) && brakeSet > 0 ? brakeSet : 0, env: +(process.env.AI_MONTHLY_CAP || 3000) };
  totals.usd = Math.round(totals.usd * 1e4) / 1e4;
  const vs = getStore('coachvideo'), vc = await videoCfg(vs), video = { on: videoMode() !== 'off', ...vc, cap: Math.round(capOf(vc) / 1e8) / 10, env: Math.round(monthCap() / 1e8) / 10, used: Math.round((((await vs.get('m:' + mo, { type: 'json' }).catch(() => null)) || {}).b || 0) / 1e7) / 100 };
  return { month: mo, video, tiers, defaults: DEFAULTS, brake, totals, shared: sharedRec ? { usd: sharedRec.usd || 0, by: sharedRec.by || {} } : null, users: users.slice(0, 500), more: Math.max(0, users.length - 500) };
}

export default async (req) => {
  const store = getStore('aiuse');
  const isAdmin = req.headers.has('x-iron-admin');
  if (isAdmin) {
    { const lim = await rateLimit(getStore('limits'), req, 'ai-usage-admin', 20, 400); if (lim) return lim; }
    if (!admin(req)) return json({ error: 'forbidden' }, 403);
    if (req.method === 'GET') {
      const sp = new URL(req.url).searchParams, m = sp.get('month');
      if (sp.get('view') === 'accounts') return json(await accountsList(store));
      return json(await report(store, m && /^\d{4}-\d\d$/.test(m) ? m : monthOf()));
    }
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    let b; try { b = await req.json(); } catch { return json({ error: 'bad_body' }, 400); }
    if (b && b.action === 'tiers') {
      const cur = await tiersOf(store), next = {};
      for (const p of PLANS) next[p] = int(b[p], 0, 10000) ?? cur[p];
      await store.setJSON('cfg', next);
      return json({ ok: true, tiers: next });
    }
    if (b && b.action === 'brake') {
      const cap = int(b.cap, 0, 10_000_000) || 0, limits = getStore('limits');
      if (cap > 0) await limits.setJSON('ai:brake', cap); else await limits.delete('ai:brake');
      return json({ ok: true, cap: await aiCap(limits) });
    }
    if (b && b.action === 'video') {
      if (!WHO.includes(b.who)) return json({ error: 'who' }, 400);
      const next = { who: b.who, gb: int(b.gb, 0, 5000) || 0 }; await getStore('coachvideo').setJSON('cfg', next);
      return json({ ok: true, ...next });
    }
    if (b && b.action === 'user') {
      const id = b.username ? 'u:' + String(b.username).trim().toLowerCase() : String(b.id || '');
      if (!ID_RE.test(id)) return json({ error: 'bad_id' }, 400);
      if (id.startsWith('u:') && !(await getStore('accounts').get('acct:' + id.slice(2), { type: 'json' }))) return json({ error: 'no_account' }, 404);
      const o = (await store.get('o:' + id, { type: 'json' })) || {}, mo = monthOf();
      if ('plan' in b) { if (id.startsWith('d:') && b.plan === 'paid') return json({ error: 'guest_plan' }, 400); o.plan = b.plan === 'paid' ? 'paid' : 'free'; }
      if ('limit' in b) { const l = int(b.limit, 0, 10000); if (l === null) delete o.limit; else o.limit = l; }
      if ('extra' in b) { const e = int(b.extra, 0, 10000) || 0; o.extra = e; o.extraMonth = mo; }
      await store.setJSON('o:' + id, o);
      const st = await status(store, { id, kind: id.startsWith('u:') ? 'account' : 'guest' }, mo);
      return json({ ok: true, id, plan: st.plan, used: st.used, limit: st.limit, extra: st.extra, custom: st.custom });
    }
    return json({ error: 'action' }, 400);
  }
  if (req.method !== 'GET') return json({ error: 'method' }, 405);
  { const lim = await rateLimit(getStore('limits'), req, 'ai-usage', 20, 300); if (lim) return lim; }
  const w = await who(getStore, req);
  if (!w) return json({ error: 'key' }, 401);
  const st = await status(store, w);
  return json({ plan: st.plan, used: st.used, limit: st.limit, left: st.left, resets: st.resets, firstPlanFree: st.firstPlanFree, tiers: st.tiers });
};
export const config = { path: '/api/ai-usage' };
