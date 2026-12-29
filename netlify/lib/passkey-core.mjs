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
