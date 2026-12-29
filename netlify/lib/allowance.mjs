// Monthly AI allowance per person, the same whichever AI provider answers.
//
// Who counts: a signed-in IRON account counts by its username; anyone else counts as a guest by their phone
// (a scrambled copy of the phone's IRON key). Plans: guest, free (any account) and paid (set on the reports page
// for now; later by the in-app subscription).
// For now AI is only on the paid plan (Sabra's choice, Dec 27): guests and free accounts get 0, so the app shows
// AI as "coming soon" to them. The reports page can change any number later.
// What counts, as "AI uses": a chat answer, meal photo, InBody read or coach review is 1, an AI plan is 2, and
// the first AI plan is free for anyone whose plan includes AI. Translations don't count. A use is counted only when the AI gave an answer.
// The real cost of every call (from the tokens the model reports) is kept too, so the reports page can show
// what each person costs. Nothing else about the person is stored here.
//
// Storage (Netlify Blobs store "aiuse"):
//   cfg                     { guest, free, paid }      the allowance per plan (reports page can change it)
//   m:<YYYY-MM>:<id>        { n, usd, by, kind, name, last }   this month's uses and cost for one person
//   o:<id>                  { plan, limit, extra, extraMonth }   per-person changes made on the reports page
//   f:<id>                  { at }                     the free first AI plan was used
//   m:<YYYY-MM>:shared      { usd, by }                 cost of shared work (translations) that counts for nobody
import crypto from 'node:crypto';

export const DEFAULTS = { guest: 0, free: 0, paid: 60 };
export const UNITS = { ask: 1, meal: 1, inbody: 1, coach: 1, plan: 2 };
export const PLANS = ['guest', 'free', 'paid'];
// USD per million tokens, input then output: Anthropic's list prices, read 2026-12-26. Unknown models use Sonnet's.
const PRICE = { 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] };

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const monthOf = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);
export const nextMonth = (mo) => { const [y, m] = mo.split('-').map(Number); return (m === 12 ? y + 1 + '-01' : y + '-' + String(m + 1).padStart(2, '0')) + '-01'; };
const json = (o, s) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const int = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : null);

// What one model call cost in USD, from the usage the API returns.
export function costOf(r) {
  const u = (r && r.usage) || {}, model = String((r && r.model) || '');
  const key = Object.keys(PRICE).find((k) => model.startsWith(k)), [pin, pout] = PRICE[key] || PRICE['claude-sonnet-5-5'];
  const inTok = (u.input_tokens || 0) + 1.25 * (u.cache_creation_input_tokens || 0) + 0.1 * (u.cache_read_input_tokens || 0);
  return (inTok * pin + (u.output_tokens || 0) * pout) / 1e6;
}

// The person behind a request: their account when the session is valid and verified, otherwise their phone.
export async function who(getStore, req) {
  const t = (req.headers.get('x-iron-session') || '').trim();
  if (/^[a-f0-9]{64}$/.test(t)) {
    const st = getStore('accounts'), h = sha(t);
    const s = await st.get('sess:' + h, { type: 'json' }).catch(() => null);
    if (s && Date.now() < s.exp) {
      const a = await st.get('acct:' + s.u, { type: 'json' }).catch(() => null);
      if (a && a.verified && (a.sess || []).includes(h)) return { id: 'u:' + a.u, kind: 'account', name: a.name || a.u };
    }
  }
  const k = req.headers.get('x-iron-key') || '';
  if (k.length >= 32) return { id: 'd:' + sha('iron-ai|' + k).slice(0, 24), kind: 'guest', name: null };
  return null;
}

export async function config(store) {
  const c = (await store.get('cfg', { type: 'json' }).catch(() => null)) || {};
  const out = {};
  for (const p of PLANS) out[p] = int(c[p], 0, 10000) ?? DEFAULTS[p];
  return out;
}

