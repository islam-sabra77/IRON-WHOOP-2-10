import { test } from '@playwright/test';
import { openApp } from '../e2e/helpers.mjs';
// every person and number here is made up
const seed = (page, mode) => page.evaluate((mode) => {
  document.documentElement.setAttribute('data-theme', mode.dark ? 'dark' : 'light'); if (mode.ar) prefs().lang = 'ar'; applyDisplay();
  const t = todayS(), hx = (n) => String(n).repeat(24).slice(0, 24);
  const thumb = (pose) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 135; c.height = 180; x.fillStyle = '#23265C'; x.fillRect(0, 0, 135, 180); x.fillStyle = '#2D3170'; x.fillRect(0, 140, 135, 40); x.strokeStyle = '#FF6A13'; x.lineWidth = 7; x.lineCap = 'round'; const L = (p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
    if (pose === 1) { L([[52, 72], [44, 104], [78, 110], [70, 142]]); x.strokeStyle = '#fff'; x.lineWidth = 5; L([[18, 70], [104, 70]]); } else if (pose === 2) { L([[40, 92], [84, 96]]); L([[62, 94], [62, 62]]); x.strokeStyle = '#fff'; x.lineWidth = 5; L([[24, 60], [102, 60]]); } else { L([[84, 74], [48, 92], [58, 142]]); x.strokeStyle = '#fff'; x.lineWidth = 5; L([[52, 136], [118, 136]]); }
    x.fillStyle = '#FFB38A'; x.beginPath(); x.arc(pose === 2 ? 98 : pose === 1 ? 58 : 94, pose === 2 ? 90 : 54, 11, 0, 7); x.fill(); return c.toDataURL('image/jpeg', 0.7); };
  UI.__thumb = thumb;
  const rec = (a) => a.map((r, i) => [addD(t, i - a.length + 1), r, 60, 7.2]), wt = (a) => a.map((v, i) => [addD(t, (i - a.length + 1) * 6), v]);
  const ses = [['Upper A', 1], ['Lower A', 3], ['Upper B', 5]].map(([n, o]) => ({ d: addD(t, -o), title: n, rdy: 'g', ex: [{ n: E.bbBench.n, sets: [[80, 6, 8], [80, 6, 8], [80, 5, 9]], t: false }, { n: E[Object.keys(E).find((x) => META[x] && META[x].pat === 'hpull')].n, sets: [[32, 10, 7], [32, 10, 8]], t: false }] }));
  const lifts = [['bbBench', [88, 90, 91, 94, 96]], [Object.keys(META).find((x) => META[x].pat === 'squat' && META[x].eq === 'bb') || 'bbBench', [118, 121, 120, 126, 130]]].map(([x, p]) => ({ n: E[x].n, pts: p.map((v, i) => [addD(t, i * 7 - 35), v]) }));
  const mk = (i, name, o) => { const c = { id: hx(i), tok: 'x', key: 'a'.repeat(64), label: name, created: Date.now() - 20 * 864e5, joined: true, planV: 1, dataAt: Date.now() - 36e5, video: 'on', data: { v: 1, at: Date.now(), name, ans: { name, goal: 'muscle', exp: 2, days: [0, 2, 4], len: 60, weeks: 8, equip: 'gym', inj: ['sh'], age: 31, likes: LA('Dumbbells, rowing', 'الدمبل والتجديف') }, plan: { coachV: 1, on: 1 }, adh14: { done: 5, of: 6 }, missed: 1, snap: { sessions: ses, lifts, rec: rec([62, 71, 58, 66, 74, 69, 72]), wt: wt([82.4, 82, 81.6, 81.1]) }, food: [[t, 2300, 158, 2400, 165], [addD(t, -1), 2350, 164, 2400, 165]], habs: [{ n: LA('Walk after dinner', 'المشي بعد العشاء'), e: '🚶', done: 11, of: 14 }], vids: [] } }; if (o.data === null) c.data = null; else Object.assign(c.data, o.data || {}); delete o.data; return Object.assign(c, o); };
  const [n1, n2, n3, n4] = mode.ar ? ['عمر', 'لينا', 'كريم', 'نور'] : ['Omar', 'Lina', 'Karim', 'Nour'];
  const omar = mk(1, n1, {}), b = bxDraft(omar); Object.assign(b.plan.co, { n: LA('Strong base', 'أساس قوي'), weeks: 8, prog: 'reps', deload: 4 });
  // the coach's own numbers on the first exercises
  Object.values(b.plan.tpls).forEach((tp) => tp.blocks.forEach((bl) => bl.i.forEach((x) => { x[2] = 0; x[3] = bxDefFor(x); })));
  function bxDefFor(x) { UI.cm = { cid: hx(1) }; S.coachClients = [omar]; return bxDef(x[0], x[1]); }
  const f = Object.values(b.plan.tpls)[0].blocks[0].i[0]; Object.assign(f[3], { t: '3-1-1-0', n: LA('Pause at the bottom', 'توقف لحظة في الأسفل'), v: 1 }); if (!E[f[0]].bw) f[3].w = 80; b.nplan.tips = [LA('Protein at every meal', 'بروتين في كل وجبة')]; b.habits = [{ n: LA('Walk after dinner', 'المشي بعد العشاء'), e: '🚶' }]; b.sent = Date.now() - 16 * 864e5; b.v = 1;
  omar.lastPlan = b; omar.data.vids = [{ id: 'a'.repeat(24), ex: f[0], at: Date.now() - 36e5, s: 24, n: 1, note: LA('Is my back straight?', 'هل ظهري مستقيم؟'), th: thumb(1) }, { id: 'b'.repeat(24), ex: 'bbBench', at: Date.now() - 4 * 864e5, s: 31, n: 1, note: '', th: thumb(2) }, { id: 'c'.repeat(24), ex: Object.keys(META).find((x) => META[x].pat === 'hinge'), at: Date.now() - 9 * 864e5, s: 18, n: 1, note: '', th: thumb(3) }]; omar.vr = { ['b'.repeat(24)]: { at: 1, n: [], ok: 1 } }; omar.vs = { ['c'.repeat(24)]: 1 };
  const lina = mk(2, n2, { planV: 0, lastPlan: null, data: { adh14: null, missed: 0 } }), karim = mk(3, n3, { lastPlan: Object.assign(clone(b), { sent: Date.now() - 3 * 864e5 }), data: { adh14: { done: 6, of: 6 }, missed: 0 } }), nour = mk(4, n4, { joined: false, planV: 0, data: null, opened: null, url: 'https://trainiron.com/#coach=example' });
  S.coachClients = [omar, lina, karim, nour]; UI.cm = null; UI.__plan = b; UI.cmLast = Date.now() + 1e9; save();
  cmApi = async () => { throw new Error('off'); }; // eslint-disable-line
}, mode).catch((e) => { throw e; });
for (const [name, mode] of [['en', {}], ['dark', { dark: 1 }], ['ar', { ar: 1 }]]) test(name, async ({ page }) => {
  await openApp(page); await page.route('**/api/coachlink**', (r) => r.fulfill({ status: 500, body: '{}' })); await seed(page, mode);
  const ev = (f, a) => page.evaluate(f, a);
  const shot = async (n, full) => { await ev(() => document.querySelectorAll('.toast,#toast').forEach((x) => { x.style.display = 'none'; })); await ev((f) => { const b = document.querySelector('.tabs'); if (b) b.style.visibility = f ? 'hidden' : ''; }, !!full); await page.waitForTimeout(450); await page.screenshot({ path: `pics/${name}-${n}.jpg`, type: 'jpeg', quality: 62, scale: 'css', fullPage: !!full }); };
  await ev(() => { UI.cpRole = 'clients'; cpOpen('clients'); }); await shot('01-clients');
  await ev(() => cpOpen('clients', { v: 'client', id: S.coachClients[0].id })); await shot('02-client', true);
  await ev(() => { UI.cm = null; bxOpen(S.coachClients[1].id, 'new'); }); await shot('03-start');
  await ev(() => { UI.cm = { cid: S.coachClients[0].id, pkg: clone(UI.__plan), vol: true }; UI.cp = [{ v: 'home' }, { v: 'build', id: S.coachClients[0].id }]; cpShow(); }); await shot('04-plan', true);
  await ev(() => { const k = UI.cm.pkg.keys[0]; cpGo({ v: 'sess', id: S.coachClients[0].id, k }); UI.cm.open = 's|0|0'; rerender(); }); await shot('05-session', true);
  await page.click('[data-a="bxpick"][data-p="s"]:not(.mini)'); await page.locator('.bxp').nth(1).click(); await page.locator('.bxp').nth(3).click(); await shot('06-picker'); await ev(() => closeSheet());
  await ev(() => { UI.cp = [{ v: 'home' }, { v: 'build', id: S.coachClients[0].id, step: 'food' }]; cpShow(); }); await shot('07-food', true);
  await ev(() => { cpGo({ v: 'build', id: S.coachClients[0].id, step: 'send' }, 1); }); await shot('08-send', true);
  await ev(() => { UI.cm = null; const c = S.coachClients[0]; cvFetch = async () => new Promise(() => {}); cvOpen('coach', c, c.data.vids[0]); UI.cvp.notes = [[4, LA('Brace before you go down', 'شد بطنك قبل النزول')], [11.5, LA('Knees over toes here', 'الركبتان فوق أصابع القدم هنا')]]; CV_URL = 'x'; const im = new Image(); im.src = c.data.vids[0].th; im.style.cssText = 'height:320px;border-radius:0'; Object.defineProperty(im, 'playbackRate', { value: 1, writable: true }); UI.cvp.el = im; cvSheet(); }); await shot('09-video');
  // the client's side
  await ev(() => { closeSheet(); CV_URL = ''; UI.cvp = null; const b = clone(UI.__plan), pk = cmCheckPlan(Object.assign({}, b, { v: 1 })); const today = Object.keys(pk.plan.tpls)[0]; pk.plan.map[new Date().getDay()] = today; cmUse(pk); applyProfile();
    const f = pk.plan.tpls[today].blocks[0].i[0][0]; S.coachLink = { id: 'd'.repeat(24), key: 'a'.repeat(64), tok: 'x', share: { train: 1, whoop: 1, body: 1, habits: 1 }, joined: Date.now(), planV: 1, lastPush: Date.now() - 9e5, video: 'on', vok: 1, note: LA('Great week. Keep the last set honest.', 'أسبوع رائع. حافظ على جودة المجموعة الأخيرة.'), vids: [{ id: 'a'.repeat(24), ex: 'bbBench', at: Date.now() - 864e5, s: 31, n: 1, th: UI.__thumb(2), r: { at: 1, ok: 1, n: [[4, 'x']] } }, { id: 'b'.repeat(24), ex: f, at: Date.now() - 3 * 864e5, s: 24, n: 1, th: UI.__thumb(1) }] }; UI.cpRole = 'me'; cpOpen('me'); }); await shot('10-my-coach', true);
  await ev(() => cvNewSheet()); await shot('11-send-video'); await ev(() => { closeSheet(); UI.date = todayS(); UI.tab = 'train'; rerender(); const x = document.querySelector('.cxask'); if (x) x.closest('.ex').scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); }); await shot('12-train');
  await ev(() => { UI.tab = 'coaching'; UI.cpRole = ''; S.coachClients = []; delete S.coachLink; UI.cp = null; rerender(); window.scrollTo(0, 0); }); await shot('13-first');
});
