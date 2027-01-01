// Passkey accounts for cloud backup.
// A passkey (Face ID, fingerprint or device PIN) signs you in on a new phone. Your sync code travels
// with it only in encrypted form: it is wrapped with a key that never leaves your passkey (WebAuthn PRF),
// so this server stores data it cannot read.
//   POST /api/passkey?step=reg-options             -> registration options
//   POST /api/passkey?step=reg-verify   {response, wrapped?}
//   POST /api/passkey?step=auth-options            -> sign-in options
//   POST /api/passkey?step=auth-verify  {response, wrapped?} -> { ok, wrapped }
//   POST /api/passkey?step=drop   with x-iron-session and/or x-iron-sync -> deletes the passkeys of that account and backup
// Made while signed in to an IRON account (x-iron-session), the passkey also signs in to that account: auth-verify
// then returns { token, username, email, syncKey } as a password sign-in does, and deleting the account deletes it.
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
import { open, newSession, fromSession, pub, userKey } from '../lib/acct-core.mjs';
import { linkPasskey, dropPasskeys, backupOwner, passkeyUser } from '../lib/passkey-core.mjs';
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const b64 = (u8) => Buffer.from(u8).toString('base64');
const unb64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));
const okWrapped = (w) => w == null || (typeof w === 'object' && typeof w.iv === 'string' && typeof w.ct === 'string' && w.ct.length < 2000);

export default async (req) => {
  { const lim = await rateLimit(getStore('limits'), req, 'passkey', 20, 200); if (lim) return lim; }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const step = new URL(req.url).searchParams.get('step');
  const rpID = (req.headers.get('host') || '').split(':')[0];
  const origin = req.headers.get('origin') || '';
  let originOk = false; try { originOk = new URL(origin).hostname === rpID; } catch {}
  if (!rpID || !originOk) return json({ error: 'origin' }, 400);
  const store = getStore('passkeys');
  const keepChallenge = async (c, type) => store.setJSON('chal:' + c, { t: Date.now(), type });
  const useChallenge = (type) => async (c) => { const v = await store.get('chal:' + c, { type: 'json' }); await store.delete('chal:' + c); return !!v && v.type === type && Date.now() - v.t < 5 * 60_000; };
  let body = {}; try { body = await req.json(); } catch {}

  if (step === 'reg-options') {
    const ses = await fromSession(getStore('accounts'), req), label = ses ? pub(ses.acct).username : 'IRON backup';
    const options = await generateRegistrationOptions({ rpName: 'IRON', rpID, userName: label, userDisplayName: ses ? label : 'IRON', attestationType: 'none',
      ...(ses ? { userID: passkeyUser(ses.acct.u) } : {}),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' } });
    await keepChallenge(options.challenge, 'reg');
    return json({ options });
  }
  if (step === 'reg-verify') {
    if (!body.response || !okWrapped(body.wrapped)) return json({ error: 'bad_body' }, 400);
    let v; try { v = await verifyRegistrationResponse({ response: body.response, expectedChallenge: useChallenge('reg'), expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: !!req.headers.get('x-iron-session') }); } catch (e) { return json({ error: 'verify', detail: e.message }, 400); }
    if (!v.verified) return json({ error: 'verify' }, 400);
    const c = v.registrationInfo.credential, ses = await fromSession(getStore('accounts'), req);
    await store.setJSON('cred:' + c.id, { publicKey: b64(c.publicKey), counter: c.counter, transports: c.transports || [], wrapped: body.wrapped || null, created: Date.now(), ...(ses ? { u: ses.acct.u } : {}) });
    const owner = ses ? ses.acct.u : backupOwner(req); if (owner) await linkPasskey(store, owner, c.id);
    return json({ ok: true, id: c.id, account: !!ses });
  }
  if (step === 'auth-options') {
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'required', allowCredentials: [] });
    await keepChallenge(options.challenge, 'auth');
    return json({ options });
  }
  if (step === 'auth-verify') {
    if (!body.response || !body.response.id || !okWrapped(body.wrapped)) return json({ error: 'bad_body' }, 400);
    const rec = await store.get('cred:' + body.response.id, { type: 'json' });
    if (!rec) return json({ error: 'unknown_passkey' }, 404);
    let v; try { v = await verifyAuthenticationResponse({ response: body.response, expectedChallenge: useChallenge('auth'), expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: !!rec.u,
      credential: { id: body.response.id, publicKey: unb64(rec.publicKey), counter: rec.counter, transports: rec.transports } }); } catch (e) { return json({ error: 'verify', detail: e.message }, 400); }
    if (!v.verified) return json({ error: 'verify' }, 400);
    rec.counter = v.authenticationInfo.newCounter; rec.last = Date.now();
    if (body.wrapped) rec.wrapped = body.wrapped;
    await store.setJSON('cred:' + body.response.id, rec);
    if (rec.u) {
      const accts = getStore('accounts'), acct = await accts.get(userKey(rec.u), { type: 'json' });
      if (acct && acct.verified) {
        acct.last = Date.now(); const token = await newSession(accts, acct); await accts.setJSON(userKey(acct.u), acct);
        return json({ ok: true, wrapped: rec.wrapped, token, ...pub(acct), syncKey: open(acct.u, acct.box) });
      }
    }
    return json({ ok: true, wrapped: rec.wrapped });
  }
  // "Delete my data": every passkey of this account, and of this backup, stops working. The account itself stays.
  if (step === 'drop') {
    const ses = await fromSession(getStore('accounts'), req), owners = [ses && ses.acct.u, backupOwner(req)].filter(Boolean);
    if (!owners.length) return json({ error: 'signed_out' }, 401);
    for (const o of owners) await dropPasskeys(store, o);
    return json({ ok: true });
  }
  return json({ error: 'step' }, 400);
};
export const config = { path: '/api/passkey' };
