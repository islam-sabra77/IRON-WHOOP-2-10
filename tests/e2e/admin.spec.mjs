import { test, expect } from '@playwright/test';

test('reports page lists feedback and errors by date and keeps the key out of the address', async ({ page }) => {
  const seen = [];
  const now = Date.now();
  await page.route('**/api/feedback*', (r) => { seen.push({ url: r.request().url(), key: r.request().headers()['x-iron-admin'] }); return r.fulfill({ json: [{ t: now - 864e5, kind: 'idea', text: 'Dark mode on the timer', tab: 'train', v: 'iron-x' }, { t: now, kind: 'problem', text: 'Timer froze <b>twice</b>', tab: 'train', v: 'iron-x' }] }); });
  await page.route('**/api/log-error*', (r) => { seen.push({ url: r.request().url(), key: r.request().headers()['x-iron-admin'] }); return r.fulfill({ json: [{ t: now, msg: 'TypeError: x is undefined', src: 'js/03-home-train-share.js:12', stack: 'at render', tab: 'home', v: 'iron-x' }] }); });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  await expect(page.locator('#list .card')).toHaveCount(2);
  // newest first, escaped
  await expect(page.locator('#list .card').first()).toContainText('Timer froze <b>twice</b>');
  await expect(page.locator('#list h2')).toHaveCount(2);
  await page.click('[data-tab="errors"]');
  await expect(page.locator('#list .card')).toHaveCount(1);
  await expect(page.locator('#list')).toContainText('TypeError: x is undefined');
  expect(seen.every((s) => s.key === 'secret-key-123' && !s.url.includes('secret-key-123'))).toBe(true);
  expect(errors).toEqual([]);
});

test('reports page explains a wrong key', async ({ page }) => {
  await page.route('**/api/feedback*', (r) => r.fulfill({ status: 403, json: { error: 'forbidden' } }));
  await page.route('**/api/log-error*', (r) => r.fulfill({ status: 403, json: { error: 'forbidden' } }));
  await page.goto('/admin.html');
  await page.fill('#key', 'wrong');
  await page.click('#login button[type=submit]');
  await expect(page.locator('#status')).toContainText('not accepted');
  await expect(page.locator('#login')).toBeVisible();
});

test('reports page shows anonymous user counts', async ({ page }) => {
  const now = Date.now(), day = (n) => new Date(now - n * 864e5).toISOString().slice(0, 10);
  let usageKey = null;
  await page.route('**/api/feedback*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/log-error*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/usage*', (r) => { usageKey = r.request().headers()['x-iron-admin']; return r.fulfill({ json: {
    since: day(20),
    devices: { total: 12, today: 3, d7: 7, d30: 11, daily: Array.from({ length: 30 }, (_, i) => ({ day: day(29 - i), n: i % 4 })) },
    whoop: { total: 9, connectedNow: 8, today: 2, d7: 6, d30: 9, daily: [] },
  } }); });
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  const users = page.locator('#users');
  await expect(users).toContainText('Phones using IRON');
  await expect(users.locator('.stats').first().locator('.stat b')).toHaveText(['3', '7', '11', '12']);
  await expect(users.locator('.stats').nth(1).locator('.stat b')).toHaveText(['6', '9', '9', '8']);
  await expect(users.locator('.bars i')).toHaveCount(30);
  expect(usageKey).toBe('secret-key-123');
});

test('reports page still opens when the user count is missing', async ({ page }) => {
  await page.route('**/api/feedback*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/log-error*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/usage*', (r) => r.fulfill({ status: 404, body: 'not found' }));
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  await expect(page.locator('#users')).toContainText('not available yet');
  await expect(page.locator('#list')).toContainText('Nothing here yet');
});
