import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

// The app's service worker takes over the page a moment after it opens, and a request in that moment slips past the stand-in server below.
test.use({ serviceWorkers: 'block' });

test('WHOOP settings give the Claude connector address, and disconnecting retires it', async ({ page }) => {
  await openApp(page);
  await page.route('**/api/whoop-data*', (r) => r.fulfill({ json: { connected: true, records: [], sleeps: [], cycles: [], workouts: [], workoutAccess: true, body: null } }));
  await page.route('**/api/whoop-logout', (r) => r.fulfill({ json: { ok: true } }));
  await page.evaluate(() => { S.whoop.key = 'k'.repeat(64); S.whoop.connected = true; S.whoop.last = Date.now(); save(); settingsSheet('recovery'); });
  await page.click('[data-a="wclaude"]');
  await expect(page.locator('#panel')).toContainText('Use WHOOP in Claude chats');
  await expect(page.locator('#panel')).toContainText('Keep this address private');
  expect(await page.evaluate(() => whClaudeUrl())).toBe('http://localhost:8790/api/whoop-mcp?k=' + 'k'.repeat(64));
  await page.evaluate(() => { closeSheet(); settingsSheet('recovery'); });
  await page.click('[data-a="wdisconnect"]');
  await expect.poll(() => page.evaluate(() => S.whoop.connected)).toBe(false);
  expect(await page.evaluate(() => S.whoop.key)).toBe('');
  noErrors(page);
});

test('disconnecting WHOOP offline is finished once the phone is online again', async ({ page }) => {
  await openApp(page);
  const heard = []; let up = false;
  await page.context().route('**/api/whoop-logout', (r) => { if (!up) return r.abort(); heard.push(r.request().headers()); return r.fulfill({ json: { ok: true, done: true } }); });
  await page.evaluate(() => { S.whoop.key = 'k'.repeat(64); S.whoop.connected = true; S.whoop.last = Date.now(); save(); settingsSheet('recovery'); });
  await page.click('[data-a="wdisconnect"]');
  await expect(page.locator('body')).toContainText('IRON finishes it when you’re online');
  expect(await page.evaluate(() => [S.whoop.connected, S.whoop.key, whoopByes().length])).toEqual([false, '', 1]);
  up = true; await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => page.evaluate(() => whoopByes().length)).toBe(0);
  expect(heard.length).toBe(1); expect(heard[0]['x-iron-key']).toBe('k'.repeat(64)); expect(+heard[0]['x-iron-ago']).toBeGreaterThanOrEqual(0);
  noErrors(page);
});
