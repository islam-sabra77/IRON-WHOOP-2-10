import { createHash } from 'node:crypto';

// The id a phone files an account's passkey under. It is always the same for one account, so adding a passkey again
// replaces the one the phone already has, also one left behind by a deleted account or by an add that didn't finish.
// Without it the phone collects passkeys with the same name, and only the newest may still work.
export const passkeyUser = (u) => new Uint8Array(createHash('sha256').update('iron-passkey:' + u).digest());

// Which passkeys belong to whom, so deleting the account or the data deletes them too.
const own = (u) => 'own:' + u;
// The owner is an account's username, or, for a passkey made without an account, the cloud backup it opens.
export const backupOwner = (req) => { const t = (req.headers.get('x-iron-sync') || '').trim(); return /^[a-f0-9]{64}$/.test(t) ? 'b:' + createHash('sha256').update(t).digest('hex') : null; };
export async function linkPasskey(store, u, id) {
  const ids = (await store.get(own(u), { type: 'json' })) || [];
  if (!ids.includes(id)) await store.setJSON(own(u), [...ids, id].slice(-20));
}
export async function dropPasskeys(store, u) {
  for (const id of (await store.get(own(u), { type: 'json' })) || []) await store.delete('cred:' + id);
  await store.delete(own(u));
}
