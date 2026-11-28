import { test, expect } from '@playwright/test';
import { openApp, noErrors, openDay } from './helpers.mjs';

async function dayOf(page, kinds) {
  return page.evaluate((ks) => { for (let i = 0; i < 28; i++) { const d = addD(todayS(), i), t = T[tplOf(d)]; if (t && ks.includes(t.k) && blocksFor(d).length) return d; } return null; }, kinds);
}

test('every skill move exists with a cue and a demo video', async ({ page }) => {
  await openApp(page);
  const bad = await page.evaluate(() => Object.keys(SKF).flatMap((f) => SKF[f].m.map(([id]) => id)).filter((id) => !E[id] || !E[id].n || !E[id].c || !/^[\w-]{11}$/.test(YT[id] || '')));
  expect(bad).toEqual([]);
  noErrors(page);
});

test('pick grip and pull-ups in the Plan tab and get a Skills section with loggable moves', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { UI.tab = 'plan'; rerender(); });
  await page.click('[data-a="sktog"][data-v="grip"]');
  await page.click('[data-a="sktog"][data-v="pullup"]');
  await expect(page.locator('[data-a="sktog"][data-v="grip"]')).toHaveClass(/on/);
  const d = await dayOf(page, ['upper', 'full']);
  const items = await page.evaluate((d) => skillFor(d).map((it) => ({ ex: it.ex, f: it.focus, sets: it.rx.sets })), d);
  expect(items.length).toBe(2);
  expect(items.every((it) => ['grip', 'pullup'].includes(it.f) && it.sets >= 1)).toBe(true);
  await openDay(page, d);
  await expect(page.locator('.sechead[data-v="sk"]')).toContainText('Skills');
  await expect(page.locator('.ex').filter({ hasText: await page.evaluate((id) => E[id].n, items[0].ex) }).first()).toBeVisible();
  // logging a set counts toward the session
  const r = await page.evaluate((d) => { const it = skillFor(d)[0], f = findItem(d, it.slot); return { found: !!f, u: units(d).sk }; }, d);
  expect(r.found).toBe(true);
  expect(r.u[1]).toBeGreaterThan(0);
  // swaps offer other moves from the same focus areas
  const alts = await page.evaluate((d) => { const it = skillFor(d)[0]; return altsFor(it.slot, it.base, it.ex).map((x) => SK_OF[x] || []); }, d);
  expect(alts.length).toBeGreaterThan(2);
  expect(alts.every((fs) => fs.some((f) => ['grip', 'pullup'].includes(f)))).toBe(true);
  noErrors(page);
});

test('inside-strength mode, time setting and off', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { S.skills = { focus: ['calis'], mode: 'blend', mins: 15 }; save(); });
  const d = await dayOf(page, ['upper', 'full']);
  await openDay(page, d);
  await expect(page.locator('.sechead[data-v="sk"]')).toHaveCount(0);
  await expect(page.locator('.skblend')).toContainText('Calisthenics');
  expect(await page.evaluate((d) => skillFor(d).length, d)).toBe(3);
  await page.evaluate(() => { S.skills.mode = 'off'; save(); rerender(); });
  await expect(page.locator('.skblend')).toHaveCount(0);
  noErrors(page);
});

test('an injury removes risky skill moves', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    S.skills = { focus: ['calis'], mode: 'section', mins: 20 };
    window.injOn = () => new Set(['wr']); // pretend a wrist injury is active
    const picked = [];
    for (let i = 0; i < 28; i++) skillFor(addD(todayS(), i)).forEach((it) => picked.push(it.ex));
    return { picked, risky: Object.keys(SK_NEW).filter((id) => skAvoid(id, new Set(['wr']))) };
  });
  expect(r.risky).toEqual(expect.arrayContaining(['wallHS', 'crow', 'lsit', 'pseudoPlanche']));
  expect(r.picked.length).toBeGreaterThan(0);
  expect(r.picked.filter((id) => r.risky.includes(id))).toEqual([]);
  noErrors(page);
});

test('the questionnaire asks which skills to improve', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => { openOnboarding(); UI.ob.step = OB_STEPS.indexOf('skills'); drawOb(); return { full: OB_FULL.includes('skills'), quick: OB_QUICK.includes('skills') }; });
  expect(r).toEqual({ full: true, quick: true });
  await page.click('#onb [data-a="obtog"][data-f="skills"][data-v="grip"]');
  await expect(page.locator('#onb [data-a="obpick"][data-f="skillMode"][data-v="blend"]')).toBeVisible();
  expect(await page.evaluate(() => UI.ob.a.skills)).toEqual(['grip']);
  noErrors(page);
});
