import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

const uniq = () => 'u' + Math.random().toString(36).slice(2, 10);
async function lastCode(request, email, kind) {
  let code = null;
  await expect.poll(async () => { const list = await (await request.get('/__test/mail?to=' + encodeURIComponent(email))).json(); const m = list.filter((x) => x.kind === kind).at(-1); code = m && m.code; return !!code; }).toBe(true);
  return code;
}

test('create an account, confirm the email, then sign in on a fresh phone and get the data back', async ({ page, browser, request }) => {
  test.setTimeout(90_000);
  await openApp(page);
  const user = uniq(), email = user + '@example.com', pw = 'blue horse 42 runs';
  await page.evaluate(() => { S.logs['2026-12-01'] = { 's0-0': { ex: 'incDB', sets: [{ w: '27.5', r: '9', d: 1 }] } }; save(); });
  await page.evaluate(() => syncSheet());
  await page.click('[data-a="acctopen"]');
  await page.fill('#aupuser', user); await page.fill('#aupemail', email);
  await page.fill('#auppw', 'short'); await page.click('[data-a="acctup"]');
  await expect(page.locator('#acctmsg')).toContainText('at least 10');
  await page.fill('#auppw', pw); await page.click('[data-a="acctup"]');
  await expect(page.locator('#acode')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => syncOn())).toBe(true);
  await page.fill('#acode', '000000' === (await lastCode(request, email, 'verify')) ? '111111' : '000000');
  await page.click('[data-a="acctverify"]');
  await expect(page.locator('#acctmsg')).toContainText('isn’t right');
  await page.fill('#acode', await lastCode(request, email, 'verify'));
  await page.click('[data-a="acctverify"]');
  await expect(page.locator('#panel')).toContainText('Signed in as ' + user);
  await expect.poll(() => page.evaluate(() => !!(S.sync && S.sync.at))).toBe(true);
  noErrors(page);

  // a second phone: sign in from the questionnaire's first screen
  const ctx = await browser.newContext(); const p2 = await ctx.newPage();
  const errs = []; p2.on('pageerror', (e) => errs.push(e.message)); p2.on('dialog', (d) => d.accept());
  await p2.goto('/index.html');
  await p2.click('[data-a="acctsignin"]');
  await p2.fill('#ainuser', user.toUpperCase()); await p2.fill('#ainpw', 'wrong password here');
  await p2.click('[data-a="acctin"]');
  await expect(p2.locator('#acctmsg')).toContainText('isn’t right', { timeout: 20_000 });
  await p2.fill('#ainpw', pw);
  await Promise.all([p2.waitForEvent('load', { timeout: 30_000 }), p2.click('[data-a="acctin"]')]);
  await expect.poll(() => p2.evaluate(() => typeof S !== 'undefined' && !!S.logs['2026-12-01'])).toBe(true);
  expect(await p2.evaluate(() => acct().username)).toBe(user);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('forgot password: reset by email code, old password stops working, then delete the account', async ({ page, request }) => {
  test.setTimeout(120_000);
  await openApp(page);
  const user = uniq(), email = user + '@example.com', pw1 = 'first long password 1', pw2 = 'second long password 2';
  await page.evaluate(() => acctSheet('signup'));
  await page.fill('#aupuser', user); await page.fill('#aupemail', email); await page.fill('#auppw', pw1);
  await page.click('[data-a="acctup"]');
  await expect(page.locator('#acode')).toBeVisible({ timeout: 20_000 });
  await page.fill('#acode', await lastCode(request, email, 'verify')); await page.click('[data-a="acctverify"]');
  await expect(page.locator('#panel')).toContainText('Signed in as');
  await page.click('[data-a="acctout"]');
  await page.click('[data-a="acctview"][data-v="forgot"]');
  await page.fill('#afid', email); await page.click('[data-a="acctforgot"]');
  await expect(page.locator('#arcode')).toBeVisible();
  await page.fill('#arcode', await lastCode(request, email, 'reset')); await page.fill('#arpw', pw2);
  await page.click('[data-a="acctreset"]');
  await expect(page.locator('#panel')).toContainText('Signed in as ' + user, { timeout: 20_000 });
  const v1 = await page.evaluate(([u, p]) => pwVerifier(u, p), [user, pw1]);
  expect((await request.post('/api/account?step=login', { data: { username: user, verifier: v1 } })).status()).toBe(401);
  await page.click('[data-a="acctview"][data-v="del"]');
  await page.fill('#adelpw', pw2);
  await Promise.all([page.waitForEvent('load', { timeout: 30_000 }), page.click('[data-a="acctdel"]')]);
  const v2 = await page.evaluate(([u, p]) => pwVerifier(u, p), [user, pw2]);
  expect((await request.post('/api/account?step=login', { data: { username: user, verifier: v2 } })).status()).toBe(401);
});
