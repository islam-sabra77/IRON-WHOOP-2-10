import { test, expect } from '@playwright/test';
import { openApp, noErrors, openDay } from './helpers.mjs';

// a personal plan: 4 days, gym, muscle goal, age 38, with the given extra answers
async function withPlan(page, extra) {
  await openApp(page);
  await page.evaluate((extra) => {
    const a = Object.assign(obDefaults(), { goal: 'muscle', exp: 2, days: [0, 1, 3, 4], len: 60, equip: 'gym', age: 38, sports: [], inj: [], start: sunOf(todayS()), weeks: 12 }, extra);
    const P = buildPlan(a);
    S.prof = { ans: a, plan: { tpls: P.tpls, mob: P.mob, wu: P.wu, rot: P.rot, target: P.target, cardioRange: P.cardioRange }, sc: P.sc, created: todayS() };
    S.map = P.map; S.start = a.start; S.end = addD(a.start, 83); delete S.injuries; save();
  }, extra || {});
  await page.reload();
  await page.waitForFunction(() => typeof coachAdj === 'function');
}
const items = (page, d) => page.evaluate((d) => blocksFor(d).flatMap((b) => b.items.map((it) => ({ ex: it.ex, role: it.role, slot: it.slot, sets: it.rx.sets, rir: it.rx.rir, adj: it.rx.adj || [], prev: !!b.prev }))), d);
const liftDays = (page) => page.evaluate(() => [...Array(7)].map((_, i) => addD(sunOf(todayS()), i)).filter((d) => blocksFor(d).length));

test('weekly sets per muscle: the Plan card lists each muscle and low muscles get an extra set', async ({ page }) => {
  await withPlan(page);
  await page.evaluate(() => { UI.tab = 'plan'; rerender(); });
  const card = page.locator('#mvcard');
  await expect(card).toContainText('Weekly sets per muscle');
  await expect(card.locator('.mvrow2')).toHaveCount(11);
  const r = await page.evaluate(() => { const ws = sunOf(todayS()), v = mvBase(ws); for (let i = 0; i < 7; i++) { const d = addD(ws, i); for (const b of blocksFor(d)) for (const it of b.items) if (it.rx.adj.includes('mv+')) return { d, slot: it.slot, low: musclesOf(it.ex).p.some((m) => m in v && v[m] < 10) }; } return null; });
  expect(r).not.toBeNull();
  expect(r.low).toBe(true);
  await openDay(page, r.d);
  await expect(page.locator(`.whyline[data-k="${r.slot}"]`)).toContainText('Weekly sets per muscle');
  noErrors(page);
});

test('the sample plan keeps its standard sets', async ({ page }) => {
  await openApp(page);
  const any = await page.evaluate(() => { for (let i = 0; i < 14; i++) for (const b of blocksFor(addD(S.start, i))) for (const it of b.items) if (it.rx.adj.some((c) => /^mv/.test(c))) return true; return false; });
  expect(any).toBe(false);
  noErrors(page);
});

test('padel players get an injury-prevention block twice a week, and it can be turned off', async ({ page }) => {
  await withPlan(page, { sports: ['pad'] });
  const days = await liftDays(page);
  const withPrev = [];
  for (const d of days) if ((await items(page, d)).some((x) => x.prev)) withPrev.push(d);
  expect(withPrev.length).toBe(2);
  const pv = (await items(page, withPrev[0])).filter((x) => x.prev);
  expect(pv.map((x) => x.ex)).toContain('copen');
  await openDay(page, withPrev[0]);
  await expect(page.locator('.sslab').filter({ hasText: 'Injury prevention' })).toHaveCount(1);
  await page.evaluate(() => settingsSheet('workouts'));
  await page.click('#panel [data-a="prefset"][data-f="prev"][data-v="off"]');
  expect((await items(page, withPrev[0])).some((x) => x.prev)).toBe(false);
  noErrors(page);
});

test('no prevention block for someone who neither runs nor plays a sport', async ({ page }) => {
  await withPlan(page);
  for (const d of await liftDays(page)) expect((await items(page, d)).some((x) => x.prev)).toBe(false);
  noErrors(page);
});

