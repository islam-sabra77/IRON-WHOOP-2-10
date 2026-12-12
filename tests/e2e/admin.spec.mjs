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
