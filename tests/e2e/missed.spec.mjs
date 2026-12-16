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

test('you can choose which missed session to restart from', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS();
    S.start = addD(t, -14); S.end = addD(S.start, 83); S.prof = Object.assign(S.prof || {}, { created: S.start });
    S.done = {}; S.logs = {}; PHC = {};
    const lift = []; for (let d = S.start; d < t; d = addD(d, 1)) if (msMovable(tplOf(d))) lift.push(d);
    // trained up to the third-last lifting day, then missed the last two
    const missed = lift.slice(-2);
    lift.slice(0, -2).forEach((d) => { S.logs[d] = { s1: { ex: 'incDB', sets: [{ d: 1, w: '30', r: '10' }] } }; S.done[d] = { t: 1 }; });
    save(); HISTCACHE = null; UI.tab = 'home'; rerender();
    return { missed, k: tplOf(missed[1]), st: msState() };
  });
  test.skip(!r.st || r.st.long || r.st.carry.length < 2, 'plan layout leaves no short gap with two missed sessions');
  await expect(page.locator('[data-a="msfrom"]')).toHaveCount(r.st.carry.length);
  await page.click(`[data-a="msfrom"][data-d="${r.missed[1]}"]`);
  await expect(page.locator('.mscard')).toContainText('before it');
  await page.click('[data-a="msgo"]');
  await expect(page.locator('.mscard')).toHaveCount(0);
  const a = await page.evaluate((m) => ({ today: tplOf(todayS()), skipped: !!(S.mskip || {})[m] }), r.missed[0]);
  expect(a).toEqual({ today: r.k, skipped: true });
  await page.evaluate(() => { undoSched(); rerender(); });
  await expect(page.locator('.mscard')).toBeVisible();
  noErrors(page);
});

test('any day can be swapped with another from the Train page', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS(); let a = null, b = null;
    for (let i = 0; i < 21 && !b; i++) { const x = addD(t, i); if (!inPlan(x)) continue; const k = tplOf(x); if (k === 'rest') continue; if (!a) a = x; else if (k !== tplOf(a)) b = x; }
    return { a, b, ka: a && tplOf(a), kb: b && tplOf(b) };
  });
  test.skip(!r.b, 'no two different sessions in the next three weeks');
  await page.evaluate((d) => { UI.date = d; UI.tab = 'train'; rerender(); }, r.a);
  await page.click('[data-a="move"]');
  await expect(page.locator('#panel')).toContainText('Swap');
  await page.click(`[data-a="dosched"][data-d="${r.b}"]`);
  expect(await page.evaluate(({ a, b }) => [tplOf(a), tplOf(b)], r)).toEqual([r.kb, r.ka]);
  await page.evaluate(() => { undoSched(); rerender(); });
  expect(await page.evaluate(({ a, b }) => [tplOf(a), tplOf(b)], r)).toEqual([r.ka, r.kb]);
  noErrors(page);
});
