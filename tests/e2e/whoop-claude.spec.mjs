import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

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
