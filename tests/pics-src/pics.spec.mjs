import { test } from '@playwright/test';
import fs from 'node:fs';
import { openApp, liftingDay } from '../e2e/helpers.mjs';
fs.mkdirSync('pics', { recursive: true });
test('pictures of Home', async ({ page }) => {
  await openApp(page); const d = await liftingDay(page);
  const G = { rec: 67, hrv: 55, rhr: 63, sleep: { dur: 6.28, perf: 65 } }, Y = { rec: 45, hrv: 48, rhr: 64, sleep: { dur: 5.5, perf: 58 } }, R = { rec: 21, hrv: 42, rhr: 66, sleep: { dur: 4.2, perf: 44 } };
  const day = (x, o = {}) => page.evaluate(([x, o, d]) => { const t = todayS(); S.tourSeen = 1; S.guide = { off: 1 }; S.prefs.home = { tips: 0 }; S.moves = { [t]: tplOf(d) || S.moves[t] }; S.wdata = {}; S.ready = {}; S.rcheck = {}; S.oura = {}; S.whoop.connected = !o.src; S.whoop.auto = true;
    if (!o.fresh) for (let i = 1; i <= 30; i++) S.wdata[addD(t, -i)] = { rec: 60, hrv: 56, rhr: 59, sleep: { dur: 7, perf: 80 } }; if (x) S.wdata[t] = x;
    if (o.src === 'checkin') { UI.mc = { d: t, sleep: 6.5, sq: 3, sore: 3, energy: 4, stress: 2, rhr: '' }; checkinSave(); } if (o.src === 'none') { S.whoop.connected = false; S.wdata = {}; }
    S.prefs.lang = o.ar ? 'ar' : 'en'; S.prefs.theme = o.dark ? 'dark' : 'light'; document.documentElement.dataset.theme = S.prefs.theme; applyDisplay(); S.logs = {}; if (o.open) S.prefs.homeRec = 1; else delete S.prefs.homeRec; UI.hAnimDone = true; UI.tab = o.tab || 'home'; UI.date = t; rerender(); document.getElementById('toast').classList.add('hide'); scrollTo(0, 0); }, [x, o, d]);
  const shot = async (n) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700); await page.screenshot({ path: `pics/${n}.jpg`, type: 'jpeg', quality: 80 }); };
  for (const [n, x, o] of [['green-closed', G, {}], ['green-open', G, { open: 1 }], ['yellow-open', Y, { open: 1 }], ['red-closed', R, {}], ['arabic-open', G, { open: 1, ar: 1 }], ['checkin-closed', null, { src: 'checkin', fresh: 1 }], ['yellow-closed', Y, {}], ['arabic-closed', G, { ar: 1 }], ['arabic-dark', Y, { ar: 1, dark: 1 }], ['dark-open', G, { dark: 1, open: 1 }], ['checkin-open', null, { src: 'checkin', fresh: 1, open: 1 }], ['none-yet', null, {  fresh: 1 }], ['no-connection', null, { src: 'none', fresh: 1 }], ['train', G, { tab: 'train' }]]) { await day(x, o); await shot(n); }
});
