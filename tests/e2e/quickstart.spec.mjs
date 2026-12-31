import { test, expect } from '@playwright/test';
import { localPhone } from './helpers.mjs';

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
