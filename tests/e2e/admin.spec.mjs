import { test, expect } from '@playwright/test';
import { openApp } from './helpers.mjs';

// The app's service worker takes over the page a moment after it opens, and a request in that moment slips past the stand-in server below.
test.use({ serviceWorkers: 'block' });

test('reports page groups errors, lists feedback and keeps the key out of the address', async ({ page }) => {
  const seen = [];
  const now = Date.now();
  await page.route('**/api/feedback*', (r) => { seen.push({ url: r.request().url(), key: r.request().headers()['x-iron-admin'] }); return r.fulfill({ json: [{ t: now - 864e5, kind: 'idea', text: 'Dark mode on the timer', tab: 'train', v: 'iron-x' }, { t: now, kind: 'problem', text: 'Timer froze <b>twice</b>', tab: 'train', v: 'iron-x' }] }); });
  await page.route('**/api/log-error*', (r) => { seen.push({ url: r.request().url(), key: r.request().headers()['x-iron-admin'] }); return r.fulfill({ json: [{ t: now - 2000, msg: 'Set 4 failed', src: 'js/03-home-train-share.js:90', tab: 'train', v: 'iron-x' }, { t: now - 1000, msg: 'Set 9 failed', src: 'js/03-home-train-share.js:90', tab: 'train', v: 'iron-x' }, { t: now, msg: 'TypeError: x is undefined', src: 'js/03-home-train-share.js:12', stack: 'at render', tab: 'home', v: 'iron-x' }] }); });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  await page.click('[data-tab="issues"]');
  await expect(page.locator('#list .iss')).toHaveCount(2); // three reports, two problems
  await expect(page.locator('#list .iss').first()).toContainText('2×'); // the most frequent first, whatever the numbers in its text
  await expect(page.locator('#list .iss').first()).toContainText('Set 9 failed');
  await expect(page.locator('#list .iss').nth(1)).toContainText('TypeError: x is undefined');
  await page.click('[data-list="feedback"]');
  await expect(page.locator('#list .iss')).toHaveCount(2);
  // newest first, escaped
  await expect(page.locator('#list .iss').first()).toContainText('Timer froze <b>twice</b>');
  await page.click('[data-kind="idea"]');
  await expect(page.locator('#list .iss')).toHaveCount(1);
  await expect(page.locator('#list .iss')).toContainText('Dark mode on the timer');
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

const now = Date.now(), dayAgo = (n) => new Date(now - n * 864e5).toISOString().slice(0, 10);
const usage = (o = {}) => ({ at: now, since: dayAgo(20),
  devices: { total: 12, today: 3, yesterday: 4, d7: 7, prev7: 5, new7: 2, newPrev7: 1, d30: 11, prev30: null, daily: Array.from({ length: 21 }, (_, i) => ({ day: dayAgo(20 - i), n: i % 4, fresh: i % 4 === 3 ? 1 : 0 })) },
  whoop: { total: 9, today: 2, yesterday: 3, d7: 5, prev7: 5, new7: 0, newPrev7: 0, d30: 6, prev30: null, daily: [], limit: 10, connected: { members: 5, week: 4, idle: 1, logins: 8, ended: 1, unknown: 0, unknownWeek: 0, unknownLast: null } }, ...o });

test('reports page counts WHOOP members once each, compares with the week before, and shows no names up front', async ({ page }) => {
  let usageKey = null; const posts = [];
  await page.route('**/api/feedback*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/log-error*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/ai-usage*', (r) => (r.request().url().includes('view=accounts') ? r.fulfill({ json: { total: 1, confirmed: 1, paid: 0, more: 0, accounts: [{ id: 'u:sara', username: 'sara', email: 's•••@example.com', confirmed: true, joined: now - 864e5, lastSignIn: now, plan: 'free', used: 0, limit: 0 }] } }) : r.fulfill({ status: 500, json: {} })));
  await page.route('**/api/usage*', (r) => { if (r.request().method() === 'POST') { posts.push(JSON.parse(r.request().postData())); return r.fulfill({ json: { ok: true, whoopLimit: 100 } }); } usageKey = r.request().headers()['x-iron-admin']; return r.fulfill({ json: usage() }); });
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  await expect(page.locator('#tiles .val')).toHaveText(['5of 10', '1', '7', '–']);
  await expect(page.locator('#tiles')).toContainText('5 places left');
  await expect(page.locator('#tiles')).toContainText('+2 on last week');
  await expect(page.locator('#week')).toContainText('7 used IRON, up from 5 the week before. 2 were new.');
  await expect(page.locator('#week')).toContainText('1 connected member hasn’t used it in IRON for 30 days');
  await expect(page.locator('#active tbody tr').first().locator('td b')).toHaveText(['3', '7', '11']);
  await expect(page.locator('#daily [data-day]')).toHaveCount(21);
  await page.click(`#daily [data-day="${dayAgo(1)}"]`);
  await expect(page.locator('#daily .read')).toContainText('3 phones, 1 new');
  expect(usageKey).toBe('secret-key-123');
  await page.click('[data-tab="people"]');
  await expect(page.locator('#whoop .val')).toHaveText(['5of 10', '4', '1']);
  await expect(page.locator('#accts table')).toBeHidden(); // usernames stay closed until asked for
  await page.click('#whoop summary'); await page.fill('#wlimit [name="limit"]', '100'); await page.click('#wlimit button');
  await expect(page.locator('#whoop .val').first()).toHaveText('5of 100');
  expect(posts).toEqual([{ whoopLimit: 100 }]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // logins without a known owner: the count says so and promises no more places than there can be
  const u = usage(); Object.assign(u.whoop.connected, { members: 3, unknown: 2, unknownLast: now - 9 * 864e5 }); u.devices.once = 90;
  await page.unroute('**/api/usage*'); await page.route('**/api/usage*', (r) => r.fulfill({ json: u })); await page.click('#reload');
  await expect(page.locator('#whoop .val').first()).toHaveText('3+of 10');
  await expect(page.locator('#whoop')).toContainText('Other logins, owner not known'); await expect(page.locator('#phones')).toContainText('Opened once, not counted90');
  await page.click('[data-tab="over"]'); await expect(page.locator('#tiles')).toContainText('At most 7 places left');
  await expect(page.locator('#week')).toContainText('at least 3 members. 2 logins have no known owner yet');
});

test('reports page still opens when some numbers are missing', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/feedback*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/log-error*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/usage*', (r) => r.fulfill({ status: 404, body: 'not found' }));
  await page.route('**/api/ai-usage*', (r) => r.fulfill({ status: 404, body: 'not found' }));
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  await expect(page.locator('#daily')).toContainText('couldn’t be loaded');
  await page.click('[data-tab="people"]');
  await expect(page.locator('#whoop')).toContainText('couldn’t be loaded');
  await page.click('[data-tab="issues"]');
  await expect(page.locator('#list')).toContainText('Nothing here for this period');
  expect(errors).toEqual([]);
});

test('an app left open since yesterday is counted again when it comes back', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false })); // test browsers aren't counted
  await openApp(page);
  let pings = 0; await page.context().route('**/api/usage', (r) => { pings++; return r.fulfill({ json: { ok: true } }); });
  await page.evaluate(() => { localStorage.setItem('iron-seen', '2026-01-01'); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(5500); expect(pings, 'nothing is counted before IRON is set up').toBe(0);
  await page.evaluate(() => { S.done['2026-01-01'] = { t: 1 }; document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(() => pings, { timeout: 9000 }).toBeGreaterThan(0);
  const today = await page.evaluate(() => new Date().toISOString().slice(0, 10));
  await expect.poll(() => page.evaluate(() => localStorage.getItem('iron-seen'))).toBe(today);
});
