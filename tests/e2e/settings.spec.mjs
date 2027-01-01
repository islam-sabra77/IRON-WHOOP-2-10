// Settings: a short list of even groups, each row on its own page; Home shows what you pick there; and recovery scores in WHOOP's colors.
import { test, expect } from '@playwright/test';
import { openApp, noErrors, liftingDay, openDay } from './helpers.mjs';

const PAGES = { home: '.tbpick', bar: '.tbprev', display: '[data-a="setheme"]', workouts: '[data-f="rpe"]', plan: '#set-plan', injuries: '#injcard', recovery: '#set-whoop', alerts: '#remcard' };

test('Settings is one list of rows; each opens its page and Back returns to the same place', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { UI.tab = 'more'; rerender(); });
  await page.click('[data-a="settings"]');
  const panel = page.locator('#panel');
  await expect(panel.locator('.setg')).toHaveCount(5);
  // every row has the same size
  const box = await panel.locator('.mitem').evaluateAll((els) => els.map((el) => { const b = el.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), Math.round(b.left)]; }));
  for (const i of [0, 1, 2]) expect(Math.max(...box.map((b) => b[i])) - Math.min(...box.map((b) => b[i]))).toBeLessThanOrEqual(1);
  for (const [k, sel] of Object.entries(PAGES)) {
    await panel.locator(`[data-a="setpage"][data-v="${k}"]`).click();
    await expect(panel.locator(sel).first()).toBeVisible();
    // the title sits in the middle of the sheet
    const off = await panel.evaluate((p) => { const h = p.querySelector('.sethead h4').getBoundingClientRect(), b = p.getBoundingClientRect(); return Math.abs((h.left + h.right) / 2 - (b.left + p.clientWidth / 2)); });
    expect(off).toBeLessThan(2);
    await panel.locator('.sethead [data-a="setpage"]').click();
    await expect(panel.locator('.setg')).toHaveCount(5);
  }
  noErrors(page);
});

test('changing a setting keeps you on its page', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => settingsSheet('display'));
  await page.click('[data-a="setheme"][data-v="dark"]');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.click('[data-a="prefset"][data-f="unit"][data-v="lb"]');
  await page.click('[data-a="prefset"][data-f="lang"][data-v="ar"]');
  await expect(page.locator('.sethead h4')).toHaveText('العرض واللغة');
  expect(await page.evaluate(() => [prefs().unit, prefs().lang])).toEqual(['lb', 'ar']);
  await page.click('.sethead [data-a="setpage"]');
  await expect(page.locator('#panel')).toContainText('التمارين');
  expect(await page.locator('#panel .setbody').innerText()).not.toMatch(/Workouts|Reminders|Privacy|Feedback/);
  noErrors(page);
});

test('Home starts simple, and Settings decides what else it shows', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => {
    const t = todayS(); S.guide = { off: 1 }; S.bkNag = t; S.whoop.connected = true; S.wdata[t] = { rec: 80, hrv: 60, rhr: 50 };
    for (let i = 1; i <= 4; i++) S.logs[addD(t, -i * 3)] = { s0: { ex: 'bbBench', sets: [{ w: String(70 + i), r: '5', d: 1 }] } };
    save(); UI.tab = 'home'; rerender();
  });
  const on = async (sel, n) => expect(page.locator('#view ' + sel), sel).toHaveCount(n);
  for (const s of ['.hg-ready', '.hg-days', '.hg-sess', '.hg-checks']) await on(s, 1);
  for (const s of ['.hg-moves', '.wkcard', '.hg-lift', '.hg-strip', '.hg-item']) await on(s, 0);
  await page.click('#view [data-a="setpage"][data-v="home"]');
  await expect(page.locator('.sethead h4')).toHaveText('Home page');
  for (const k of ['lifts', 'goal', 'glance', 'recovery', 'week', 'checks']) await page.click(`[data-a="homepart"][data-v="${k}"]`);
  await expect(page.locator('.sethead h4')).toHaveText('Home page');
  await page.click('#panel .btnrow [data-a="close"]');
  for (const s of ['.wkcard', '.hg-lift', '.hg-strip', '.hg-sess']) await on(s, 1);
  for (const s of ['.hg-ready', '.hg-days', '.hg-checks']) await on(s, 0);
  // remembered after a restart
  await page.reload();
  await page.evaluate(() => { UI.tab = 'home'; rerender(); });
  await on('.hg-lift', 1); await on('.hg-days', 0);
  await page.evaluate(() => settingsSheet('home'));
  await page.click('[data-a="homereset"]');
  expect(await page.evaluate(() => 'home' in S.prefs)).toBe(false);
  await on('.hg-days', 1); await on('.hg-lift', 0);
  noErrors(page);
});

