import { test } from '@playwright/test';
import { openApp } from '../e2e/helpers.mjs';
for (const [name, ar] of [['en', 0], ['ar', 1]]) test(name, async ({ page }) => {
  await openApp(page);
  const shot = async (n) => { await page.evaluate(() => { document.getElementById('toast').style.display = 'none'; }); await page.waitForTimeout(900); await page.screenshot({ path: `pics/${name}-${n}.jpg`, type: 'jpeg', quality: 60, scale: 'css' }); };
  await page.evaluate((ar) => { document.documentElement.setAttribute('data-theme', 'dark'); if (ar) { prefs().lang = 'ar'; applyDisplay(); }
    const t = todayS(); S.guide = { off: 1 }; S.bkNag = t; S.inst = { hid: Date.now() }; for (let k = 0; k < 14 && !blocksFor(t).length; k++) S.start = addD(S.start, 1);
    S.whoop.connected = true; S.whoop.auto = true; S.whoop.last = Date.now(); S.wdata[t] = { rec: 23, hrv: 33, rhr: 67 }; S.ready[t] = 'g'; S.done[t] = 1; save(); UI.hAnimDone = true; UI.tab = 'home'; rerender(); }, ar);
  await shot('home'); await page.evaluate(() => { UI.tab = 'whoop'; rerender(); }); await shot('body');
});
