// Every 10 minutes: asks WHOOP about one login whose owner isn't known, until there are none (see ../lib/whoop-owners.mjs).
// Only on the real site: test copies share its storage and must never touch a member's login. Netlify runs schedules on
// the published site alone, and this makes sure of it.
import { getStore } from '@netlify/blobs';
import { findOwner } from '../lib/whoop-owners.mjs';

export default async (req, context) => {
  const where = context && context.deploy && context.deploy.context;
  if (where && where !== 'production') return new Response('test copy');
  return new Response(await findOwner(getStore('whoop'), getStore('usage')));
};
export const config = { schedule: '*/10 * * * *' };
