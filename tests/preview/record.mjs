// Records the plan animation frame by frame (throwaway, never merged). Virtual timers + stepped CSS animations, so every frame is exact.
import { chromium, webkit, devices } from '@playwright/test';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const OUT = 'out'; fs.mkdirSync(OUT, { recursive: true });
const VIRT = () => { if (window.top !== window) return;
  const real = { st: setTimeout.bind(window), si: setInterval.bind(window), pn: performance.now.bind(performance) }; let vt = 0, id = 1e6, on = false; const q = new Map(), at = new Map();
  window.__virt = () => { if (on) return; on = true; vt = real.pn();
    window.setTimeout = (f, ms, ...a) => { q.set(++id, { t: vt + (+ms || 0), f, a }); return id; }; window.setInterval = (f, ms, ...a) => { q.set(++id, { t: vt + ms, f, a, e: ms }); return id; };
    const c = window.clearTimeout.bind(window); window.clearTimeout = window.clearInterval = (i) => { q.delete(i) || c(i); }; performance.now = () => vt; };
  window.__step = (dt) => { vt += dt; let g = 0; for (;;) { const n = [...q].filter(([, x]) => x.t <= vt).sort((a, b) => a[1].t - b[1].t)[0]; if (!n || g++ > 500) break; const [i, x] = n; if (x.e) x.t += x.e; else q.delete(i); try { x.f(...x.a); } catch (e) { console.error(e); } }
    for (const a of document.getAnimations()) { if (!at.has(a)) { at.set(a, 0); a.pause(); } else at.set(a, at.get(a) + dt); a.currentTime = at.get(a); } };
  if (sessionStorage.getItem('rec')) window.__virt(); };
const phone = () => { try { if (sessionStorage.getItem('t')) return; sessionStorage.setItem('t', '1'); sessionStorage.setItem('iron-intro', '1'); } catch (e) { return; }
  localStorage.setItem('iron-acct-on', JSON.stringify({ v: false, t: Date.now() })); localStorage.setItem('iron-ai-use', JSON.stringify({ plan: 'paid', used: 0, limit: 60, left: 60, resets: '2027-02-01', firstPlanFree: true, tiers: { guest: 0, free: 0, paid: 60 }, t: Date.now(), u: '' })); };
async function setup(b, { ar, dark, w = 393, h = 852, reduce }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: dark ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); await p.addInitScript(VIRT); await p.addInitScript(phone);
  await p.goto('http://localhost:8790/index.html?intro=1'); await p.waitForSelector('#onb [data-a="obstart"]'); await p.click('#onb [data-a="obstart"]');
  await p.evaluate((ar) => { if (ar) { S.prefs.lang = 'ar'; save(); prefs(); } Object.assign(UI.ob.a, { name: ar ? 'سارة' : 'Sam', age: '34', weight: '82', supps: 'empty', habits: 'empty' }); UI.ob.step = OB_STEPS.indexOf('review'); drawOb(); S.tourSeen = todayS(); }, ar);
  await p.waitForTimeout(700); return p; }
