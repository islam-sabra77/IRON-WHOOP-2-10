// Finds out whose the WHOOP logins without a known owner are, so the reports page can give one exact number.
//
// Most logins name their owner at their next sync. One that nobody opens any more never would, so this asks WHOOP, in
// the background, one login an hour (whoop-leave-sweep.mjs runs it). Asking needs a working access token, and a new one retires the saved login, so:
//   - only a login with no known owner, that no phone has used for a day, and never while a phone is using it
//   - the renewed login is saved before anything else is done with it, by the same code the phones use
//   - a login that has its owner is never touched again; one that gives no answer is tried 3 times, a day apart
//   - when WHOOP wants fewer calls or is down, everything stops for a while
// A login WHOOP rejects for good leaves the count. It isn't deleted, and it counts again if it is ever used again.
//
// Storage (Netlify Blobs store "usage"):
//   ck:<login>   { e, n, t, until?, x? }   e: the login as it was saved (its expiry), n: times renewed, t: last try,
//                                          until: its access token works till then, x: the same as e when WHOOP ended it
//   ckwait       { until }              WHOOP is busy or down
import { WhoopAuthError, WhoopTempError, checkFlag, readNow, refresh } from './whoop-token.mjs';
import { keysOf, loginOf, lastUse, whose, noteFound, olderOwners } from './whoop-members.mjs';

const DAY = 864e5, TRIES = 3;

/** Asks about one login. Answers what it did: none, found, ended, silent, skipped, or waiting. */
export async function findOwner(whoop, usage, now = Date.now()) {
  const hold = await usage.get('ckwait', { type: 'json' });
  if (hold && now < hold.until) return 'waiting';
  const have = new Set((await keysOf(usage, 'lu:')).map((k) => k.slice(3)));
  const open = (await keysOf(whoop, 'tok:')).filter((k) => !have.has(loginOf(k)));
  if (!open.length) return 'none';
  const older = await olderOwners(usage);
  let pick = null;
  for (const id of open) {
    const login = loginOf(id), tok = await whoop.get(id, { type: 'json' });
    if (!tok) continue;
    if (older.has(login)) { await noteFound(usage, login, older.get(login), lastUse(tok)); continue; }
    const exp = tok.exp || 0, was = await usage.get('ck:' + login, { type: 'json' }), ck = was && was.e === exp ? was : { e: exp, n: 0, t: 0 }; // used again since: starts over
    const works = now < (ck.until || 0);
    if (ck.x != null || (now - ck.t < DAY && !works)) continue;
    const fresh = !!tok.at && (works || now < exp);
    if (!fresh && (ck.n >= TRIES || now - lastUse(tok) < DAY)) continue;
    if (!pick || ck.t < pick.ck.t) pick = { id, login, tok, ck, fresh };
  }
  return pick ? askAbout(whoop, usage, pick, now) : 'none';
}

async function askAbout(whoop, usage, { id, login, tok, ck, fresh }, now) {
  const note = (o) => usage.setJSON('ck:' + login, Object.assign(ck, { t: now }, o));
  const pause = async (seconds) => { await usage.setJSON('ckwait', { until: now + Math.min(864e5, Math.max(9e5, seconds * 1000)) }); return 'waiting'; };
  const exp = tok.exp || 0;
  if (!fresh) {
    const lower = await checkFlag(whoop, id);
    if (!lower) return 'skipped';
    try {
      const saved = await readNow(whoop, id);
      if (!saved || saved.rt !== tok.rt || (saved.exp || 0) !== exp) return 'skipped'; // used or disconnected meanwhile
      await note({ n: ck.n + 1 }); // before the try, so one that is cut short counts too
      const session = { store: whoop, id, tok: saved, refreshed: false };
      try { await refresh(session, { quiet: true }); } catch (e) {
        if (e instanceof WhoopAuthError) {
          const still = await readNow(whoop, id);
          if (!still || still.rt !== tok.rt) return 'skipped';
          await note({ x: exp });
          return 'ended';
        }
        if (e instanceof WhoopTempError && e.http === 429) { await note({ n: ck.n - 1, t: 0 }); return pause(e.wait); }
        return pause(3600);
      }
      tok = session.tok;
      await note({ until: now + 3000e3 });
    } finally { await lower(); }
  }
  const { u, busy, down } = await whose(tok.at);
  if (u) { await noteFound(usage, login, u, Math.min(now, exp - 3480e3)); await usage.delete('ck:' + login).catch(() => {}); return 'found'; }
  if (busy) return pause(busy);
  if (down) return pause(900);
  await note({ until: 0 }); // WHOOP answered, but without saying who
  return 'silent';
}
