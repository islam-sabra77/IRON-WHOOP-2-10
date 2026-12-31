// Coach mode: a private two-way link between one coach and one client.
// Both phones encrypt with a key that lives only in the invite link's #fragment, so this server stores boxes it can't read.
//   POST   /api/coachlink  { op:'new' }                -> { id, tok, inv }   (coach; tok is the coach's token, inv is for the invite link)
//   POST   /api/coachlink  { op:'join', id, inv }      -> { tok }            (client; works once, within 30 days)
//   POST   /api/coachlink  { op:'open', id, inv }      -> { ok }             (the client's phone, when the invite is opened; the coach sees it)
//   PUT    /api/coachlink?id=&box=plan  header x-cl-tok (coach)  body { enc }   the plan the coach sends
//   PUT    /api/coachlink?id=&box=data  header x-cl-tok (client) body { enc }   the client's progress
//   PUT    /api/coachlink?id=&box=reply header x-cl-tok (coach)  body { enc }   the coach's notes on the client's videos
//   PUT    /api/coachlink?id=&box=hist header x-cl-tok (client) body { enc }   the client's history, for the period they picked
//   GET    /api/coachlink?id=&box=plan|data|reply|hist  header x-cl-tok (either)  -> { enc, at }
//   GET    /api/coachlink?id=           header x-cl-tok (either)  -> { joined, openedAt, planAt, dataAt, replyAt?, histAt?, video? }
//   DELETE /api/coachlink?id=           header x-cl-tok (either)  ends the link for both and deletes the boxes and videos
// Tokens are stored only as hashes.
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
import { videoMode, videoCfg, maySend, dropLink } from '../lib/coach-video.mjs';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, '0')).join('');
const okId = (s) => typeof s === 'string' && /^[a-f0-9]{24}$/.test(s);
const okTok = (s) => typeof s === 'string' && /^[a-f0-9]{48}$/.test(s);
const JOIN_DAYS = 30, MAX = { plan: 200_000, data: 400_000, reply: 100_000, hist: 900_000 };

export default async (req) => {
  { const lim = await rateLimit(getStore('limits'), req, 'coachlink', 200, 6000); if (lim) return lim; }
  const store = getStore('coachlink'), url = new URL(req.url), id = url.searchParams.get('id'), box = url.searchParams.get('box');

  if (req.method === 'POST') {
    const raw = await req.text(); if (raw.length > 2000) return json({ error: 'too_large' }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: 'bad_body' }, 400); }
    if (b && b.op === 'new') {
      const nid = rnd(12), tok = rnd(24), inv = rnd(16);
      await store.setJSON('l:' + nid, { ch: await sha(tok), inv: await sha(inv), cl: null, created: Date.now() });
      return json({ id: nid, tok, inv });
    }
    if (b && (b.op === 'join' || b.op === 'open')) {
      if (!okId(b.id) || typeof b.inv !== 'string') return json({ error: 'id' }, 400);
      const L = await store.get('l:' + b.id, { type: 'json' });
      if (!L) return json({ error: 'gone' }, 404);
      if (L.cl) return json({ error: 'used' }, 409);
      if (Date.now() - L.created > JOIN_DAYS * 86400_000) { await store.delete('l:' + b.id); await store.delete('o:' + b.id); return json({ error: 'gone' }, 404); }
      if ((await sha(b.inv)) !== L.inv) return json({ error: 'forbidden' }, 403);
      // kept apart from the link itself, so a slow "opened" can never overwrite a join
      if (b.op === 'open') { await store.setJSON('o:' + b.id, { at: Date.now() }); return json({ ok: true }); }
      const tok = rnd(24); L.cl = await sha(tok); L.joined = Date.now(); delete L.inv;
      await store.setJSON('l:' + b.id, L);
      return json({ tok });
    }
    return json({ error: 'op' }, 400);
  }

  if (!okId(id)) return json({ error: 'id' }, 400);
  const tok = req.headers.get('x-cl-tok') || '';
  if (!okTok(tok)) return json({ error: 'key' }, 401);
  const L = await store.get('l:' + id, { type: 'json' });
  if (!L) return json({ error: 'gone' }, 404);
  const h = await sha(tok), who = h === L.ch ? 'coach' : L.cl && h === L.cl ? 'client' : null;
  if (!who) return json({ error: 'forbidden' }, 403);

  if (req.method === 'DELETE') {
    if (videoMode() !== 'off') await dropLink(getStore('coachvideo'), id);
    await store.delete('b:' + id + ':reply'); await store.delete('b:' + id + ':hist'); await store.delete('b:' + id + ':plan'); await store.delete('b:' + id + ':data'); await store.delete('o:' + id); await store.delete('p:' + id); await store.delete('l:' + id);
    return json({ ok: true });
  }
  if (req.method === 'GET') {
    const vid = !box && videoMode() !== 'off' && await maySend(getStore, req, id, who, await videoCfg(getStore('coachvideo')));
    if (!box) return json({ joined: !!L.cl, openedAt: L.cl ? null : ((await store.get('o:' + id, { type: 'json' })) || {}).at || null, planAt: L.planAt || null, dataAt: L.dataAt || null, ...(L.replyAt ? { replyAt: L.replyAt } : {}), ...(L.histAt ? { histAt: L.histAt } : {}), ...(vid ? { video: 'on' } : {}) });
    if (!Object.hasOwn(MAX, box)) return json({ error: 'box' }, 400);
    const v = await store.get('b:' + id + ':' + box, { type: 'json' });
    if (!v) return json({ error: 'empty' }, 404);
    return json({ enc: v.enc, at: v.at });
  }
  if (req.method === 'PUT') {
    if (!Object.hasOwn(MAX, box)) return json({ error: 'box' }, 400);
    if ((box === 'plan' || box === 'reply') !== (who === 'coach')) return json({ error: 'forbidden' }, 403); // the coach writes the plan and replies, the client writes progress and history
    if (!L.cl) return json({ error: 'not_joined' }, 409);
    const raw = await req.text(); if (raw.length > MAX[box]) return json({ error: 'too_large' }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: 'bad_body' }, 400); }
    if (!b || !b.enc || typeof b.enc.ct !== 'string' || typeof b.enc.iv !== 'string') return json({ error: 'bad_body' }, 400);
    const at = Date.now();
    await store.setJSON('b:' + id + ':' + box, { enc: { iv: b.enc.iv, ct: b.enc.ct, z: !!b.enc.z }, at });
    L[box + 'At'] = at; await store.setJSON('l:' + id, L);
    return json({ ok: true, at });
  }
  return json({ error: 'method' }, 405);
};
export const config = { path: '/api/coachlink' };
