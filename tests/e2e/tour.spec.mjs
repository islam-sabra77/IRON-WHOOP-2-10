import { test, expect } from '@playwright/test';
import { openApp, noErrors, localPhone } from './helpers.mjs';

test('a first-time user gets the app tour once, and can step through it', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await localPhone(page);
  await page.goto('/index.html?tour=1'); // automated browsers skip the tour unless asked
  await page.click('[data-a="obskip"]');
  const panel = page.locator('#panel');
  await expect(panel.locator('.tour')).toContainText('Welcome to IRON', { timeout: 10_000 });
  await expect(panel).toContainText('Step 1 of 8');
  await panel.locator('[data-a="tournext"]').click();
  await expect(panel).toContainText('Home: today at a glance');
  await panel.locator('[data-a="tourback"]').click();
  await expect(panel).toContainText('Step 1 of 8');
  for (let i = 0; i < 7; i++) await panel.locator('[data-a="tournext"]').click();
  await expect(panel).toContainText('You’re ready');
  await panel.locator('[data-a="tourstart"]').click();
  expect(await page.evaluate(() => [UI.tab, UI.date === todayS(), !!S.tourSeen])).toEqual(['train', true, true]);
  // seen once: a reload does not show it again
  await page.reload();
  await page.waitForTimeout(3000);
  await expect(page.locator('#panel .tour')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Settings has a button that opens the tour, and Show me opens that part of the app', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => settingsSheet());
  await page.click('#set-tour [data-a="tour"]');
  const panel = page.locator('#panel');
  await expect(panel).toContainText('Step 1 of 8');
  await panel.locator('[data-a="tournext"]').click();
  await panel.locator('[data-a="tournext"]').click();
  await panel.locator('[data-a="tournext"]').click();
  await expect(panel).toContainText('Plan: your cycles and week');
  await panel.locator('[data-a="tourgo"]').click();
  expect(await page.evaluate(() => UI.tab)).toBe('plan');
  await expect(page.locator('#sheet')).toHaveClass(/hide/);
  noErrors(page);
});

test('the tour is in Arabic when the app is', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { prefs().lang = 'ar'; save(); tourOpen(0); });
  await expect(page.locator('#panel')).toContainText('أهلًا بك في IRON');
  noErrors(page);
});
