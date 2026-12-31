// Shared WHOOP token handling for the IRON functions.
//
// WHOOP rotates the refresh token on every successful refresh and retires the old one at once,
// so a rotation that isn't saved, or a saved login thrown away over a temporary error, costs a
// full reconnect from the phone. Only an explicit "invalid_grant" from WHOOP (the login was
// revoked or has expired for good) may end a connection. Rate limits, WHOOP outages, network
// errors and a missing or wrong client secret keep the saved login and are reported as temporary.
//
// The Blobs store is passed in, so this module has no Netlify import of its own.

const TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token';
export const API = 'https://api.prod.whoop.com/developer';
export const CLIENT_ID = process.env.WHOOP_CLIENT_ID || '7cd8e320-a15a-42d9-a4e8-c913b1eff798';
const USER_AGENT = 'IRON/1.0';

/** WHOOP rejected the saved login; the device has to connect again. */
export class WhoopAuthError extends Error {}
/** Something failed that may work next time. The saved login must be kept. */
export class WhoopTempError extends Error {}

export const hashKey = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
  .map((b) => b.toString(16).padStart(2, '0')).join('');

/** Loads the saved login for a device key, or null when there is none. */
export async function openSession(store, deviceKey) {
  if (!deviceKey || deviceKey.length < 32) return null;
  const id = 'tok:' + (await hashKey(deviceKey));
  const tok = await store.get(id, { type: 'json' });
  if (!tok) return null;
  return { store, id, tok, refreshed: false };
}

export async function dropSession(session) {
  await session.store.delete(session.id);
}

async function postRefresh(refreshToken) {
  const secret = process.env.WHOOP_CLIENT_SECRET;
  // A missing secret is a setup problem, never the device's fault.
  if (!secret) throw new WhoopTempError('WHOOP_CLIENT_SECRET is not set');
  let r;
  try {
    r = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT },
      // scope=offline is required, or WHOOP returns no replacement refresh token.
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: CLIENT_ID, client_secret: secret, scope: 'offline' }),
    });
  } catch (e) {
    throw new WhoopTempError('token endpoint unreachable: ' + e.message);
  }
  if (r.ok) {
    try { return await r.json(); } catch { throw new WhoopTempError('token answer was not JSON'); }
  }
  const body = await r.text().catch(() => '');
  let code = '';
  try { code = JSON.parse(body).error || ''; } catch { /* not JSON */ }
  if (code === 'invalid_grant') throw new WhoopAuthError('refresh token rejected');
  throw new WhoopTempError('refresh failed: ' + r.status + ' ' + (code || body.slice(0, 120)));
}

async function refresh(session) {
  // One refresh per request: parallel pulls share the session, and a second refresh would send a
  // token WHOOP has already rotated away.
  if (session.refreshed) throw new WhoopAuthError('still unauthorized after refreshing');
  session.refreshed = true;
  const t = await postRefresh(session.tok.rt);
  if (!t || !t.access_token) throw new WhoopTempError('refresh answer had no access token');
  session.tok.at = t.access_token;
  if (t.refresh_token) session.tok.rt = t.refresh_token;
  session.tok.exp = Date.now() + ((t.expires_in || 3600) - 120) * 1000;
  // Save before use: an unsaved rotation locks the device out on the next request.
  await session.store.setJSON(session.id, session.tok);
}

/** Makes sure the session holds a fresh access token. */
export async function ensureFresh(session) {
  if (!session.tok.at || Date.now() > session.tok.exp) await refresh(session);
}

/** Fetches a WHOOP URL, refreshing once if the access token has expired or is rejected. */
export async function authedFetch(session, url) {
  await ensureFresh(session);
  const send = async () => {
    try { return await fetch(url, { headers: { Authorization: 'Bearer ' + session.tok.at, 'User-Agent': USER_AGENT } }); }
    catch (e) { throw new WhoopTempError('whoop unreachable: ' + e.message); }
  };
  let r = await send();
  if (r.status === 401) {
    await refresh(session);
    r = await send();
    if (r.status === 401) throw new WhoopAuthError('unauthorized after refresh');
  }
  return r;
}

/** Walks a paginated WHOOP collection. A non-OK page throws WhoopTempError with .status set. */
export async function pull(session, path, { start, end, maxPages = 6, limit = 25 } = {}) {
  const out = [], seen = new Set();
  let next = null, pages = 0;
  do {
    const u = new URL(API + path);
    u.searchParams.set('limit', String(limit));
    if (start) u.searchParams.set('start', start);
    if (end) u.searchParams.set('end', end);
    if (next) u.searchParams.set('nextToken', next);
    const r = await authedFetch(session, u);
    if (!r.ok) {
      const e = new WhoopTempError(path + ' -> HTTP ' + r.status); e.status = r.status;
      // X-RateLimit-Reset: the seconds until WHOOP answers again
      if (r.status === 429) e.retryAfter = Math.ceil(Number(r.headers.get('x-ratelimit-reset') || r.headers.get('retry-after'))) || 60;
      throw e;
    }
    const j = await r.json();
    for (const x of j.records || []) out.push(x);
    next = j.next_token; pages++;
    // A repeated cursor would otherwise loop until the function times out.
    if (next && seen.has(next)) break;
    if (next) seen.add(next);
  } while (next && pages < maxPages);
  return out;
}
