import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

const uniq = () => 'o' + Math.random().toString(36).slice(2, 10);
async function lastCode(request, email, kind) {
  let code = null;
  await expect.poll(async () => { const list = await (await request.get('/__test/mail?to=' + encodeURIComponent(email))).json(); const m = list.filter((x) => x.kind === kind).at(-1); code = m && m.code; return !!code; }).toBe(true);
  return code;
}

test('first screen: create an account or sign in, with no way past it without one', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/index.html');
  await expect(page.locator('#onb.onb-dark [data-a="acctsignup"]')).toBeVisible();
  await expect(page.locator('#onb [data-a="acctsignin"]')).toBeVisible();
  await expect(page.locator('#onb .obterms')).toContainText('not medical advice');
  await expect(page.locator('#onb .lp-title')).toHaveText(/Know when\s*to push\./);
  // the logo is centered and nothing runs off the side
  const mid = await page.locator('#onb .lp-logo').evaluate((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2); });
  expect(mid).toBeLessThan(2);
  // iPhone Safari with its bars showing: everything fits, with the same space above and below the headline
  const size = page.viewportSize();
  for (const [width, height] of [[393, 647], [375, 553]]) {
    await page.setViewportSize({ width, height });
    const g = await page.evaluate(() => { const r = (q) => document.querySelector('#onb ' + q).getBoundingClientRect(), o = document.getElementById('onb'); return { above: r('.lp-title').top - r('.lp-logo').bottom, below: r('.lp-actions').top - r('.lp-sub').bottom, over: o.scrollHeight - o.clientHeight }; });
    expect(Math.abs(g.above - g.below)).toBeLessThan(2);
    expect(g.over).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize(size);
  // a blurred layer behind the logo shows as a darker box in iPhone Safari
  expect(await page.locator('#onb, #onb *').evaluateAll((els) => els.filter((e) => getComputedStyle(e).filter.includes('blur')).length)).toBe(0);
  await page.click('[data-a="acctsignup"]');
  await expect(page.locator('#onb .auth-seg button.on')).toHaveText('Create account');
  await expect(page.locator('#aupuser')).toBeVisible();
  const small = await page.locator('#onb .auth-card').evaluate((c) => Math.min(...[...c.querySelectorAll('label, input, button, p')].filter((e) => e.offsetParent).map((e) => parseFloat(getComputedStyle(e).fontSize))));
  expect(small).toBeGreaterThanOrEqual(15); // easy to read on a phone
  // every box and button shares one left edge, one width and one height, and nothing makes Safari zoom in
  const rows = await page.locator('#onb .auth-card').evaluate((c) => [...c.querySelectorAll(':scope > .auth-seg, :scope > input, :scope > .cta')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.width, r.height].map(Math.round).join(); }));
  expect(new Set(rows).size).toBe(1);
  expect(await page.locator('#aupuser').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
  await expect(page.locator('#sheet')).toBeHidden(); // a full page, not a sheet
  await page.click('#onb .auth-seg [data-v="signin"]');
  await expect(page.locator('#ainuser')).toBeVisible();
  await expect(page.locator('#onb [data-a="obstart"]')).toHaveCount(0); // no guests
  await page.click('[data-a="obland"]');
  await expect(page.locator('#onb [data-a="acctsignup"]')).toBeVisible();
  await expect(page.locator('#onb [data-a="obstart"], #onb [data-a="obskip"]')).toHaveCount(0);
  await page.evaluate(() => obAuthDone()); // as after confirming the email (the next test does it for real)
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
  await page.evaluate(() => { UI.ob.step = OB_STEPS.indexOf('schedule'); drawOb(); });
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

test('someone already using IRON without an account gets the account screen, and keeps their training', async ({ page, request }) => {
  test.setTimeout(90_000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  // a phone that used IRON before accounts were required
  await page.addInitScript(() => {
    if (window.top !== window) return; // not inside video frames
    try { if (sessionStorage.getItem('iron-test-init')) return; sessionStorage.setItem('iron-test-init', '1'); } catch (e) { return; }
    localStorage.setItem('iron-acct-on', JSON.stringify({ v: false, t: Date.now() }));
  });
  await page.goto('/index.html');
  await page.click('[data-a="obskip"]');
  await page.evaluate(() => { S.logs['2026-12-02'] = { 's0-0': { ex: 'incDB', sets: [{ w: '30', r: '8', d: 1 }] } }; save(); localStorage.removeItem('iron-acct-on'); });
  await page.reload(); // accounts are on for this site now
  await expect(page.locator('#onb')).toContainText('Your best lifts are still ahead.', { timeout: 10_000 });
  await expect(page.locator('#onb [data-a="obstart"], #onb [data-a="obskip"], #onb [data-a="obclose"]')).toHaveCount(0);
  await page.click('#onb [data-a="acctsignup"]');
  await expect(page.locator('#onb .lp-sub')).toHaveText('Everything you’ve logged stays with you.');
  const user = uniq(), email = user + '@example.com';
  await page.fill('#aupuser', user); await page.fill('#aupemail', email); await page.fill('#auppw', 'quiet maple 55 hills');
  await page.click('#onb [data-a="acctup"]');
  await expect(page.locator('#onb #acode')).toBeVisible({ timeout: 20_000 });
  await page.fill('#acode', await lastCode(request, email, 'verify'));
  await page.click('#onb [data-a="acctverify"]');
  await expect(page.locator('#onb')).toBeHidden({ timeout: 20_000 }); // straight back to the app, no questionnaire
  expect(await page.evaluate(() => acct().username)).toBe(user);
  expect(await page.evaluate(() => S.logs['2026-12-02']['s0-0'].sets[0].w)).toBe('30');
  expect(await page.evaluate(() => syncOn())).toBe(true);
  expect(errors).toEqual([]);
});
