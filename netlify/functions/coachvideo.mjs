// Movement videos from a client to their coach, in encrypted pieces (see ../lib/coach-video.mjs and coachlink.mjs).
// Every call carries the link's own token in x-cl-tok.
//   POST   /api/coachvideo?id=  (client) { op:'start', sizes:[bytes…] }      -> { vid, put:[address…] | null }
//   PUT    /api/coachvideo?id=&vid=&i=  (client) { d: base64 }               -> { ok }      only when put was null
//   POST   /api/coachvideo?id=  (client) { op:'done', vid }                  -> { ok }
//   GET    /api/coachvideo?id=&vid=         (either) -> { n, get:[address…] | null }
//   GET    /api/coachvideo?id=&vid=&i=      (either) -> { d: base64 }        only when get was null
//   DELETE /api/coachvideo?id=&vid=         (either) removes it for both
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
import { LIMITS, videoMode, videoCfg, capOf, maySend, putUrl, getUrl, dropVideo, listVideos, countVideos, newVid } from '../lib/coach-video.mjs';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
const okId = (s) => typeof s === 'string' && /^[a-f0-9]{24}$/.test(s);

export default async (req) => {
  { const lim = await rateLimit(getStore('limits'), req, 'coachvideo', 60, 1500); if (lim) return lim; }
  const mode = videoMode(), url = new URL(req.url), id = url.searchParams.get('id'), vid = url.searchParams.get('vid'), at = url.searchParams.get('i');
  if (mode === 'off') return json({ error: 'off' }, 501);
  const tok = req.headers.get('x-cl-tok') || '';
  if (!okId(id)) return json({ error: 'id' }, 400);
  if (!/^[a-f0-9]{48}$/.test(tok)) return json({ error: 'key' }, 401);
  const L = await getStore('coachlink').get('l:' + id, { type: 'json' }); if (!L) return json({ error: 'gone' }, 404);
  const h = await sha(tok), who = h === L.ch ? 'coach' : L.cl && h === L.cl ? 'client' : null;
  if (!who) return json({ error: 'forbidden' }, 403);
  const store = getStore('coachvideo'), key = `v:${id}:${vid}`;

  if (req.method === 'POST') {
    if (who !== 'client') return json({ error: 'forbidden' }, 403);
    const raw = await req.text(); if (raw.length > 2000) return json({ error: 'too_large' }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: 'bad_body' }, 400); }
    if (b && b.op === 'start') {
      const z = Array.isArray(b.sizes) ? b.sizes : [];
      if (!z.length || z.length > LIMITS.pieces || !z.every((x) => Number.isInteger(x) && x > 28 && x <= LIMITS.piece)) return json({ error: 'too_large' }, 413);
      const cfg = await videoCfg(store); if (!(await maySend(getStore, req, id, who, cfg))) return json({ error: 'locked' }, 403);
      const now = Date.now(), live = (v) => now - v.rec.at < LIMITS.days * 86400_000 && (v.rec.done || now - v.rec.at < 3600_000);
      if (await countVideos(store, id) >= LIMITS.perLink && (await listVideos(store, id)).filter(live).length >= LIMITS.perLink) return json({ error: 'full' }, 409);
      const total = z.reduce((a, x) => a + x, 0), mk = 'm:' + new Date(now).toISOString().slice(0, 7), used = ((await store.get(mk, { type: 'json' })) || {}).b || 0;
      if (used + total > capOf(cfg)) return json({ error: 'month' }, 429); // the month's ceiling keeps the cost known
      const nv = newVid(now);
      await store.setJSON(mk, { b: used + total }); await store.setJSON(`v:${id}:${nv}`, { n: z.length, b: total, at: now }); await store.setJSON(`u:${id}:${nv}`, 1);
      return json({ vid: nv, put: mode === 'r2' ? await Promise.all(z.map((x, i) => putUrl(id, nv, i, x))) : null });
    }
    if (b && b.op === 'done') {
      if (!okId(b.vid)) return json({ error: 'id' }, 400);
      const k = `v:${id}:${b.vid}`, rec = await store.get(k, { type: 'json' }); if (!rec) return json({ error: 'gone' }, 404);
      rec.done = true; await store.setJSON(k, rec); await store.delete(`u:${id}:${b.vid}`); return json({ ok: true });
    }
    return json({ error: 'op' }, 400);
  }
  if (!okId(vid)) return json({ error: 'id' }, 400);
  const rec = await store.get(key, { type: 'json' }); if (!rec) return json({ error: 'gone' }, 404);
  if (req.method === 'DELETE') { await dropVideo(store, id, vid, rec); return json({ ok: true }); }
  if (at != null && !(/^\d{1,2}$/.test(at) && +at < rec.n)) return json({ error: 'piece' }, 400);
  if (req.method === 'PUT') {
    if (who !== 'client' || mode === 'r2' || rec.done || at == null) return json({ error: 'forbidden' }, 403);
    const raw = await req.text(); if (raw.length > LIMITS.piece * 1.34 + 100) return json({ error: 'too_large' }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: 'bad_body' }, 400); }
    if (!b || typeof b.d !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(b.d)) return json({ error: 'bad_body' }, 400);
    await store.setJSON(`c:${id}:${vid}:${+at}`, { d: b.d }); return json({ ok: true });
  }
  if (req.method === 'GET') {
    if (!rec.done || Date.now() - rec.at > LIMITS.days * 86400_000) return json({ error: 'gone' }, 404);
    if (at == null) return json({ n: rec.n, get: mode === 'r2' ? await Promise.all(Array.from({ length: rec.n }, (_, i) => getUrl(id, vid, i))) : null });
    const p = await store.get(`c:${id}:${vid}:${+at}`, { type: 'json' }); return p ? json({ d: p.d }) : json({ error: 'gone' }, 404);
  }
  return json({ error: 'method' }, 405);
};
export const config = { path: '/api/coachvideo' };
