import { test } from '@playwright/test';
import { openApp, liftingDay, openDay } from '../e2e/helpers.mjs';
// every person here is made up
for (const [name, mode] of [['en', {}], ['dark', { dark: 1 }], ['ar', { ar: 1 }]]) test(name, async ({ page }) => {
  await openApp(page); const ev = (f, a) => page.evaluate(f, a);
  await page.route('**/api/translate', (r) => r.fulfill({ status: 501, body: '{}' }));
  const shot = async (n) => { await ev(() => document.querySelectorAll('.toast,#toast').forEach((x) => { x.style.display = 'none'; })); await page.waitForTimeout(450); await page.screenshot({ path: `pics/${name}-${n}.jpg`, type: 'jpeg', quality: 72 }); };
  const d = await liftingDay(page);
  await ev((mode) => {
    document.documentElement.setAttribute('data-theme', mode.dark ? 'dark' : 'light'); if (mode.ar) prefs().lang = 'ar'; prefs().alerts = false; applyDisplay();
    const n = mode.ar ? 'عمر' : 'Omar', c = { id: 'a'.repeat(24), tok: 'x', key: 'k', label: n, created: Date.now(), joined: true, data: { v: 1, at: Date.now(), name: n, ans: { name: n, goal: 'muscle', exp: 2, days: [0, 2, 4], len: 60, equip: 'gym', inj: ['kn'] } } };
    S.coachClients = [c]; cmApi = async () => { throw new Error('off'); }; UI.cm = { cid: c.id, pkg: bxBlank(c) }; const k = bxAddSession(UI.cm.pkg), t = UI.cm.pkg.plan.tpls[k]; t.n = mode.ar ? 'الجزء السفلي' : 'Lower'; // eslint-disable-line
    UI.cp = [{ v: 'home' }, { v: 'build', id: c.id }, { v: 'sess', id: c.id, k }]; UI.tab = 'coaching'; rerender();
  }, mode);
  const q = mode.ar ? 'بار' : 'Barbell';
  await page.click('[data-a="bxpick"][data-p="s"]'); await shot('1-coach-all');
  await page.fill('#panel [data-in="bxq"]', q); for (const i of [0, 2]) await page.locator('#bxlist .bxp').nth(i).click(); await shot('2-coach-search');
  await page.fill('#panel [data-in="bxq"]', ''); await page.locator('#panel .cxscroll.kit [data-v="kb"]').click(); await shot('3-coach-kit');
  await ev(() => { UI.bxp.eq = ''; UI.bxp.got = ['skiErg', 'kbSnatch', 'butterfly', 'deadBug', 'lmSquat']; bxPickSheet(); }); await page.click('.bxok'); await ev(() => document.querySelector('.bxex').scrollIntoView({ block: 'start' })); await ev(() => window.scrollBy(0, -150)); await shot('4-coach-session');
  await openDay(page, d); await page.click('.daytools [data-a="mvopen"]'); await shot('5-add-a-move');
  await ev(() => { closeSheet(); searchSheet(''); }); await page.fill('#srq', mode.ar ? 'كيتلبل' : 'kettlebell'); await shot('6-search');
  await ev(() => { closeSheet(); UI.pk = { mode: 'add', kind: 's', q: '', g: 'back' }; drawPicker(); }); await shot('7-builder');
  await ev(() => { UI.pl = { ex: 'lmSquat' }; drawPlayer(); }); await page.waitForTimeout(2500); await shot('8-video');
});
