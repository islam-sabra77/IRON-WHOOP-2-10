import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';
// Home's recovery card: recovery in the middle, sleep and HRV beside it. Every kind of day stays centered and true.

// WHOOP with 30 steady days behind it, then the day to look at
const day = (page, x, o = {}) => page.evaluate(([x, o]) => {
  const t = todayS(); S.wdata = {}; S.ready = {}; S.rcheck = {}; S.hlv = {}; S.oura = {}; S.whoop.connected = true; S.whoop.auto = true;
  if (o.history !== false) for (let i = 1; i <= 30; i++) S.wdata[addD(t, -i - (o.ago || 0))] = { rec: 60, hrv: 56, rhr: 59, sleep: { dur: 7, perf: 80 } };
  if (x) S.wdata[addD(t, -(o.ago || 0))] = x; if (o.ready) S.ready[t] = o.ready;
  if (o.open) S.prefs.homeRec = 1; else delete S.prefs.homeRec; UI.tab = 'home'; rerender();
}, [x, o]);
const GOOD = { rec: 67, hrv: 55, rhr: 63, sleep: { dur: 6.28, perf: 65 } };
const card = (page) => page.locator('.hg-ready');
const rings = (page) => card(page).locator('svg[role="img"]').evaluateAll((a) => a.map((e) => e.getAttribute('aria-label')));
// how far something sits from the middle of the page, in pixels
const off = (page, sel) => page.locator(sel).evaluate((e) => { const b = e.getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - document.documentElement.clientWidth / 2); });
// the two small rings are as far from the middle as each other, on one line with the big one
const balanced = (page) => page.evaluate(() => { const m = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, g = m('.hg-gauge'), s = m('.hg-side.s svg'), e = m('.hg-side.e svg');
  return Math.max(Math.abs((g[0] - s[0]) - (e[0] - g[0])) * 1, Math.abs(g[1] - s[1]), Math.abs(g[1] - e[1])); });

// folded: the score's ring in the middle, the words on both sides as far from it
const slim = (page) => page.evaluate(() => { const m = (e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; }, c = document.querySelector('.hg-ready.slim'), g = m(c.querySelector('.hg-gauge')), s = m(c.querySelector('b')), e = m(c.querySelector('.hg-rs')); return Math.max(Math.abs(g - document.documentElement.clientWidth / 2), Math.abs(Math.abs(g - s) - Math.abs(e - g))); });

test('folded it is slim, a tap opens the three rings and the numbers, and it stays as you left it', async ({ page }) => {
  await openApp(page); await day(page, GOOD); await page.evaluate(() => document.fonts.ready);
  await expect(card(page)).toHaveAttribute('aria-expanded', 'false'); await expect(page.locator('.hg-more')).toHaveCount(0);
  expect(await rings(page)).toEqual(['Recovery 67 percent']); await expect(card(page)).toContainText('Green recovery'); await expect(card(page)).toContainText('Full session today');
  const low = (await card(page).boundingBox()).height; expect(low).toBeLessThan(100); expect(low).toBeGreaterThanOrEqual(44); expect(await slim(page)).toBeLessThan(1.5);
  // from the keyboard: open, and the focus stays on the card
  await card(page).focus(); await page.keyboard.press('Enter');
  await expect(card(page)).toHaveAttribute('aria-expanded', 'true'); await expect(card(page)).toBeFocused();
  expect(await rings(page)).toEqual(['Recovery 67 percent', 'Sleep need, 65%', 'HRV vs avg, 98%']); await expect(card(page)).toContainText('Full session today');
  expect(await balanced(page)).toBeLessThan(1.5); for (const s of ['.hg-gauge', '.hg-rtx', '.hg-hi', '.brandlogo']) expect(await off(page, s), s).toBeLessThan(1.5);
  expect((await page.locator('.hg-why > div').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim().replace(/ vs avg$/, ''))).toEqual(['6h 17m Sleep', '55 ms HRV', '63 bpm Resting HR +4']);
  await expect(page.locator('.hg-more')).not.toContainText('Recovery 67%'); await expect(page.locator('.hg-note')).toHaveCount(0); // the ring says it already
  // the next visit finds it open, and the one after that folded again
  const again = async () => { await page.reload(); await page.evaluate(() => { UI.tab = 'home'; rerender(); }); };
  await again(); await expect(card(page)).toHaveAttribute('aria-expanded', 'true'); await card(page).click(); await expect(page.locator('.hg-more')).toHaveCount(0);
  await again(); await expect(card(page)).toHaveAttribute('aria-expanded', 'false');
  noErrors(page);
});

