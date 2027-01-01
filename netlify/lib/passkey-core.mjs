import { createHash } from 'node:crypto';

// The id a phone files an account's passkey under. It is always the same for one account, so adding a passkey again
// replaces the one the phone already has, also one left behind by a deleted account or by an add that didn't finish.
// Without it the phone collects passkeys with the same name, and only the newest may still work.
export const passkeyUser = (u) => new Uint8Array(createHash('sha256').update('iron-passkey:' + u).digest());

// Which passkeys belong to which account, so deleting the account deletes them too.
const own = (u) => 'own:' + u;
export async function linkPasskey(store, u, id) {
  const ids = (await store.get(own(u), { type: 'json' })) || [];
  if (!ids.includes(id)) await store.setJSON(own(u), [...ids, id].slice(-20));
}
export async function dropPasskeys(store, u) {
  for (const id of (await store.get(own(u), { type: 'json' })) || []) await store.delete('cred:' + id);
  await store.delete(own(u));
}
