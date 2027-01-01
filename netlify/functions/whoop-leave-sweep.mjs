// Every hour, two small jobs in one run, so they cost no more than one:
//   1. finishes disconnects that WHOOP couldn't be told about at the time (see ../lib/whoop-leave.mjs)
//   2. asks WHOOP about one login whose owner isn't known; with none left it only lists names (see ../lib/whoop-owners.mjs)
import { getStore } from '@netlify/blobs';
import { finishLeave } from '../lib/whoop-leave.mjs';
import { findOwner } from '../lib/whoop-owners.mjs';
import { keysOf } from '../lib/whoop-members.mjs';

export default async (req, context) => {
  const whoop = getStore('whoop'), usage = getStore('usage'), t0 = Date.now(), out = [];
  for (const id of (await keysOf(whoop, 'bye:')).slice(0, 50)) {
    const rec = await whoop.get(id, { type: 'json' });
    if (rec && Date.now() - rec.q > 120e3) out.push(await finishLeave(whoop, usage, id, { later: true })); // younger ones may still be under way
  }
  // Only on the real site: test copies share its storage and must never touch a member's login. Netlify runs schedules on
  // the published site alone, and this makes sure of it. A run may take 30 seconds, and a renewal is never started late.
  const where = context && context.deploy && context.deploy.context;
  const owner = where && where !== 'production' ? 'test copy' : Date.now() - t0 > 8e3 ? 'next hour' : await findOwner(whoop, usage).catch(() => 'failed');
  return new Response(out.length + ' ' + owner);
};
export const config = { schedule: '41 * * * *' };