test('the ring ends at its share, and above the average it stays full', async ({ page }) => {
  await openApp(page);
  const seen = (sel) => page.locator(sel).evaluate((e) => { const c = e.querySelectorAll('circle')[1]; if (!c) return 0; const C = 2 * Math.PI * +c.getAttribute('r'), w = +c.getAttribute('stroke-width'), d = parseFloat(c.getAttribute('stroke-dasharray')); return Math.min(1, (d + w) / C); });
  await day(page, GOOD, { open: true }); expect(await seen('.hg-gauge')).toBeCloseTo(0.67, 2); expect(await seen('.hg-side.s svg')).toBeCloseTo(0.65, 2); expect(await seen('.hg-side.e svg')).toBeCloseTo(0.98, 2);
  await day(page, { ...GOOD, rec: 88, hrv: 64 }, { open: true }); expect((await rings(page))[2]).toBe('HRV vs avg, 114%'); expect(await seen('.hg-side.e svg')).toBe(1);
  noErrors(page);
});

test('yellow and red days, and a session you chose', async ({ page }) => {
  await openApp(page);
  await day(page, { rec: 45, hrv: 44, rhr: 66, sleep: { dur: 5.5, perf: 58 } }, { open: true });
  await expect(card(page)).toContainText('Yellow recovery'); await expect(card(page)).toContainText('Lighter session today');
  await expect(page.locator('.hg-note')).toContainText('HRV 21% below your 30-day average'); await expect(page.locator('.hg-note')).toContainText('Resting HR 7 bpm above your average');
  await day(page, { rec: 72, hrv: 48, rhr: 60, sleep: { dur: 7, perf: 80 } }); await expect(card(page)).toContainText('Green recovery'); await expect(card(page)).toContainText('Lighter session today');
  await day(page, { rec: 21, hrv: 50, rhr: 60, sleep: { dur: 4.2, perf: 44 } }); await expect(card(page)).toContainText('Recovery only today');
  await day(page, { rec: 21, hrv: 50, rhr: 60, sleep: { dur: 4.2, perf: 44 } }, { ready: 'g' }); await expect(card(page)).toContainText('Red recovery'); await expect(card(page)).toContainText('You chose a full session');
  noErrors(page);
});

test('missing numbers are shown as missing', async ({ page }) => {
  await openApp(page);
  await day(page, GOOD, { history: false, open: true }); expect((await rings(page))[2]).toBe('HRV avg pending'); await expect(page.locator('.hg-side.e')).toContainText('–'); await expect(page.locator('.hg-why')).toContainText('55 ms'); await expect(page.locator('.hg-why bdi')).toHaveCount(0);
  await day(page, { rec: 60, hrv: 55, rhr: 60, sleep: null }, { open: true }); expect((await rings(page))[1]).toBe('Sleep need, no data'); expect(await balanced(page)).toBeLessThan(1.5);
  await day(page, { rec: 60 }, { open: true }); expect(await rings(page)).toEqual(['Recovery 60 percent']); await expect(page.locator('.hg-why')).toHaveCount(0); expect(await off(page, '.hg-gauge')).toBeLessThan(1.5);
  // no score at all: the check-in is one tap away
  await day(page, null, { history: false }); await expect(card(page)).toContainText('No recovery yet'); await card(page).click(); await expect(page.locator('.sheet h4')).toHaveText('Readiness check');
  expect(await page.evaluate(() => S.prefs.homeRec || 0)).toBe(0); await page.evaluate(() => closeSheet()); expect(await slim(page)).toBeLessThan(1.5);
  noErrors(page);
});

