import { test, expect } from '@playwright/test';
import { localPhone } from './helpers.mjs';

// The AI route needs the real API, so the test answers it in the browser with a plan built from the request.
test('the full setup asks the new questions and can build the plan with AI', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  let sent = null;
  await page.route('**/api/plan-ai', async (r) => {
    sent = r.request().postDataJSON().req;
    const ids = sent.allowed.map((x) => x[0]);
    const plan = { summary: 'Built around your shoulder and the rows you like.',
      sessions: sent.draft.map((d) => ({ key: d.key, name: d.name + ' (AI)', focus: d.focus, why: 'Fits your week.', blocks: d.blocks.map((b) => ({ items: b.map(([id, role]) => ({ id: ids.includes(id) ? id : ids[0], role })) })).concat([{ items: [{ id: 'notAnExercise', role: 'acc' }] }]), core: [sent.core[0][0]], cardio: { method: 'Bike', zone: 'z2' } })),
      nutrition: { mode: 'meals', train: { kcal: 600, p: 900, c: 10, f: 1 }, rest: sent.targets.rest,
        meals: { b: [[{ food: 'Oats', g: 80 }, { food: 'Banana', g: 120 }]], l: [[{ food: 'Basmati rice, cooked', g: 200 }, { food: 'Mixed salad', g: 120 }]], d: [[{ food: 'Potato, boiled', g: 250 }, { food: 'Broccoli', g: 150 }]], s: [[{ food: 'Apple', g: 180 }]] },
        tips: ['Have protein at every meal.'], why: 'From your weight and job.' },
      habits: [{ name: 'Walk after dinner', emoji: '🚶', link: 'steps', target: 9000 }] };
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, plan }) });
  });
  await localPhone(page); // without accounts, and with AI on (the paid plan)
  await page.goto('/index.html');
  await expect(page.locator('#onb')).toBeVisible();
  await page.click('#onb [data-a="obstart"]'); // first screen: Get started
  await page.click('#onb [data-a="obnext"]'); // welcome
  const seen = [];
  for (let i = 0; i < 20; i++) {
    const st = await page.evaluate(() => OB_STEPS[UI.ob.step]); seen.push(st);
    if (st === 'review') break;
    if (st === 'about') { await page.fill('#onb [data-f="name"]', 'Omar'); await page.fill('#onb [data-f="age"]', '34'); await page.fill('#onb [data-f="weight"]', '82'); await page.fill('#onb [data-f="height"]', '178'); await page.click('#onb [data-a="obpick"][data-f="sex"][data-v="m"]'); }
    if (st === 'background') { await page.fill('#onb textarea[data-f="likes"]', 'cable rows'); await page.click('#onb [data-a="obtog"][data-f="sports"][data-v="pad"]'); }
    if (st === 'inj') await page.click('#onb [data-a="obtog"][data-f="inj"][data-v="sh"]');
    if (st === 'life') await page.click('#onb [data-a="obtog"][data-f="habWish"][data-v="veg"]');
    if (st === 'food') { await page.click('#onb [data-a="obpick"][data-f="nmode"][data-v="meals"]'); await page.click('#onb [data-a="obtog"][data-f="diet"][data-v="halal"]'); }
    await page.click('#onb [data-a="obnext"]');
  }
  for (const s of ['health', 'background', 'life', 'food']) expect(seen).toContain(s);
  await page.click('#onb [data-a="aiplan"]');
  await expect(page.locator('#onb .aiplan')).toContainText('Your AI-built plan');
  await expect(page.locator('#onb .aiplan')).toContainText('(AI)');
  expect(sent.survey.likes).toBe('cable rows');
  expect(JSON.stringify(sent)).not.toContain('Omar'); // the name stays on the phone
  expect(sent.survey.injuries).toContain('Shoulder');
  await Promise.all([page.waitForEvent('load'), page.click('#onb [data-a="obfinish"]')]);
  const r = await page.evaluate(() => { const k = Object.keys(S.prof.plan.tpls)[0], t = S.prof.plan.tpls[k], w = 82;
    return { src: S.prof.src, name: t.n, bad: Object.values(S.prof.plan.tpls).some((x) => x.blocks.some((b) => b.i.some((i) => !E[i[0]]))), p: S.nplan.train.p, kcal: S.nplan.train.kcal, maxP: Math.round(2.6 * w), habits: S.habits.map((h) => h.n), meals: !!npMeals() }; });
  expect(r.src).toBe('ai');
  expect(r.name).toContain('(AI)');
  expect(r.bad).toBe(false); // the unknown exercise was dropped
  expect(r.p).toBeLessThanOrEqual(r.maxP + 1); // protein and calories are kept in safe ranges
  expect(r.kcal).toBeGreaterThanOrEqual(1500);
  expect(r.habits).toContain('Walk after dinner');
  expect(r.meals).toBe(true);
  await page.evaluate(() => { UI.tab = 'food'; rerender(); });
  await expect(page.locator('#view')).toContainText('Have protein at every meal.');
  expect(errors).toEqual([]);
});

test('no AI plan for an unanswered health check, and the plan starts at beginner level', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await localPhone(page); // without accounts, and with AI on (the paid plan)
  await page.goto('/index.html');
  await expect(page.locator('#onb')).toBeVisible();
  await page.click('#onb [data-a="obstart"]'); // first screen: Get started
  await page.evaluate(() => { UI.ob.step = OB_STEPS.indexOf('health'); drawOb(); });
  await page.click('#onb [data-a="obtog"][data-f="health"][data-v="bp"]');
  await expect(page.locator('#onb .note')).toContainText('check with your doctor');
  const lvl = await page.evaluate(() => { UI.ob.a.exp = 3; UI.ob.step = OB_STEPS.indexOf('review'); drawOb(); return assess(UI.ob.a).lvl; });
  expect(lvl).toBe(1);
  await expect(page.locator('#onb [data-a="aiplan"]')).toHaveCount(0);
  await expect(page.locator('#onb')).toContainText('once your doctor clears you');
  expect(errors).toEqual([]);
});
