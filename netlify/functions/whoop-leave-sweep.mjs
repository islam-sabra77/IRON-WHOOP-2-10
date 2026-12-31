// Every hour: finishes disconnects that WHOOP couldn't be told about at the time (see ../lib/whoop-leave.mjs).
import { getStore } from '@netlify/blobs';
import { finishLeave } from '../lib/whoop-leave.mjs';
import { keysOf } from '../lib/whoop-members.mjs';

export default async () => {
  const whoop = getStore('whoop'), usage = getStore('usage'), out = [];
  for (const id of (await keysOf(whoop, 'bye:')).slice(0, 50)) {
    const rec = await whoop.get(id, { type: 'json' });
    if (rec && Date.now() - rec.q > 120e3) out.push(await finishLeave(whoop, usage, id, { later: true })); // younger ones may still be under way
  }
  return new Response(String(out.length));
};
export const config = { schedule: '41 * * * *' };