test('a score from an earlier day says so, and never what today’s session is', async ({ page }) => {
  await openApp(page); await day(page, { ...GOOD, rec: 20 }, { ago: 2 });
  const from = await page.evaluate(() => 'From ' + short(addD(todayS(), -2)));
  await expect(card(page)).toContainText('Red recovery'); await expect(card(page)).toContainText(from); await expect(card(page)).not.toContainText('today');
  await day(page, { ...GOOD, rec: 20 }, { ago: 2, ready: 'y' }); await expect(card(page)).toContainText('You chose a lighter session'); await expect(card(page)).toContainText(from);
  noErrors(page);
});

test('Oura and the morning check-in have their own labels', async ({ page }) => {
  await openApp(page); await day(page, null, { open: true });
  await page.evaluate(() => { const t = todayS(); S.whoop.connected = false; S.oura = { connected: true }; S.wdata[t] = { rec: 81, hrv: 56, rhr: 52, sleep: { dur: 7.6, perf: 84 }, src: 'oura' }; rerender(); });
  expect((await rings(page))[1]).toBe('Sleep score, 84%');
  await day(page, null, { history: false, open: true });
  await page.evaluate(() => { const t = todayS(); S.whoop.connected = false; UI.mc = { d: t, sleep: 6.5, sq: 3, sore: 3, energy: 4, stress: 2, rhr: '' }; checkinSave(); rerender(); });
  expect((await rings(page)).slice(1)).toEqual(['Rested 3 out of 5', 'Energy 4 out of 5']); await expect(card(page)).not.toContainText('Sleep need');
  await expect(page.locator('.hg-why')).toHaveText(/6h 30m\s*Sleep\s*Some\s*Soreness\s*Low\s*Stress/);
  await page.evaluate(() => { S.wdata[todayS()].rhr = 58; rerender(); }); await expect(page.locator('.hg-why')).toHaveText(/58 bpm\s*Resting HR/);
  // a quick check later the same day leaves no "rested" answer behind: it still isn't called a sleep need
  await page.evaluate(() => { S.rcheck[todayS()] = { sore: 2, energy: 3, lvl: 'y' }; rerender(); }); expect((await rings(page)).slice(1)).toEqual(['Rested 3 out of 5', 'Energy 3 out of 5']);
  noErrors(page);
});

test('no connection, and recovery switched off', async ({ page }) => {
  await openApp(page); await page.evaluate(() => { UI.tab = 'home'; rerender(); });
  await expect(card(page)).toContainText('How do you feel today?'); await expect(card(page)).toContainText('20-second check-in'); await expect(page.locator('.hg-gauge')).toHaveCount(0);
  await expect(page.locator('.hg-link')).toContainText('Connect WHOOP or Oura'); for (const s of ['.hg-rtx', '.hg-link']) expect(await off(page, s), s).toBeLessThan(1.5);
  await page.evaluate(() => { prefs().home = { recovery: 0 }; rerender(); }); await expect(card(page)).toHaveCount(0); await expect(page.locator('.hg-link')).toHaveCount(0); expect(await off(page, '.hg-hi')).toBeLessThan(1.5);
  noErrors(page);
});

test('the logo is in the middle of every page', async ({ page }) => {
  await openApp(page);
  for (const lang of ['en', 'ar']) for (const t of ['home', 'train', 'plan', 'whoop', 'progress', 'more', 'food']) {
    await page.evaluate(([l, t]) => { S.prefs.lang = l; applyDisplay(); UI.tab = t; rerender(); }, [lang, t]); expect(await off(page, '.brandlogo'), lang + ' ' + t).toBeLessThan(1.5);
    const x = await page.evaluate(() => ['search', 'settings'].map((a) => document.querySelector(`.brand [data-a="${a}"]`).getBoundingClientRect().left)); expect(x[0] < x[1], lang + ' ' + t).toBe(lang === 'en');
  }
  noErrors(page);
});

