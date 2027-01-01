import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, noErrors, openDay } from './helpers.mjs';

// Recovery sessions anyone can add to a day, without a coach.
const tick = (p) => p.evaluate(() => S.recov.map((x) => [x.k, x.min, x.from, ccRecDone(x.id, todayS())]));

test('a sauna today and a cold plunge every week, without a coach', async ({ page }) => {
  await openApp(page); const t = await page.evaluate(() => todayS()); await openDay(page, t);
  await page.click('.daytools [data-a="rvnew"]'); await expect(page.locator('#panel .ccgrid button')).toHaveCount(15);
  await page.click('#panel [data-a="rvkind"][data-v="sauna"]'); await expect(page.locator('#panel')).toContainText('no alcohol');
  for (let i = 0; i < 3; i++) await page.click('#panel [data-a="rvadj"][data-f="min"][data-v="5"]'); await expect(page.locator('#panel input[data-f="min"]')).toHaveValue('20'); // never past the limit
  await page.fill('#panel input[data-f="c"]', '200'); await page.locator('#panel input[data-f="c"]').blur(); await expect(page.locator('#panel input[data-f="c"]')).toHaveValue('90');
  await page.fill('#panel input[data-f="note"]', 'Gym sauna'); await page.click('#panel [data-a="rvsave"]');
  await expect(page.locator('.ccrec')).toHaveCount(1); await expect(page.locator('.ccrec')).toContainText('Gym sauna'); await expect(page.locator('.ccrec')).not.toContainText('Coach');
  await openDay(page, await page.evaluate(() => addD(todayS(), 7))); await expect(page.locator('.ccrec')).toHaveCount(0);
  // every week
  await openDay(page, t); await page.click('.daytools [data-a="rvnew"]'); await page.click('#panel [data-a="rvkind"][data-v="plunge"]'); await page.click('#panel [data-a="rvset"][data-f="rep"][data-v="1"]'); await expect(page.locator('#panel .ccchips.seven .on')).toHaveCount(1); await page.click('#panel [data-a="rvsave"]');
  await expect(page.locator('.ccrec')).toHaveCount(2);
  await page.locator('.ccrec').last().locator('[data-a="ccrec"]').click(); await expect(page.locator('.ccrec.done')).toHaveCount(1); expect((await tick(page))[1]).toEqual(['plunge', 2, 'me', true]);
  // Home shows both, and one can be ticked there
  await page.evaluate(() => { S.prefs.homeChk = true; UI.tab = 'home'; rerender(); }); await expect(page.locator('.hg-checks')).toContainText('1 recovery session'); await page.locator('.hg-checks [data-a="ccrec"]').first().click(); await expect(page.locator('.hg-checks')).not.toContainText('recovery session');
  // next week: change one, leave one out, end it
  const next = await page.evaluate(() => addD(todayS(), 7)); await openDay(page, next); await expect(page.locator('.ccrec [data-a="cctimer"]')).toHaveCount(0);
  await page.click('.ccrec [data-a="rvedit"]'); await page.click('#panel [data-a="rvadj"][data-f="min"][data-v="1"]'); await page.click('#panel [data-a="rvsave"]'); await expect(page.locator('.ccrec')).toContainText('3 min');
  await openDay(page, t); await expect(page.locator('.ccrec').last()).toContainText('2 min');
  await openDay(page, next); await page.click('.ccrec [data-a="rvout"]'); await page.click('#panel [data-a="rvout"][data-v="day"]'); await expect(page.locator('.ccrec')).toHaveCount(0);
  await openDay(page, await page.evaluate(() => addD(todayS(), 14))); await expect(page.locator('.ccrec')).toHaveCount(1); await page.click('.ccrec [data-a="rvout"]'); await page.click('#panel [data-a="rvout"][data-v="all"]'); await expect(page.locator('.ccrec')).toHaveCount(0); await page.click('#toast [data-a="toastundo"]'); await expect(page.locator('.ccrec')).toHaveCount(1);
  // found in search, and kept after a restart
  await page.reload(); expect(await page.evaluate(() => S.recov.length)).toBeGreaterThanOrEqual(3);
  await page.evaluate(() => searchSheet('sauna')); await page.click('#srlist [data-v="rvnew"]'); await expect(page.locator('#panel .ccgrid')).toBeVisible();
  noErrors(page);
});

