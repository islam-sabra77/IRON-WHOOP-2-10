import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

test('a missed session moves to today and can be undone', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS();
    S.start = addD(t, -10); S.end = addD(S.start, 83); S.prof = Object.assign(S.prof || {}, { created: S.start });
    S.done = {}; S.logs = {}; PHC = {};
    const lift = []; for (let d = S.start; d < t; d = addD(d, 1)) if (msMovable(tplOf(d))) lift.push(d);
    const m = lift[lift.length - 1];
    lift.slice(0, -1).forEach((d) => { S.logs[d] = { s1: { ex: 'incDB', sets: [{ d: 1, w: '30', r: '10' }] } }; S.done[d] = { t: 1 }; });
    save(); HISTCACHE = null; UI.tab = 'home'; rerender();
    return { t, m, k: tplOf(m), before: tplOf(t), st: msState() };
  });
  test.skip(!r.st || r.st.long, 'plan layout leaves no short gap today');
  expect(r.st.miss).toContain(r.m);
  await expect(page.locator('.mscard')).toBeVisible();
  await page.click('[data-a="msgo"]');
  await expect(page.locator('.mscard')).toHaveCount(0);
  expect(await page.evaluate(() => tplOf(todayS()))).toBe(r.k);
  await page.evaluate(() => { undoSched(); rerender(); });
  expect(await page.evaluate(() => tplOf(todayS()))).toBe(r.before);
  await expect(page.locator('.mscard')).toBeVisible();
  noErrors(page);
});

test('after weeks away the plan pauses, picks up where you left off and eases the weights back in', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS();
    S.start = addD(t, -30); S.end = addD(S.start, 83); S.prof = Object.assign(S.prof || {}, { created: S.start });
    S.done = {}; S.logs = {}; PHC = {};
    const lift = []; for (let d = S.start; d < t; d = addD(d, 1)) if (msMovable(tplOf(d))) lift.push(d);
    const d0 = lift[0];
    S.logs[d0] = { s1: { ex: 'incDB', sets: [{ d: 1, w: '30', r: '10' }] } }; S.done[d0] = { t: 1 };
    const next = lift[1], k = tplOf(next), end = S.end, wk = weekNo(t);
    save(); HISTCACHE = null; UI.tab = 'home'; rerender();
    return { t, k, end, wk, st: msState() };
  });
  expect(r.st.long).toBe(true);
  expect(r.st.pause.w).toBeGreaterThanOrEqual(3);
  await expect(page.locator('.mscard')).toContainText('Welcome back');
  await page.click('[data-a="msgo"]');
  const a = await page.evaluate(() => {
    const t = todayS(); let d = t; while (!blocksFor(d).length && d < addD(t, 7)) d = addD(d, 1);
    return { tk: tplOf(d), wk: weekNo(t), end: S.end, cb: comebackOf(d), pauses: S.pauses.length };
  });
  expect(a.tk).toBe(r.k);
  expect(a.wk).toBeLessThan(r.wk);
  expect(a.end > r.end).toBe(true);
  expect(a.cb && a.cb.pct).toBeLessThan(1);
  expect(a.pauses).toBe(1);
  for (const tab of ['plan', 'progress', 'train', 'home']) await page.evaluate((tab) => { UI.tab = tab; UI.date = todayS(); rerender(); }, tab);
  await page.evaluate(() => { undoSched(); rerender(); });
  expect(await page.evaluate(() => [(S.pauses || []).length, S.end])).toEqual([0, r.end]);
  noErrors(page);
});

test('the automatic setting moves a missed session without asking', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS();
    S.start = addD(t, -10); S.end = addD(S.start, 83); S.prof = Object.assign(S.prof || {}, { created: S.start });
    S.done = {}; S.logs = {}; PHC = {};
    const lift = []; for (let d = S.start; d < t; d = addD(d, 1)) if (msMovable(tplOf(d))) lift.push(d);
    const m = lift[lift.length - 1];
    lift.slice(0, -1).forEach((d) => { S.logs[d] = { s1: { ex: 'incDB', sets: [{ d: 1, w: '30', r: '10' }] } }; S.done[d] = { t: 1 }; });
    prefs().mauto = true; S.msAutoDay = '';
    save(); HISTCACHE = null;
    const st = msState(), k = tplOf(m); UI.tab = 'home'; rerender();
    return { k, st, now: tplOf(t) };
  });
  test.skip(!r.st || r.st.long, 'plan layout leaves no short gap today');
  expect(r.now).toBe(r.k);
  noErrors(page);
});