test('Arabic, a small phone, the largest text and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await openApp(page);
  for (const [w, lang, ts] of [[320, 'en', 'n'], [375, 'ar', 'n'], [320, 'ar', 'xl'], [375, 'en', 'xl'], [820, 'en', 'n']]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.evaluate(([l, ts]) => { S.prefs.lang = l; S.prefs.ts = ts; applyDisplay(); }, [lang, ts]);
    for (const o of [{}, { history: false }]) { await day(page, GOOD, { open: true, ...o }); const at = [w, lang, ts, JSON.stringify(o)].join(' ');
      expect(await balanced(page), at).toBeLessThan(2); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), at).toBeLessThanOrEqual(0);
      // nothing is cut off, and the labels under the small rings stay clear of the big ring and the words below
      expect(await page.evaluate(() => { const r = (e) => { const b = document.createRange(); b.selectNodeContents(e); return b.getBoundingClientRect(); }, hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, box = document.querySelector('.hg-ready').getBoundingClientRect(), L = [...document.querySelectorAll('.hg-side small')].map(r), T = [...document.querySelectorAll('.hg-rtx b,.hg-rtx span')].map(r), g = document.querySelector('.hg-gauge').getBoundingClientRect();
        return L.some((a) => a.left < box.left || a.right > box.right || T.some((t) => hit(a, t)) || (a.top < g.bottom - g.height * 0.15 && hit(a, g))) || [...document.querySelectorAll('.hg-why b')].some((e) => r(e).width > e.parentElement.getBoundingClientRect().width); }), at).toBe(false); }
  }
  // folded, with the longest words: nothing runs into the ring or out of the card
  for (const [w, lang, ts] of [[320, 'en', 'n'], [375, 'ar', 'n'], [320, 'ar', 'xl'], [375, 'en', 'xl'], [820, 'en', 'n']]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.evaluate(([l, ts]) => { S.prefs.lang = l; S.prefs.ts = ts; applyDisplay(); }, [lang, ts]);
    for (const o of [{}, { ready: 'y', ago: 1 }, { ready: 'r' }]) { await day(page, GOOD, o); const at = ['folded', w, lang, ts, JSON.stringify(o)].join(' '); expect(await slim(page), at).toBeLessThan(2); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), at).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => { const r = (e) => { const b = document.createRange(); b.selectNodeContents(e); return b.getBoundingClientRect(); }, c = document.querySelector('.hg-ready').getBoundingClientRect(), g = document.querySelector('.hg-gauge').getBoundingClientRect(); return [...document.querySelectorAll('.slim > b, .hg-rs')].map(r).some((a) => a.left < c.left || a.right > c.right || a.top < c.top || a.bottom > c.bottom || (a.left < g.right && g.left < a.right)); }), at).toBe(false); }
    if (lang === 'ar') { await day(page, GOOD, { ago: 1 }); await expect(page.locator('.hg-rs')).not.toContainText(/[A-Za-z]/); }
  }
  await day(page, GOOD, { history: false, open: true }); await page.evaluate(() => { S.prefs.lang = 'ar'; S.prefs.ts = 'n'; applyDisplay(); rerender(); }); expect(await rings(page)).toEqual(['التعافي 67 بالمئة', 'من حاجة النوم، 65%', 'متوسط HRV قيد الحساب']);
  const left = await page.evaluate(() => ['.hg-side.s svg', '.hg-side.e svg'].map((s) => document.querySelector(s).getBoundingClientRect().left)); expect(left[0]).toBeGreaterThan(left[1]); // right to left
  await page.evaluate(() => { UI.hAnimDone = false; rerender(); }); expect(await page.locator('.hg-arc').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  noErrors(page);
});
