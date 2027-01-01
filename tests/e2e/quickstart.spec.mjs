import { test, expect } from '@playwright/test';
import { localPhone, openApp, noErrors } from './helpers.mjs';

test('quick start builds a plan in a few taps and the first-week guide appears', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await localPhone(page); // without accounts: the Get started path
  await page.goto('/');
  await expect(page.locator('#onb')).toBeVisible();
  await page.click('[data-a="obstart"]');
  await page.click('[data-a="obquick"]');
  const steps = [];
  for (let i = 0; i < 8; i++) {
    const st = await page.evaluate(() => OB_STEPS[UI.ob.step]); steps.push(st);
    if (st === 'review') break;
    if (st === 'skills') await page.click('#onb [data-a="obtog"][data-v="grip"]');
    await page.click('#onb [data-a="obnext"]');
  }
  expect(steps).toEqual(['health', 'goal', 'schedule', 'equip', 'inj', 'skills', 'review']);
  await Promise.all([page.waitForEvent('load'), page.click('#onb [data-a="obfinish"]')]);
  await page.waitForFunction(() => typeof fwCard === 'function');
  expect(await page.evaluate(() => !!S.prof && Object.keys(S.prof.plan.tpls).length > 0)).toBe(true);
  expect(await page.evaluate(() => skillCfg())).toEqual({ focus: ['grip'], mode: 'section', mins: 10 });
  await page.evaluate(() => { UI.tab = 'home'; rerender(); });
  await expect(page.locator('.fwg')).toContainText('Your first week');
  await expect(page.locator('.fwg .fwi.ok')).toContainText('Build your plan');
  // once there is training to lose, the backup reminder joins the guide instead of replacing it
  await expect(page.locator('.protect')).toHaveCount(0);
  await page.evaluate(() => { S.logs[todayS()] = { s0: { ex: 'bbBench', sets: [{ w: '60', r: '5', d: 1 }] } }; save(); rerender(); });
  await expect(page.locator('.protect')).toBeVisible();
  await expect(page.locator('.fwg')).toBeVisible();
  await page.click('.fwg [data-a="fwoff"]');
  await expect(page.locator('.fwg')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// Where a choice sits on the screen, before and after it is picked: the page must not move under the finger.
// The one exception: an answer that makes the page shorter (a note at the end goes away) can only leave it at its new end.
async function pickStays(page, box, el, what) {
  await el.evaluate((b) => b.scrollIntoView({ block: 'center' }));
  const at = () => el.evaluate((e, q) => { const b = document.querySelector(q); return { top: e.getBoundingClientRect().top, scroll: b.scrollTop, max: b.scrollHeight - b.clientHeight }; }, box);
  const was = await at(); await el.click(); const now = await at();
  const want = Math.min(was.scroll, now.max);
  expect(Math.abs(now.scroll - want), `${what}: the page stays (${JSON.stringify([was, now])})`).toBeLessThanOrEqual(1);
  expect(Math.abs(now.top - was.top - (was.scroll - want)), `${what}: nothing above it moves (${JSON.stringify([was, now])})`).toBeLessThanOrEqual(1);
  return was.scroll;
}

for (const lang of ['en', 'ar']) test(`setup (${lang}): picking an answer never moves the page, and every step opens at the top`, async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 520 }); // short, so that every long step scrolls
  await localPhone(page);
  await page.goto('/');
  await page.click('[data-a="obstart"]');
  if (lang === 'ar') await page.evaluate(() => { prefs().lang = 'ar'; applyDisplay(); drawOb(); });
  await page.click('#onb [data-a="obnext"]');
  const top = () => page.evaluate(() => document.getElementById('onb').scrollTop), step = () => page.evaluate(() => OB_STEPS[UI.ob.step]);
  const moved = []; // the steps where the page really was scrolled when an answer was picked
  for (let i = 0; i < 20; i++) {
    const st = await step(); expect(await top(), st + ' opens at the top').toBe(0);
    const all = await page.locator('#onb .obwrap button[data-a]:not(.obnav button)').evaluateAll((l) => l.map((b) => [b.dataset.a, b.dataset.f || '', b.dataset.v || '']).filter((x) => /^ob(pick|tog|day|sqpick|sqtog)$/.test(x[0])));
    // the lowest choice of the step, and one in the middle
    for (const [a, f, v] of [all.at(-1), all[Math.floor(all.length / 2)]].filter(Boolean)) {
      const alone = f && all.filter((x) => x[1] === f).length === 1; // a single switch changes its own value when tapped
      const el = page.locator(`#onb [data-a="${a}"]${alone ? '' : `[data-v="${v}"]`}${f ? `[data-f="${f}"]` : ''}`).first();
      if (!(await el.count())) continue; // the first pick took this question away
      if (await pickStays(page, '#onb', el, `${st} ${f} ${v}`)) moved.push(st);
      if (a === 'obtog' || a === 'obday') await pickStays(page, '#onb', el, `${st} ${f} ${v} again`); // and taken back
    }
    if (st === 'review') break;
    if (st === 'life') { // back and forward again also start at the top
      await page.click('#onb [data-a="obback"]'); expect(await top()).toBe(0); await page.click('#onb [data-a="obnext"]'); expect(await top()).toBe(0);
    }
    if (st === 'stack') await page.click('#onb [data-a="obpick"][data-f="supps"][data-v="quiz"]');
    await page.click('#onb [data-a="obnext"]'); expect(await step()).not.toBe(st);
  }
  expect(await step()).toBe('review');
  for (const st of ['goal', 'health', 'equip', 'inj', 'test2', 'life', 'food', 'suppq']) expect(moved, 'scrolled on ' + st).toContain(st);
  expect(errors).toEqual([]);
});