// The allowance status for one person this month, as the phone and the reports page show it.
export async function status(store, w, mo = monthOf()) {
  const [cfg, rec, o, f] = await Promise.all([config(store), store.get('m:' + mo + ':' + w.id, { type: 'json' }), store.get('o:' + w.id, { type: 'json' }), store.get('f:' + w.id, { type: 'json' })]);
  const ov = o || {}, plan = w.kind === 'guest' ? 'guest' : ov.plan === 'paid' ? 'paid' : 'free';
  const extra = ov.extra && ov.extraMonth === mo ? ov.extra : 0;
  const limit = (Number.isFinite(ov.limit) ? ov.limit : cfg[plan]) + extra, used = (rec && rec.n) || 0;
  return { plan, used, limit, left: Math.max(0, limit - used), resets: nextMonth(mo), firstPlanFree: !f && limit > 0, extra, custom: Number.isFinite(ov.limit), tiers: cfg, rec: rec || null };
}
const pub = (s) => ({ plan: s.plan, used: s.used, limit: s.limit, left: s.left, resets: s.resets, firstPlanFree: s.firstPlanFree, tiers: s.tiers });

// Before an AI call: { ok: true, ctx } when it fits this month's allowance, otherwise { ok: false, res } with a
// 429 answer the phone turns into its limit message.
export async function check(getStore, req, feature) {
  const w = await who(getStore, req);
  if (!w) return { ok: false, res: json({ error: 'key' }, 401) };
  const store = getStore('aiuse'), mo = monthOf(), st = await status(store, w, mo);
  const units = feature === 'plan' && st.firstPlanFree ? 0 : UNITS[feature] || 1;
  if (st.limit <= 0 || (units > 0 && st.used + units > st.limit)) return { ok: false, res: json({ error: 'allowance', ai: pub(st) }, 429) };
  return { ok: true, ctx: { w, store, mo, feature, units, st } };
}

// After the call. answered: the person got a result, so the use counts. usd: what the call cost, counted either way.
export async function commit(ctx, { answered = true, usd = 0 } = {}) {
  const { w, store, mo, feature } = ctx, key = 'm:' + mo + ':' + w.id;
  const rec = (await store.get(key, { type: 'json' }).catch(() => null)) || { n: 0, usd: 0, by: {} };
  const units = answered ? ctx.units : 0;
  rec.n = (rec.n || 0) + units; rec.usd = Math.round(((rec.usd || 0) + usd) * 1e6) / 1e6;
  rec.by = rec.by || {}; if (answered) rec.by[feature] = (rec.by[feature] || 0) + 1;
  rec.kind = w.kind; rec.name = w.name; rec.last = Date.now();
  await store.setJSON(key, rec);
  if (answered && feature === 'plan' && ctx.st.firstPlanFree) await store.setJSON('f:' + w.id, { at: Date.now() });
  const limit = ctx.st.limit, used = rec.n;
  return { ...pub(ctx.st), used, left: Math.max(0, limit - used), firstPlanFree: ctx.st.firstPlanFree && !(answered && feature === 'plan') };
}

export async function shared(getStore, feature, usd) {
  if (!usd) return;
  const store = getStore('aiuse'), key = 'm:' + monthOf() + ':shared';
  const rec = (await store.get(key, { type: 'json' }).catch(() => null)) || { usd: 0, by: {} };
  rec.usd = Math.round(((rec.usd || 0) + usd) * 1e6) / 1e6; rec.by[feature] = (rec.by[feature] || 0) + 1; rec.kind = 'shared';
  await store.setJSON(key, rec).catch(() => {});
}

// Forget one person when their account is deleted: their counts for this and past months, plan changes and free-plan mark.
export async function dropUsage(store, id) {
  const now = new Date();
  for (let i = 0; i < 24; i++) await store.delete('m:' + new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7) + ':' + id);
  await store.delete('o:' + id); await store.delete('f:' + id);
}
