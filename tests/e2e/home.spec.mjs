import { test, expect } from '@playwright/test';
import { openApp, noErrors, liftingDay } from './helpers.mjs';

const goHome = (page) => page.evaluate(() => { UI.tab = 'home'; rerender(); });

test('Home keeps "At a glance" to one compact row', async ({ page }) => {
  await openApp(page);
  await goHome(page);
  const row = page.locator('.hg-strip');
  await expect(row).toHaveCount(1);
  await expect(row.locator('.hg-chip')).toHaveCount(6);
  await expect(page.locator('.hg-grid')).toHaveCount(0);
  // six equal tiles, three in a row
  const box = await row.locator('.hg-chip').evaluateAll((els) => els.map((el) => { const b = el.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; }));
  expect(Math.max(...box.map((b) => b[0])) - Math.min(...box.map((b) => b[0]))).toBeLessThan(2);
  expect(Math.max(...box.map((b) => b[1])) - Math.min(...box.map((b) => b[1]))).toBeLessThan(2);
  const h = await row.evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeLessThan(150);
  await row.locator('[data-v="travel"]').click();
  await expect.poll(() => page.evaluate(() => UI.tab)).not.toBe('home');
  noErrors(page);
});

test('a one-line coach note sits under the readiness gauge', async ({ page }) => {
  await openApp(page);
  const d = await liftingDay(page);
  // a plan change on the day comes first
  const note = await page.evaluate((d) => { S.ready[d] = 'y'; return hCoachNote(d); }, d);
  expect(note).toMatch(/^Yellow day: lighter session/);
  // with no plan change, the latest coach review headline shows
  const t = await page.evaluate(() => {
    const t = todayS(); delete S.ready[t];
    airStore()[sunOf(t)] = { at: t, v: 1, r: { headline: 'Solid week, keep sleeping 8 hours', wins: [], watch: [], next: [] } };
    return t;
  });
  const changes = await page.evaluate((t) => (inPlan(t) ? dayWhy(t).length : 0), t);
  await goHome(page);
  const line = page.locator('.hg-hero .hg-coach');
  await expect(line).toHaveCount(1);
  if (!changes) await expect(line).toContainText('Coach: Solid week, keep sleeping 8 hours');
  const lines = await line.locator('span').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || '20')));
  expect(lines).toBeLessThanOrEqual(1);
  noErrors(page);
});
