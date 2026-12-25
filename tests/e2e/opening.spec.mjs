import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

const uniq = () => 'o' + Math.random().toString(36).slice(2, 10);
async function lastCode(request, email, kind) {
  let code = null;
  await expect.poll(async () => { const list = await (await request.get('/__test/mail?to=' + encodeURIComponent(email))).json(); const m = list.filter((x) => x.kind === kind).at(-1); code = m && m.code; return !!code; }).toBe(true);
  return code;
}

test('first screen: create account, sign in, or continue to the welcome screen and the questions', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/index.html');
  await expect(page.locator('#onb.onb-dark [data-a="acctsignup"]')).toBeVisible();
  await expect(page.locator('#onb [data-a="acctsignin"]')).toBeVisible();
  await expect(page.locator('#onb .obterms')).toContainText('not medical advice');
  await page.click('[data-a="acctsignup"]');
  await expect(page.locator('#onb .auth-seg button.on')).toHaveText('Create account');
  await expect(page.locator('#aupuser')).toBeVisible();
  await expect(page.locator('#sheet')).toBeHidden(); // a full page, not a sheet
  await page.click('#onb .auth-seg [data-v="signin"]');
  await expect(page.locator('#ainuser')).toBeVisible();
  await page.click('[data-a="obland"]');
  await expect(page.locator('#onb [data-a="acctsignup"]')).toBeVisible();
  await page.click('[data-a="obstart"]');
  await expect(page.locator('#onb .obwelcome')).toBeVisible();
  await expect(page.locator('#onb.onb-dark')).toHaveCount(0);
  await page.click('#onb [data-a="obnext"]');
  await expect(page.locator('#onb .obstep')).toHaveText('Step 1 of 16');
  expect(await page.evaluate(() => S.terms && S.terms.v)).toBe(1);
  // answer boxes in one group share one size
  await page.evaluate(() => { UI.ob.step = OB_STEPS.indexOf('life'); drawOb(); });
  for (const sel of ['[data-f="tod"]', '[data-f="habWish"]', '[data-f="stress"]']) {
    const boxes = await page.locator('#onb .obopt' + sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    expect(new Set(boxes.map((b) => b[0])).size, sel + ' widths').toBe(1);
    expect(new Set(boxes.map((b) => b[1])).size, sel + ' heights').toBe(1);
  }
  // titles in the questions are larger than the text under them
  const sz = await page.evaluate(() => ({ t: parseFloat(getComputedStyle(document.querySelector('#onb .fl2')).fontSize), s: parseFloat(getComputedStyle(document.querySelector('#onb .obsub')).fontSize) }));
  expect(sz.t).toBeGreaterThan(sz.s);
  expect(errors).toEqual([]);
});

test('sign up from the first screen, confirm the email, then carry on to the questions', async ({ page, request }) => {
  test.setTimeout(90_000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/index.html');
  await page.click('[data-a="acctsignup"]');
  const user = uniq(), email = user + '@example.com';
  await page.fill('#aupuser', user); await page.fill('#aupemail', email); await page.fill('#auppw', 'green river 77 jumps');
  await page.click('#onb [data-a="acctup"]');
  await expect(page.locator('#onb #acode')).toBeVisible({ timeout: 20_000 });
  await page.fill('#acode', await lastCode(request, email, 'verify'));
  await page.click('#onb [data-a="acctverify"]');
  await expect(page.locator('#onb .obwelcome')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => acct().username)).toBe(user);
  await expect(page.locator('#onb [data-a="obland"]')).toHaveCount(0); // signed in: no way back to the sign-up screen
  expect(errors).toEqual([]);
});

test('the bottom bar can hold the pages you pick, and the rest stay under More', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { UI.tab = 'more'; rerender(); });
  await page.click('[data-a="tabsedit"]');
  await page.click('[data-a="tabpick"][data-v="progress"]');
  await page.click('[data-a="tabpick"][data-v="supps"]');
  await expect(page.locator('#tabs .tab')).toHaveCount(5);
  expect(await page.locator('#tabs .tab').evaluateAll((t) => t.map((x) => x.dataset.v))).toEqual(['home', 'train', 'whoop', 'supps', 'more']);
  await page.click('[data-a="tabpick"][data-v="habits"]');
  await page.click('[data-a="tabpick"][data-v="goals"]'); // the bar is full: nothing changes
  await expect(page.locator('#tabs .tab')).toHaveCount(6);
  await page.click('#panel [data-a="close"]');
  await page.click('.tab[data-v="supps"]');
  await expect(page.locator('.tab.on')).toHaveAttribute('data-v', 'supps');
  await expect(page.locator('#view .backlink')).toHaveCount(0);
  await page.click('.tab[data-v="more"]');
  await page.click('.mitem[data-v="progress"]');
  await expect(page.locator('.tab.on')).toHaveAttribute('data-v', 'more');
  await expect(page.locator('#view .backlink')).toBeVisible();
  await page.evaluate(() => { UI.tab = 'more'; rerender(); });
  await page.click('[data-a="tabsedit"]'); await page.click('[data-a="tabreset"]');
  expect(await page.locator('#tabs .tab').evaluateAll((t) => t.map((x) => x.dataset.v))).toEqual(['home', 'train', 'progress', 'whoop', 'more']);
  noErrors(page);
});

test('long pages fold into sections that open with a tap and stay the way you left them', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { S.prefs.fold = {}; save(); UI.tab = 'progress'; rerender(); });
  const folds = page.locator('#view .card.fold');
  expect(await folds.count()).toBeGreaterThan(2);
  await expect(folds.nth(0)).not.toHaveClass(/folded/);
  await expect(folds.nth(2)).toHaveClass(/folded/);
  await folds.nth(2).locator('.foldh').click();
  await expect(folds.nth(2)).not.toHaveClass(/folded/);
  await page.evaluate(() => rerender());
  await expect(page.locator('#view .card.fold').nth(2)).not.toHaveClass(/folded/);
  await page.locator('#view .card.fold').nth(0).locator('.foldbtn').click();
  await expect(page.locator('#view .card.fold').nth(0)).toHaveClass(/folded/);
  await page.evaluate(() => { UI.tab = 'home'; rerender(); });
  await expect(page.locator('#view .card.fold')).toHaveCount(0); // Home doesn't fold
  noErrors(page);
});
