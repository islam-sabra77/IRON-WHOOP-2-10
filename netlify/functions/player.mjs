// The exercise video page inside the iPhone app. GET /api/player?v=<YouTube id>
// YouTube only plays inside a page with a normal web address, which the app's own screens don't have, so the app
// shows this small page instead. It holds nothing but the video.
const ID = /^[A-Za-z0-9_-]{11}$/;
export default async (req) => {
  const v = new URL(req.url).searchParams.get('v') || '';
  if (!ID.test(v)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>IRON video</title><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%;display:block}</style></head><body><iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&amp;playsinline=1&amp;rel=0&amp;modestbranding=1" title="Exercise video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-src https://www.youtube-nocookie.com https://www.youtube.com; base-uri 'none'; form-action 'none'",
  } });
};
export const config = { path: '/api/player' };