test('leg lifts are lighter the day before a match, and in-season mode trims volume', async ({ page }) => {
  await withPlan(page);
  const lower = await page.evaluate(() => { for (let i = 0; i < 14; i++) { const d = addD(sunOf(todayS()), i), k = tplOf(d); if (k && T[k].k === 'lower' && d >= todayS()) return d; } return null; });
  expect(lower).not.toBeNull();
  const before = await items(page, lower);
  await page.evaluate((d) => { S.acts = S.acts || {}; S.acts[addD(d, 1)] = [{ id: 'm1', a: 'football', mins: 90, eff: 'mod', note: '' }]; save(); }, lower);
  const after = await items(page, lower);
  const main = after.find((x) => x.role === 'main');
  expect(main.adj).toContain('mt');
  expect(main.sets).toBeLessThan(before.find((x) => x.role === 'main').sets + 1);
  await openDay(page, lower);
  const card = page.locator('.whycard');
  await expect(card).toContainText('Football (soccer) tomorrow: lighter legs');

  const up = await page.evaluate(() => { for (let i = 0; i < 14; i++) { const d = addD(sunOf(todayS()), i), k = tplOf(d); if (k && T[k].k === 'upper') return d; } return null; });
  const u0 = await items(page, up);
  await page.evaluate(() => settingsSheet('workouts'));
  await page.click('#panel [data-a="preftog"][data-f="inSeason"]');
  const u1 = await items(page, up);
  const acc0 = u0.find((x) => x.role === 'acc' || x.role === 'arm'), acc1 = u1.find((x) => x.slot === acc0.slot);
  expect(acc1.adj).toContain('ins');
  expect(acc1.sets).toBeLessThan(acc0.sets);
  noErrors(page);
});

test('marking an injury healed starts a ramp, and after surgery it asks for the physio', async ({ page }) => {
  await withPlan(page);
  await page.evaluate(() => { UI.tab = 'plan'; rerender(); });
  await page.click('#injcard .addmore summary');
  await page.click('#injcard [data-a="injadd"][data-v="kn"]');
  await page.click('#injcard [data-a="injsurg"]');
  await expect(page.locator('#injcard [data-a="injheal"]')).toContainText('My physio cleared me');
  await page.click('#injcard [data-a="injheal"]');
  await page.waitForFunction(() => typeof injRamps === 'function' && document.querySelector('#injcard'));
  await page.evaluate(() => { UI.tab = 'plan'; rerender(); });
  await expect(page.locator('#injcard')).toContainText('Easing back in: day 1 of 28');
  const hit = await page.evaluate(() => { for (let i = 0; i < 14; i++) { const d = addD(todayS(), i); for (const b of blocksFor(d)) for (const it of b.items) if (it.rx.adj.includes('ir')) return { d, rir: +it.rx.rir }; } return null; });
  expect(hit).not.toBeNull();
  expect(hit.rir).toBeGreaterThanOrEqual(3);
  await openDay(page, hit.d);
  await page.locator('.whycard [data-a="whytog"]').click();
  await expect(page.locator('.whycard')).toContainText('Easing back after an injury');
  noErrors(page);
});

test('Zone 2 shows your own heart rate, and the weekly report checks easy versus hard', async ({ page }) => {
  await withPlan(page);
  const d = await page.evaluate(() => { for (let i = 0; i < 14; i++) { const d = addD(sunOf(todayS()), i), c = cardioFor(d); if (c && c.z === 'z2' && blocksFor(d).length) return d; } return null; });
  expect(d).not.toBeNull();
  await openDay(page, d);
  await expect(page.locator('.cardio').first()).toContainText('Zone 2 for you: 109–127 bpm');
  const ws = await page.evaluate(() => { const ws = addD(sunOf(todayS()), -7); S.wwk = { a: { id: 'a', d: addD(ws, 1), start: addD(ws, 1) + 'T07:00:00Z', end: addD(ws, 1) + 'T08:00:00Z', sport: 'running', strain: 10, zones: [0, 20 * 6e4, 25 * 6e4, 10 * 6e4, 3 * 6e4, 6e4] } }; save(); return ws; });
  await page.evaluate((ws) => reportSheet(ws), ws);
  await expect(page.locator('#panel')).toContainText('Easy versus hard cardio');
  await expect(page.locator('#panel')).toContainText('Easy 76%');
  noErrors(page);
});
