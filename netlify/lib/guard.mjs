// Abuse protection shared by the server functions.
// rateLimit: per-device limits (by IP, hashed so raw addresses are never stored).
// aiBudget: a monthly ceiling on paid AI calls, so a bug or abuse can't run up the Anthropic bill.
const json = (o, s, extra = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');

// Cloudflare's published ranges (cloudflare.com/ips-v4 and /ips-v6, read 2026-12-25). When IRON's own
// domain sits behind Cloudflare's proxy, every request reaches Netlify from one of these addresses, so the
// visitor's real address comes from Cloudflare's CF-Connecting-IP header instead. That header is trusted only
// when the connection itself comes from Cloudflare; anyone else could send it to dodge the limits.
const CF_V4 = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22'];
const CF_V6 = ['2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32'];

function v4(s) {
  const p = s.split('.');
  if (p.length !== 4) return null;
  let n = 0n;
  for (const x of p) { if (!/^\d{1,3}$/.test(x) || +x > 255) return null; n = (n << 8n) | BigInt(+x); }
  return n;
}
function v6(s) {
  if (!s.includes(':') || s.split('::').length > 2) return null;
  const [head, tail = null] = s.split('::');
  const a = head ? head.split(':') : [], b = tail === null ? [] : (tail ? tail.split(':') : []);
  const groups = tail === null ? a : [...a, ...Array(8 - a.length - b.length).fill('0'), ...b];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/i.test(g))) return null;
  return groups.reduce((n, g) => (n << 16n) | BigInt(parseInt(g, 16)), 0n);
}
function inRanges(ip, list, parse, bits) {
  const n = parse(ip);
  if (n === null) return false;
  return list.some((c) => { const [base, len] = c.split('/'), shift = BigInt(bits - +len); return (n >> shift) === (parse(base) >> shift); });
}
export function fromCloudflare(ip) {
  const s = String(ip || '').trim().toLowerCase(), mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return inRanges(mapped[1], CF_V4, v4, 32);
  return s.includes(':') ? inRanges(s, CF_V6, v6, 128) : inRanges(s, CF_V4, v4, 32);
}

export function clientIp(req) {
  const conn = (req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || '').trim();
  const cf = (req.headers.get('cf-connecting-ip') || '').trim();
  if (cf && conn && fromCloudflare(conn)) return cf.slice(0, 64);
  return (conn || 'local').slice(0, 64);
}

// Returns a 429 Response when over the limit, otherwise null (and counts this request).
export async function rateLimit(store, req, name, perMin, perDay) {
  if (process.env.IRON_NO_LIMITS === '1') return null;
  const now = Date.now(), min = Math.floor(now / 60_000), day = new Date(now).toISOString().slice(0, 10);
  const key = 'rl:' + name + ':' + (await sha(clientIp(req)));
  let r = null; try { r = await store.get(key, { type: 'json' }); } catch {}
  r = r || {};
  if (r.m !== min) { r.m = min; r.mc = 0; }
  if (r.d !== day) { r.d = day; r.dc = 0; }
  if (r.mc >= perMin) return json({ error: 'rate_limited', retryAfter: 60 - Math.floor((now / 1000) % 60) }, 429, { 'Retry-After': '60' });
  if (r.dc >= perDay) return json({ error: 'rate_limited', retryAfter: 3600 }, 429, { 'Retry-After': '3600' });
  r.mc++; r.dc++;
  try { await store.setJSON(key, r); } catch {}
  return null;
}

// true when the call fits this month's budget (and records it); false when the budget is spent.
// The cap is the reports page's "monthly brake" when one is set there, otherwise AI_MONTHLY_CAP (default 3,000 calls).
export async function aiCap(store) {
  const set = await store.get('ai:brake', { type: 'json' }).catch(() => null);
  return Number.isFinite(set) && set > 0 ? set : +(process.env.AI_MONTHLY_CAP || 3000);
}
export async function aiBudget(store, units = 1) {
  const cap = await aiCap(store), key = 'ai:' + new Date().toISOString().slice(0, 7);
  const used = (await store.get(key, { type: 'json' })) || 0;
  if (used + units > cap) return false;
  await store.setJSON(key, used + units);
  return true;
}