const enc = (dir, fps, out) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', dir + '/%04d.jpg', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
async function std(b, name, o, fps, stills = [], video = true) {
  const p = await setup(b, o), dir = OUT + '/f-' + name; fs.mkdirSync(dir, { recursive: true }); let n = 0; const shot = (f) => p.screenshot({ path: f || `${dir}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 });
  const btn = p.locator('#onb [data-a="obfinish"]'); await btn.scrollIntoViewIfNeeded(); await p.evaluate(() => { const o = document.getElementById('onb'); o.scrollTop = o.scrollHeight; });
  if (video) { await shot(); const last = `${dir}/0000.jpg`; for (let i = 0; i < fps * .7; i++) fs.copyFileSync(last, `${dir}/${String(n++).padStart(4, '0')}.jpg`); }
  await p.evaluate(() => { sessionStorage.setItem('rec', '1'); window.__virt(); }); await btn.click({ noWaitAfter: true });
  const dt = 1000 / fps; for (let t = 0; t < 200; t += dt) { await p.evaluate((d) => __step(d), dt); if (video) await shot(); }
  await Promise.all([p.waitForNavigation(), p.evaluate(() => __step(60))]); await p.waitForFunction(() => document.fonts.status === 'loaded' && typeof __S === 'function'); await p.evaluate(() => document.fonts.ready);
  let i = 0; for (let t = 0; t < (o.reduce ? 1200 : 4300); t += dt) { await p.evaluate((d) => __step(d), dt); if (video) await shot(); if (stills[i] != null && t >= stills[i]) { await shot(`${OUT}/${name}-${stills[i]}.jpg`); i++; } }
  if (video) enc(dir, fps, `${OUT}/${name}.mp4`); console.log('done', name, n); await p.context().close(); }
async function ai(b, name, o, fps, wait, stills = [], video = true, fail) {
  const p = await setup(b, o), dir = OUT + '/f-' + name; fs.mkdirSync(dir, { recursive: true }); let n = 0, go; const hold = new Promise((r) => { go = r; }); const shot = (f) => p.screenshot({ path: f || `${dir}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 });
  await p.route('**/api/plan-ai', async (r) => { const q = r.request().postDataJSON().req; await hold; if (fail) return r.fulfill({ status: 502, contentType: 'application/json', body: '{}' });
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, plan: { summary: o.ar ? 'أربعة أيام قوية مع كارديو طويل يوم السبت.' : 'Four strong days, with a long cardio session on Saturday.', sessions: q.draft.map((d) => ({ key: d.key, name: d.name, focus: d.focus, why: '', blocks: d.blocks.map((x) => ({ items: x.map(([id, role]) => ({ id, role })) })), core: [q.core[0][0]], cardio: { method: 'Bike', zone: 'z2' } })), nutrition: { mode: 'targets', train: q.targets.train, rest: q.targets.rest, meals: { b: [], l: [], d: [], s: [] }, tips: [], why: '' }, habits: [] } }) }); });
  const btn = p.locator('#onb [data-a="aiplan"]'); await btn.scrollIntoViewIfNeeded(); await p.evaluate(() => window.__virt());
  if (video) { await shot(); for (let i = 0; i < fps * .6; i++) fs.copyFileSync(`${dir}/0000.jpg`, `${dir}/${String(n++).padStart(4, '0')}.jpg`); }
  await btn.click(); const dt = 1000 / fps; let i = 0, sent = false;
  for (let t = 0; t < wait + 3000; t += dt) { if (!sent && t >= wait) { sent = true; const r = p.waitForResponse('**/api/plan-ai'); go(); await r; await p.waitForTimeout(150); } await p.evaluate((d) => __step(d), dt); if (video) await shot(); if (stills[i] != null && t >= stills[i]) { await shot(`${OUT}/${name}-${stills[i]}.jpg`); i++; } }
  if (video) enc(dir, fps, `${OUT}/${name}.mp4`); console.log('done', name, n); await p.context().close(); }
const M = process.env.MODE, S1 = [150, 450, 900, 1300, 1700, 2150, 2700, 3200, 4100], S2 = [900, 3000, 4500, 7000, 9500, 10200, 11000, 12500];
const cr = await chromium.launch(), wk = await webkit.launch();
const O = { ar: /ar/.test(M) ? 1 : 0 }, L = O.ar ? 'arabic' : 'english';
if (/std/.test(M)) await std(cr, 'plan-' + L, O, 60);
if (/ai/.test(M)) await ai(cr, 'ai-plan-' + L, O, 30, 9500);
if (0) await Promise.all([std(cr, 'plan-english', {}, 60), std(cr, 'plan-arabic', { ar: 1 }, 60), ai(cr, 'ai-plan-english', {}, 30, 9500), ai(cr, 'ai-plan-arabic', { ar: 1 }, 30, 9500)]);
if (M === 'stills') await Promise.all([std(wk, 'wk-en', {}, 20, S1, false), std(wk, 'wk-ar-dark', { ar: 1, dark: 1 }, 20, S1, false), ai(wk, 'wk-ai-en', {}, 20, 9500, S2, false), std(wk, 'wk-small', { w: 320, h: 568 }, 20, [1700, 2700], false), std(wk, 'wk-reduce', { reduce: 1 }, 20, [600], false), ai(wk, 'wk-ai-ar', { ar: 1 }, 20, 6500, [5000, 7400], false), ai(wk, 'wk-ai-reduce', { reduce: 1 }, 20, 3000, [2000, 3800], false), ai(wk, 'wk-ai-fail', {}, 20, 3000, [5500], false, true)]);
await cr.close(); await wk.close();
