import { test } from '@playwright/test';
import { openApp } from '../e2e/helpers.mjs';
// the client is made up
for (const m of [{ n: 'en' }, { n: 'ar', ar: 1 }, { n: 'dark', dark: 1 }, { n: 'small', small: 1 }]) test(m.n, async ({ page }) => {
  if (m.small) await page.setViewportSize({ width: 320, height: 568 }); await openApp(page); const shot = (n) => page.screenshot({ path: `pics/${m.n}-${n}.jpg`, type: 'jpeg', quality: 80 }), ev = (f, a) => page.evaluate(f, a), nap = (t) => page.waitForTimeout(t);
  await ev(() => { const f = lkStage; lkStage = (id, k, live) => f(id, k, live && navigator.onLine === false); }); await ev((m) => { document.documentElement.setAttribute('data-theme', m.dark ? 'dark' : 'light'); if (m.ar) { prefs().lang = 'ar'; AR_DYN[E.bbBench.c] = 'اجذب لوحي الكتف للخلف، أنزل البار إلى منتصف الصدر، ثم ادفعه لأعلى.'; } applyDisplay();
    const c = { id: 'a'.repeat(24), tok: 'x', key: 'k', label: m.ar ? 'عمر' : 'Omar', created: 1, joined: true, data: { v: 1, at: Date.now(), name: m.ar ? 'عمر' : 'Omar', ans: { name: 'Omar', goal: 'muscle', exp: 2, days: [0, 2, 4], len: 60, equip: 'gym', inj: [] } } }; S.coachClients = [c]; cmApi = async () => { throw new Error('off'); }; save(); // eslint-disable-line
    UI.cm = { cid: c.id, pkg: bxBlank(c) }; const k = bxAddSession(UI.cm.pkg), t = UI.cm.pkg.plan.tpls[k]; t.n = m.ar ? 'الجزء العلوي' : 'Upper A'; t.blocks = ['bbBench', 'dbRow', 'dbLat'].map((id) => ({ i: [[id, 'main', 0, bxDef(id, 'main')]] })); UI.cp = [{ v: 'home' }, { v: 'build', id: c.id }, { v: 'sess', id: c.id, k }]; UI.tab = 'coaching'; rerender(); }, m);
  await page.locator('.bxexh').first().click(); await page.locator('.bxex.open').evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 90)); await nap(2500); await shot('1-session');
  await page.locator('.lkthumb').click(); await nap(6000); await shot('2-session-video'); await page.locator('[data-a="lkshut"]').click();
  await ev(() => { window.scrollTo(0, 0); }); await page.locator('[data-a="bxpick"][data-p="s"]:not(.mini)').click(); await nap(500); await shot('3-list');
  await page.locator('#bxlist .lkadd').nth(0).click(); await page.locator('#bxlist .lkname').nth(2).click(); await nap(6000); await shot('4-list-video');
  await ev(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })); await page.locator('#bxlist .lkname').nth(3).click(); await nap(900); await shot('5-offline');
});
