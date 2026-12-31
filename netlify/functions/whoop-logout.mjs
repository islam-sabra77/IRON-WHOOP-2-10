// Disconnects WHOOP: forgets the saved login and withdraws IRON's access at WHOOP (see ../lib/whoop-leave.mjs).
//   POST /api/whoop-logout  header x-iron-key, and x-iron-ago: <seconds> when the phone was offline at the time
// Answers { ok, done }: ok means disconnected in IRON; done is false while WHOOP still has to be told.
import { getStore } from '@netlify/blobs';
import { hashKey } from '../lib/whoop-token.mjs';
import { startLeave, finishLeave } from '../lib/whoop-leave.mjs';

export default async (req) => {
  const k = req.headers.get('x-iron-key') || '', ago = Math.min(90 * 86400, Math.max(0, parseInt(req.headers.get('x-iron-ago') || '0', 10) || 0));
  let done = true;
  if (k.length >= 32) {
    const whoop = getStore('whoop'), usage = getStore('usage'), id = await startLeave(whoop, usage, 'tok:' + (await hashKey(k)), ago);
    // heard late: the member may have connected again since, so it's checked like a later try
    if (id) done = (await finishLeave(whoop, usage, id, { later: ago > 60 }).catch(() => 'wait')) !== 'wait';
  }
  return new Response(JSON.stringify({ ok: true, done }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
};
export const config = { path: '/api/whoop-logout' };
