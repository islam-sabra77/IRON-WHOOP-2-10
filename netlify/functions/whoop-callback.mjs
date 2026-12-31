// WHOOP sends you back here after you approve access.
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
import { askOwner, noteOwner, loginOf, mark, dayOf } from '../lib/whoop-members.mjs';
// WHOOP app keys. The secret must live in Netlify environment variables.
const CLIENT_ID = process.env.WHOOP_CLIENT_ID || '7cd8e320-a15a-42d9-a4e8-c913b1eff798';
const CLIENT_SECRET = process.env.WHOOP_CLIENT_SECRET; // set in Netlify → Environment variables (never in code)

const TOKEN = 'https://api.prod.whoop.com/oauth/oauth2/token';
const hash = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');
// the iPhone app opened this sign-in, so hand the result back to the app; otherwise back to the site
const backTo = (app) => (q) => new Response(null, { status: 302, headers: { Location: (app ? 'trainiron://back?' : '/?') + q } });
export default async (req) => {
  { const lim = await rateLimit(getStore('limits'), req, 'whoop-callback', 10, 50); if (lim) return lim; }
  const url = new URL(req.url), store = getStore('whoop');
  const state = url.searchParams.get('state'), pending = state && /^[a-f0-9]{32}$/.test(state) ? await store.get('state:' + state, { type: 'json' }) : null;
  const back = backTo(pending && pending.app);
  if (!CLIENT_SECRET) return back('whoop=error&reason=missing_secret_in_netlify');
  const err = url.searchParams.get('error');
  if (err) return back('whoop=error&reason=' + encodeURIComponent(err));
  const code = url.searchParams.get('code');
  if (!code || !pending || Date.now() - pending.t > 15 * 60 * 1000) return back('whoop=error&reason=state');
  await store.delete('state:' + state);
  const r = await fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: url.origin + '/api/whoop-callback' }) });
  if (!r.ok) return back('whoop=error&reason=token_' + r.status);
  const t = await r.json();
  if (!t.refresh_token) return back('whoop=error&reason=no_refresh_token');
  const id = 'tok:' + (await hash(pending.k));
  await store.setJSON(id, { rt: t.refresh_token, at: t.access_token, exp: Date.now() + ((t.expires_in || 3600) - 120) * 1000 });
  // note whose login this is (a scrambled WHOOP user number), so the reports page counts a member with several logins once
  try { const usage = getStore('usage'), u = await askOwner(t.access_token); if (u) { await noteOwner(usage, loginOf(id), u); await mark(usage, 'w', u, dayOf(Date.now())); } else await usage.delete('lu:' + loginOf(id)); } catch { /* counting never stops a connection */ }
  return back('whoop=connected');
};
export const config = { path: '/api/whoop-callback' };
