// Who is behind each saved WHOOP login, so the reports page counts people instead of logins.
//
// IRON keeps one WHOOP login per IRON key, so one member can own several: the website, the iPhone app, and old ones
// left behind by a reconnect. The owner of a login is noted once, as a scrambled (hashed) WHOOP user number.
//
// Counting only ever reads the saved logins. It never refreshes, changes or deletes one: WHOOP replaces the refresh
// token on every use, so touching a login here could disconnect the member who is using it. Logins whose owner stays
// unknown are asked about one at a time, in the background, by whoop-owners.mjs.
//
// Storage (Netlify Blobs store "usage"):
//   lu:<login>   { u, x? }   the owner of a login; x is the login's expiry when WHOOP access was withdrawn.
//                            A login that is used again gets a new expiry, so it counts again by itself.
//   ck:<login>   { n, t, ... }  what the background check found; x is the expiry of a login WHOOP has ended for good
//   dw:<phone>   { k, u }    older notes of the same thing, one per phone; used to fill in lu: for past logins
import { hashKey, retryIn, API } from './whoop-token.mjs';

const DAY = 864e5, TOKEN_LIFE = 3480e3; // a login's expiry is saved as "now + 3,600 s - 120 s" each time it is used
export const sha = async (s) => (await hashKey(s)).slice(0, 24);
export const lastUse = (tok) => (tok.exp || 0) - TOKEN_LIFE;
export const loginOf = (tokKey) => tokKey.replace(/^tok:/, '').slice(0, 16);
export const keysOf = async (store, prefix) => { const r = await store.list({ prefix }); return (r && r.blobs ? r.blobs : []).map((b) => b.key); };
const isMember = (u) => typeof u === 'string' && /^[a-f0-9]{24}$/.test(u); // older notes can hold a login id ("c…") instead of a member
export async function getAll(store, keys) {
  const out = [];
  for (let i = 0; i < keys.length; i += 25) out.push(...await Promise.all(keys.slice(i, i + 25).map((k) => store.get(k, { type: 'json' }).catch(() => null))));
  return out;
}

export const dayOf = (t) => new Date(t).toISOString().slice(0, 10);
// One marker per phone (d) or member (w) per day, and the first day each was seen.
export async function mark(store, kind, id, day) {
  const k = (kind === 'd' ? 'a:' : 'wa:') + day + ':' + id;
  if (await store.get(k)) return;
  await store.setJSON(k, 1);
  const first = (kind === 'd' ? 'd:' : 'w:') + id;
  if (!(await store.get(first))) {
    await store.setJSON(first, { f: day });
    if (kind === 'd' && !(await store.get('start'))) await store.setJSON('start', { day });
  }
}

const memberId = (n) => sha('iron-whoop|' + n);
// The member behind a fresh access token, or null when WHOOP doesn't say. A connection made before IRON asked for the
// profile can't read it, so there the member's latest day says whose it is.
// busy: WHOOP wants fewer calls; seconds until it answers again.
export async function whose(accessToken) {
  const ask = (path) => fetch(API + path, { headers: { Authorization: 'Bearer ' + accessToken, 'User-Agent': 'IRON/1.0' }, signal: AbortSignal.timeout(3000) });
  try {
    let r = await ask('/v2/user/profile/basic'), j = r.ok ? await r.json() : null;
    if (r.status === 401 || r.status === 403) { r = await ask('/v2/cycle?limit=1'); j = r.ok ? ((await r.json()).records || [])[0] : null; }
    return { u: j && j.user_id != null ? await memberId(j.user_id) : null, busy: r.status === 429 ? retryIn(r) : 0, down: r.status >= 500 };
  } catch { return { u: null, busy: 0, down: true }; }
}
export const askOwner = async (accessToken) => (await whose(accessToken)).u;
export const noteOwner = (usage, login, u) => usage.setJSON('lu:' + login, { u });
// Owners from the older notes, by login.
export const olderOwners = async (usage) => new Map((await getAll(usage, await keysOf(usage, 'dw:'))).filter((d) => d && isMember(d.u)).map((d) => [d.k, d.u]));
// The same for a login that was last used some time ago: its member counts as seen since that day.
export async function noteFound(usage, login, u, used) {
  await noteOwner(usage, login, u);
  if (used > 0 && !(await usage.get('w:' + u))) await usage.setJSON('w:' + u, { f: dayOf(used) });
}

