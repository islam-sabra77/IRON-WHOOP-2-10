// Disconnecting WHOOP: IRON forgets the login at once, and withdraws its access at WHOOP.
//
// WHOOP only accepts the withdrawal with a working access token, and those last an hour. So the login is first moved
// out of reach of every phone (tok: -> bye:), then given a fresh token if it needs one, then used to withdraw access.
// If WHOOP can't be reached, the bye: record stays and whoop-leave-sweep.mjs tries again every hour, for 7 days at most.
//
// Withdrawing ends IRON's access for that member as a whole, so their other phones have to connect again. That is what
// disconnecting promises. A later try must not do that to someone who has come back: it withdraws nothing when the
// member has used WHOOP in IRON since they disconnected.
//
// Storage (Netlify Blobs store "whoop"):
//   bye:<login>   { rt, at, exp, t, q, u? }   t: when they disconnected, q: when the server heard, u: scrambled member id
import { API, WhoopAuthError, ensureFresh, readLatest } from './whoop-token.mjs';
import { loginOf, keysOf, getAll, askOwner, endMember, lastUse } from './whoop-members.mjs';

const KEEP = 7 * 864e5;
const login = (id) => id.replace(/^bye:/, 'tok:');

/** Takes the login away from the phone. ago: seconds since the member disconnected, when the phone was offline then. */
export async function startLeave(whoop, usage, tokId, ago = 0, now = Date.now()) {
  const tok = await readLatest(whoop, tokId); // it may have been renewed a moment ago
  if (!tok) return null;
  const id = tokId.replace(/^tok:/, 'bye:'), note = await usage.get('lu:' + loginOf(tokId), { type: 'json' }).catch(() => null);
  await whoop.setJSON(id, { rt: tok.rt, at: tok.at, exp: tok.exp, t: now - ago * 1000, q: now, ...(note && note.u ? { u: note.u } : {}) });
  await whoop.delete(tokId);
  return id;
}

/** Has this member used WHOOP in IRON since they disconnected? 'maybe' when a login used since then has no known owner. */
async function cameBack(whoop, usage, rec) {
  const keys = await keysOf(whoop, 'tok:'), toks = await getAll(whoop, keys), notes = await getAll(usage, keys.map((k) => 'lu:' + loginOf(k)));
  let maybe = false;
  for (let i = 0; i < keys.length; i++) {
    if (!toks[i] || lastUse(toks[i]) <= rec.t) continue;
    const u = notes[i] && notes[i].u;
    if (u && rec.u) { if (u === rec.u) return 'yes'; } else maybe = true;
  }
  return maybe ? 'maybe' : 'no';
}

/** Withdraws access. Answers done, over (nothing left to withdraw), back (they reconnected) or wait (try again later). */
export async function finishLeave(whoop, usage, id, { later = false, now = Date.now() } = {}) {
  const rec = await whoop.get(id, { type: 'json' });
  if (!rec) return 'over';
  const drop = async (how) => { await whoop.delete(id); await usage.delete('lu:' + loginOf(login(id))).catch(() => {}); return how; };
  if (now - rec.q > KEEP) return drop('over');
  const session = { store: whoop, id, tok: rec, refreshed: false }; // a renewed token is saved in the bye: record
  try {
    await ensureFresh(session);
    if (later) {
      if (!rec.u) { rec.u = (await askOwner(rec.at)) || undefined; if (rec.u) await whoop.setJSON(id, rec); }
      const back = await cameBack(whoop, usage, rec);
      if (back === 'yes') return drop('back');
      if (back === 'maybe') return 'wait';
    }
    const withdraw = () => fetch(API + '/v2/user/access', { method: 'DELETE', headers: { Authorization: 'Bearer ' + rec.at, 'User-Agent': 'IRON/1.0' }, signal: AbortSignal.timeout(6000) });
    let r = await withdraw();
    if (r.status === 401) { rec.exp = 0; await ensureFresh(session); r = await withdraw(); } // WHOOP ended the token early
    if (r.status === 401) return drop('over');
    if (!r.ok) return 'wait';
    // the user count: their logins on other phones have just stopped working too
    if (rec.u) await endMember(whoop, usage, loginOf(login(id)), rec.u).catch(() => {});
    return drop('done');
  } catch (e) {
    return e instanceof WhoopAuthError ? drop('over') : 'wait'; // rejected: this login's access has already ended
  }
}