test('setup: typed text, lists and the keyboard focus stay when an answer is picked', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 520 });
  await localPhone(page);
  await page.goto('/');
  await page.click('[data-a="obstart"]');
  await page.evaluate(() => { UI.ob.step = OB_STEPS.indexOf('food'); drawOb(); });
  await page.locator('#onb textarea[data-f="avoid"]').pressSequentially('mushrooms');
  // as on an iPhone, where tapping a button leaves the text box selected
  await page.evaluate(() => document.querySelector('#onb [data-f="mealsN"][data-v="4"]').click());
  await expect(page.locator('#onb textarea[data-f="avoid"]')).toHaveValue('mushrooms');
  await page.focus('#onb [data-f="budget"][data-v="low"]'); await page.keyboard.press('Enter');
  expect(await page.evaluate(() => [document.activeElement.dataset.f, document.activeElement.dataset.v, UI.ob.a.budget])).toEqual(['budget', 'low', 'low']);
  await page.evaluate(() => { UI.ob.step = OB_STEPS.indexOf('schedule'); drawOb(); });
  const day = page.locator('#onb select[data-f="longDay"]'); await day.evaluate((b) => b.scrollIntoView({ block: 'center' }));
  const y = await page.evaluate(() => document.getElementById('onb').scrollTop); await day.selectOption('2');
  await expect(day).toHaveValue('2'); expect(Math.abs(await page.evaluate(() => document.getElementById('onb').scrollTop) - y)).toBeLessThanOrEqual(1);
});

for (const lang of ['en', 'ar']) test(`other forms (${lang}): a sheet stays in place when an answer is picked, and another sheet opens at the top`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // the sheet slides up as it opens
  await openApp(page); await page.setViewportSize({ width: 390, height: 480 });
  if (lang === 'ar') await page.evaluate(() => { prefs().lang = 'ar'; applyDisplay(); });
  await page.evaluate(() => morningSheet(todayS()));
  await page.fill('#mcrhr', '58');
  for (const f of ['stress', 'energy', 'sore']) expect(await pickStays(page, '#panel', page.locator(`#panel [data-a="mcset"][data-f="${f}"][data-v="4"]`), f)).toBeGreaterThan(0);
  await expect(page.locator('#mcrhr')).toHaveValue('58'); // typed before the answers were picked
  await page.evaluate(() => goalSheet()); expect(await page.evaluate(() => document.getElementById('panel').scrollTop)).toBe(0);
  await page.evaluate(() => { document.getElementById('panel').scrollTop = 999; closeSheet(); goalSheet(); }); expect(await page.evaluate(() => document.getElementById('panel').scrollTop)).toBe(0);
  await page.setViewportSize({ width: 390, height: 360 }); // a shorter form
  await page.evaluate(() => { closeSheet(); S.wdata[todayS()] = { rec: 70, hrv: 60, rhr: 50 }; S.whoop.connected = true; S.whoop.last = Date.now(); readinessSheet(todayS()); });
  await expect(page.locator('#panel [data-a="rcset"]')).toHaveCount(10);
  expect(await pickStays(page, '#panel', page.locator('#panel [data-a="rcset"][data-f="energy"][data-v="5"]'), 'readiness')).toBeGreaterThan(0);
  noErrors(page);
});