test('a recovery score has the color WHOOP gives it, whatever the session is', async ({ page }) => {
  await openApp(page);
  // WHOOP: green 67 to 100, yellow 34 to 66, red 0 to 33, in its own shades
  expect(await page.evaluate(() => [100, 67, 66.6, 66, 50, 34, 33.4, 33, 1].map(recCol))).toEqual(['#16EC06', '#16EC06', '#16EC06', '#FFDE00', '#FFDE00', '#FFDE00', '#FF0026', '#FF0026', '#FF0026']);
  const d = await liftingDay(page);
  const seen = await page.evaluate((d) => {
    const t = todayS(); S.whoop.connected = true; S.whoop.auto = true;
    for (const x of [t, d]) { for (let i = 1; i <= 12; i++) S.wdata[addD(x, -i)] = { rec: 80, hrv: 60, rhr: 50 }; }
    for (const x of [t, d]) S.wdata[x] = { rec: 45, hrv: 45, rhr: 60 }; // yellow in WHOOP, with HRV well below normal
    save(); UI.tab = 'home'; rerender();
    return { arc: document.querySelectorAll('.hg-gauge circle')[1].getAttribute('stroke'), txt: document.querySelector('.hg-ready').textContent, lvl: whoopDay(t).lvl };
  }, d);
  expect(seen.arc).toBe('#FFDE00'); expect(seen.txt).toContain('Yellow recovery');
  expect(seen.lvl).toBe('y'); expect(seen.txt).toContain('Lighter session today'); // a yellow day stays a lighter lifting day
  await openDay(page, d);
  expect(await page.locator('.rdy .whoop').evaluate((el) => getComputedStyle(el).getPropertyValue('--c').trim())).toBe('#FFDE00');
  await page.evaluate(() => { UI.tab = 'whoop'; rerender(); });
  const body = await page.locator('.whrec').innerHTML();
  expect(body).toContain('#FFDE00'); expect(body).not.toContain('#FF0026');
  noErrors(page);
});