// The owner of the login a phone is using now. Asks WHOOP once per login, and only while its access token is fresh.
export async function ownerOf(whoop, usage, whoopKey, phone) {
  const id = 'tok:' + (await hashKey(whoopKey)), tok = await whoop.get(id, { type: 'json' });
  if (!tok) return null;
  const known = await usage.get('lu:' + loginOf(id), { type: 'json' });
  if (known && isMember(known.u)) return known.u;
  const older = phone && (await usage.get('dw:' + phone, { type: 'json' }));
  if (older && older.k === loginOf(id) && isMember(older.u)) { await noteOwner(usage, loginOf(id), older.u); return older.u; }
  if (!tok.at || !(Date.now() < tok.exp)) return null; // try again on another day
  const u = await askOwner(tok.at);
  if (u) await noteOwner(usage, loginOf(id), u);
  return u;
}

// At a sync WHOOP's own records say whose login it is (user_id), so this asks WHOOP nothing. Marks the member as seen today.
export async function noteSync(usage, login, records) {
  const rec = records.find((x) => x && x.user_id != null);
  if (!rec) return; // nothing recorded yet
  const u = await memberId(rec.user_id), known = await usage.get('lu:' + login, { type: 'json' });
  if (!known || known.u !== u) await noteOwner(usage, login, u);
  await mark(usage, 'w', u, dayOf(Date.now()));
}

// After a member disconnects, WHOOP withdraws IRON's access for them, so their logins on other phones stop working too.
export async function endMember(whoop, usage, login, u) {
  if (!isMember(u)) return;
  const keys = await keysOf(whoop, 'tok:'), notes = await getAll(usage, keys.map((k) => 'lu:' + loginOf(k)));
  for (let i = 0; i < keys.length; i++) if (notes[i] && notes[i].u === u && loginOf(keys[i]) !== login) {
    const tok = await whoop.get(keys[i], { type: 'json' });
    if (tok) await usage.setJSON('lu:' + loginOf(keys[i]), { u, x: tok.exp || 0 });
  }
}

// Members connected now, each counted once however many logins they have.
//   members   people with at least one working login
//   week, idle   of those, how many used WHOOP in IRON in the last 7 days, and how many not for 30 days
//   logins    their working logins (website, iPhone app, older ones)
//   leaving   disconnects that WHOOP still has to be told about
//   ended     logins that stopped working: their owner disconnected, or WHOOP ended them
//   unknown   logins whose owner isn't known yet; unknownWeek of them were used in the last 7 days; unknownLast is the newest use
export async function census(whoop, usage, now = Date.now()) {
  const keys = await keysOf(whoop, 'tok:'), toks = await getAll(whoop, keys), notes = await getAll(usage, keys.map((k) => 'lu:' + loginOf(k)));
  let older = null, asked = 0;
  const last = new Map(), out = { members: 0, week: 0, idle: 0, logins: 0, ended: 0, unknown: 0, unknownWeek: 0, unknownLast: null };
  for (let i = 0; i < keys.length; i++) {
    const tok = toks[i], login = loginOf(keys[i]); let note = notes[i];
    if (!tok) continue; // disconnected while this was counting
    if (!note || !isMember(note.u)) {
      if (!older) older = await olderOwners(usage);
      let u = older.get(login) || null;
      if (!u && tok.at && now < tok.exp && asked++ < 10) u = await askOwner(tok.at);
      note = u ? { u } : await usage.get('ck:' + login, { type: 'json' }).catch(() => null);
      if (u) await noteFound(usage, login, u, lastUse(tok)).catch(() => {});
      else if (note && note.x !== (tok.exp || 0)) note = null; // used again since, or never ended
    }
    const used = Math.min(now, lastUse(tok));
    if (!note) { out.unknown++; if (now - used < 7 * DAY) out.unknownWeek++; if (tok.exp && used > (out.unknownLast || 0)) out.unknownLast = used; continue; }
    if (note.x != null && note.x === (tok.exp || 0)) { out.ended++; continue; }
    out.logins++; last.set(note.u, Math.max(last.get(note.u) || 0, used));
  }
  out.members = last.size; out.leaving = (await keysOf(whoop, 'bye:')).length;
  for (const t of last.values()) { if (now - t < 7 * DAY) out.week++; if (now - t >= 30 * DAY) out.idle++; }
  return out;
}