test('a health condition asks for a doctor’s OK first, and under 18 there is no heat or cold', async ({ page }) => {
  await openApp(page); await page.evaluate(() => { S.prof = Object.assign({}, S.prof, { ans: Object.assign({}, S.prof && S.prof.ans, { age: 40, health: ['bp'], cleared: false }) }); UI.tab = 'train'; UI.date = todayS(); rerender(); });
  await page.click('[data-a="rvnew"]'); await expect(page.locator('#panel .ccgrid [disabled]')).toHaveCount(6); await page.click('#panel [data-a="rvok"]'); await expect(page.locator('#panel .ccgrid [disabled]')).toHaveCount(0);
  await page.click('#panel [data-a="rvkind"][data-v="sauna"]'); await expect(page.locator('#panel .cxissue')).toContainText('ask a doctor'); await expect(page.locator('#panel [data-a="rvsave"]')).toBeEnabled();
  await page.evaluate(() => { S.prof.ans.age = 16; rcOpen(todayS()); }); await expect(page.locator('#panel .ccgrid [disabled]')).toHaveCount(6); await expect(page.locator('#panel [data-a="rvok"]')).toHaveCount(0); await expect(page.locator('#panel')).toContainText('for adults');
  noErrors(page);
});

test('pictures: adding a session, both languages, light and dark, and nothing runs off the page', async ({ browser }) => {
  test.setTimeout(120_000); fs.mkdirSync('screens', { recursive: true }); const wide = {};
  const cx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), page = await cx.newPage(); await openApp(page);
  await page.evaluate(() => { S.prof = Object.assign({}, S.prof, { ans: Object.assign({}, S.prof && S.prof.ans, { name: 'Omar', age: 34, health: [] }) }); S.guide = { off: 1 }; S.prefs.homeChk = true; S.habits = (S.habits || []).slice(0, 2); S.supps = S.supps.slice(0, 2); save(); });
  const shot = async (n) => { await page.evaluate(() => document.getElementById('toast').classList.add('hide')); await page.waitForTimeout(450); const w = await page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('#panel *, .daytools *')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && (b.right > innerWidth + 1 || b.left < -1)).map(() => 1)].reduce((a, b) => a + b, 0)); if (w > 0) wide[n] = w; await page.screenshot({ path: `screens/care-${n}.jpg`, type: 'jpeg', quality: 84 }); };
  // a rest day, when there is one this week
  const day = await page.evaluate(() => { for (let i = 0; i < 7; i++) { const d = addD(todayS(), i); if (tplOf(d) === 'rest') return d; } return todayS(); });
  for (const [lang, theme] of [['en', 'light'], ['ar', 'dark'], ['en', 'dark'], ['ar', 'light']]) {
    const k = `${lang}-${theme}`; await page.evaluate(([l, t]) => { S.recov = []; S.recLog = {}; S.prefs.lang = l; save(); applyDisplay(); applyTheme(t); }, [lang, theme]); await openDay(page, day); await page.evaluate(() => document.querySelector('.daytools').scrollIntoView({ block: 'center' })); await shot(`own-day-${k}`);
    await page.click('[data-a="rvnew"]'); await shot(`own-pick-${k}`); await page.click('#panel [data-a="rvkind"][data-v="sauna"]'); await page.click('#panel [data-a="rvset"][data-f="rep"][data-v="1"]'); await shot(`own-sauna-${k}`); await page.click('#panel [data-a="rvsave"]');
    await page.evaluate(() => { rcOpen(UI.date); rcPick('plunge'); UI.rcm.w = 'am'; rcSave(); if (UI.date !== todayS()) ['sauna', 'plunge'].forEach((k) => { rcOpen(todayS()); rcPick(k); rcSave(); }); ccRecTick(ccRecFor(todayS()).find((x) => x.k === 'plunge').id, todayS(), 1); save(); rerender(); });
    await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('.ccrec').previousElementSibling.scrollIntoView({ block: 'center' })); await shot(`own-added-${k}`);
    await page.evaluate(() => { UI.tab = 'home'; rerender(); document.querySelector('.hg-sess').scrollIntoView(); }); await shot(`own-home-${k}`);
  }
  expect(wide).toEqual({}); noErrors(page); await cx.close();
});