test('a yellow day with low HRV or a high resting heart rate is a lighter lifting day, red stays recovery only', async ({ page }) => {
  await openApp(page);
  const d = await liftingDay(page);
  const go = (rec, hrv, rhr, yl) => page.evaluate(([d, rec, hrv, rhr, yl]) => {
    S.whoop.connected = true; S.whoop.auto = true; delete S.ready[d]; S.yl = yl || S.start;
    for (let i = 1; i <= 12; i++) S.wdata[addD(d, -i)] = { rec: 80, hrv: 60, rhr: 50 };
    S.wdata[d] = { rec, hrv, rhr }; save();
    return { lvl: readyOf(d), lift: blocksFor(d).length > 0, why: dayWhy(d)[0] };
  }, [d, rec, hrv, rhr, yl]);
  for (const [hrv, rhr] of [[45, 50], [60, 58], [45, 58], [60, 50]]) {
    const y = await go(50, hrv, rhr);
    expect(y).toMatchObject({ lvl: 'y', lift: true, why: { t: 'Lighter session today' } });
  }
  expect((await go(50, 45, 50)).why.why).toContain('HRV 25% below your 30-day average');
  expect(await go(80, 45, 50)).toMatchObject({ lvl: 'y', lift: true });
  expect(await go(80, 60, 50)).toMatchObject({ lvl: 'g', lift: true });
  expect(await go(25, 60, 50)).toMatchObject({ lvl: 'r', lift: false, why: { t: 'Recovery only today' } });
  expect(await go(50, 45, 50, await page.evaluate((d) => addD(d, 1), d))).toMatchObject({ lvl: 'r', lift: false }); // days before the change stay as they were
  await go(50, 45, 58); await openDay(page, d);
  await expect(page.locator('.whycard')).toContainText('Lighter');
  // the words that explain it, in both languages
  await page.evaluate(() => settingsSheet('recovery'));
  expect(await page.locator('#panel').innerHTML()).toContain('yellow a lighter one, red recovery only');
  await page.evaluate(() => { prefs().lang = 'ar'; applyDisplay(); settingsSheet('recovery'); });
  expect(await page.locator('#panel').innerHTML()).toContain('والأصفر جلسة أخف، والأحمر تعافٍ فقط');
  expect(await page.evaluate((d) => readyWhy(d), d)).toContain('التعافي 50%');
  noErrors(page);
});

test('a red score with a full session says who chose it, and a check done before the score arrived is counted again', async ({ page }) => {
  await openApp(page);
  const go = (o) => page.evaluate((o) => {
    const t = todayS(); S.guide = { off: 1 }; S.bkNag = t; for (let k = 0; k < 14 && !blocksFor(t).length && !S.ready[t]; k++) S.start = addD(S.start, 1);
    S.whoop.connected = true; S.whoop.auto = true; S.ready = {}; S.rcheck = {}; S.done = {}; S.wdata = o.rec == null ? {} : { [t]: { rec: o.rec, hrv: 33, rhr: 67 } };
    if (o.pick) S.ready[t] = o.pick; if (o.check) { S.rcheck[t] = o.check; S.ready[t] = o.check.lvl; }
    prefs().lang = o.ar ? 'ar' : 'en'; if (o.done) S.done[t] = 1; if (o.sync) { S.wdata[t] = { rec: o.sync, hrv: 33, rhr: 67 }; recheckReady(); }
    save(); applyDisplay(); UI.wday = null; UI.tab = 'home'; rerender(); const home = document.querySelector('.hg-ready').innerText; UI.tab = 'whoop'; rerender();
    return { home, body: document.querySelector('.whrec p').innerText, lvl: readyOf(t) };
  }, o);
  const plain = await go({ rec: 23 });
  expect(plain.home).toMatch(/Red recovery\s*Recovery only today/); expect(plain.body).not.toContain('You chose');
  const mine = await go({ rec: 23, pick: 'g', done: 1 });
  expect(mine.home).toMatch(/Red recovery\s*You chose a full session/); expect(mine.home).not.toContain('Full session today');
  expect(mine.body).toContain('You chose a full session.'); expect(mine.body).not.toContain('switches to recovery only');
  const ar = await go({ rec: 23, pick: 'g', ar: 1 });
  expect(ar.home).toContain('اخترت جلسة كاملة'); expect(ar.body).toContain('اخترت جلسة كاملة'); expect(ar.body).not.toContain('runs in full');
  expect((await go({ rec: 80, pick: 'g' })).home).toContain('Full session today'); // the same as the score asks for: nothing to explain
  // the check counted 65 while WHOOP was still missing; 23% then arrives
  const good = { sore: 1, energy: 5, score: 80, lvl: 'g' };
  const late = await go({ check: { ...good }, sync: 23 });
  expect(late.lvl).toBe('y'); expect(late.home).toContain('Your check set a lighter session');
  expect((await go({ check: { ...good }, sync: 23, done: 1 })).lvl).toBe('g'); // a session already done stays as it was
  expect((await go({ pick: 'g', sync: 23 })).lvl).toBe('g'); // your own choice stays
  noErrors(page);
});
