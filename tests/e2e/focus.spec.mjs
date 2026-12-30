// Focus mode fills the screen with the workout, and everything with a clock takes the time you really did.
import { test, expect } from '@playwright/test';
import { openApp, noErrors, liftingDay, openDay } from './helpers.mjs';

const quiet = (page) => page.evaluate(() => { prefs().alerts = false; save(); });
const secOf = (page) => page.locator('#focus .fxhead b').innerText();

test('focus mode shows only the workout: no top bar, no menu, no page behind it', async ({ page }) => {
  await openApp(page); await quiet(page);
  const d = await liftingDay(page); await openDay(page, d);
  await page.click('[data-a="focus"]');
  const fx = page.locator('#focus');
  await expect(fx).toBeVisible();
  for (const s of ['.tabs', '.top', '#view .hero']) await expect(page.locator(s)).toBeHidden();
  const b = await fx.boundingBox(), v = page.viewportSize();
  expect([b.x, b.y, Math.round(b.width), Math.round(b.height)]).toEqual([0, 0, v.width, v.height]);
  // nothing needs scrolling or sticks out
  expect(await fx.evaluate((el) => { const m = el.querySelector('.fxbody'); return m.scrollHeight - m.clientHeight; })).toBeLessThanOrEqual(1);
  await page.click('[data-a="fxexit"]');
  await expect(fx).toHaveCount(0);
  await expect(page.locator('.tabs')).toBeVisible();
  noErrors(page);
});

test('focus mode logs a set with your numbers, runs the rest on the same screen, and skipping logs nothing', async ({ page }) => {
  await openApp(page); await quiet(page);
  const d = await liftingDay(page, true); await openDay(page, d);
  await page.click('[data-a="focus"]');
  await page.click('[data-a="fxsec"][data-v="str"]');
  expect(await secOf(page)).toBe('Strength');
  const it = await page.evaluate((d) => { const s = fxNext(fxSteps(d), UI.fx); return { slot: s.it.slot, k: s.k, bw: !!E[s.ex].bw, t: !!E[s.ex].t }; }, d);
  expect(it.t).toBe(false);
  if (!it.bw) await page.fill('#focus input[data-f="w"]', '62.5');
  await page.fill('#focus input[data-f="r"]', '7');
  await page.click('[data-a="fxadj"][data-f="r"][data-v="1"]');
  await page.click('[data-a="fxdone"]');
  const set = await page.evaluate(([d, k]) => { const [s, i] = k.split('|'); return S.logs[d][s].sets[+i]; }, [d, it.k]);
  expect(set.d).toBe(1); expect(set.r).toBe('8'); if (!it.bw) expect(set.w).toBe('62.5');
  // move on until a rest is running: a ring, the next set and Skip rest
  for (let i = 0; i < 4 && !(await page.locator('#focus[data-mode="rest"]').count()); i++) await page.click('[data-a="fxdone"]');
  await expect(page.locator('#focus .fxring')).toBeVisible();
  await expect(page.locator('#timer')).toBeHidden();
  await page.click('#focus [data-a="fxrpe"][data-v="8"]');
  await expect(page.locator('#focus .fxrpe')).toHaveCount(0);
  await page.click('#focus [data-a="tadj"][data-v="15"]');
  await page.click('#focus [data-a="tstop"]');
  await expect(page.locator('#focus .fxring')).toHaveCount(0);
  const before = await page.evaluate((d) => units(d).str[0], d);
  const now = await page.evaluate((d) => fxNext(fxSteps(d), UI.fx).k, d);
  await page.click('[data-a="fxskip"]');
  expect(await page.evaluate((d) => fxNext(fxSteps(d), UI.fx).k, d)).not.toBe(now);
  expect(await page.evaluate((d) => units(d).str[0], d)).toBe(before);
  noErrors(page);
});

test('focus mode walks the whole session to a finish', async ({ page }) => {
  await openApp(page); await quiet(page);
  const d = await liftingDay(page); await openDay(page, d);
  await page.click('[data-a="focus"]');
  expect(await secOf(page)).toBe('Mobility');
  await page.click('[data-a="fxskipsec"]');
  expect(await secOf(page)).not.toBe('Mobility');
  const total = await page.evaluate((d) => fxSteps(d).length, d);
  for (let i = 0; i < total * 2 + 5; i++) { // a rest screen can follow every set
    if (await page.locator('#focus[data-mode="end"]').count()) break;
    if (await page.locator('#focus .fxring').count()) await page.click('#focus [data-a="tstop"]');
    else await page.click('#focus [data-a="fxdone"]');
  }
  await expect(page.locator('#focus')).toHaveAttribute('data-mode', 'end');
  await page.click('[data-a="fxback"]');
  expect(await secOf(page)).toBe('Mobility');
  await page.click('[data-a="fxskipsec"]');
  await page.click('[data-a="fxfinish"]');
  await expect(page.locator('#focus')).toHaveCount(0);
  await expect(page.locator('#panel')).toContainText('Session done');
  expect(await page.evaluate((d) => !!S.done[d], d)).toBe(true);
  noErrors(page);
});

test('cardio takes the minutes you really did, and history uses them', async ({ page }) => {
  await openApp(page); await quiet(page);
  const d = await page.evaluate(() => { for (let i = 0; i < 40; i++) { const d = addD(S.start, i); if (blocksFor(d).length && cardioFor(d)) return d; } return null; });
  await openDay(page, d);
  const plan = await page.evaluate((d) => cardioFor(d).mins, d), box = page.locator('.cardio input[data-in="tm"]');
  await expect(box).toHaveAttribute('placeholder', String(plan));
  await box.fill('37,5'); await box.press('Tab');
  await page.click('[data-a="cardiochk"]');
  expect(await page.evaluate((d) => ({ cm: S.logs[d]._cm, x: isChk(d, 'cardio'), w: workoutData(d).cardio.mins, s: sessionSummary(d).cardio, wk: weekData(sunOf(d)).cardio, est: cardioFor(d).mins }), d)).toEqual({ cm: 37.5, x: true, w: 37.5, s: 37.5, wk: 37.5, est: plan });
  await page.click('.cardio [data-a="tmadj"][data-v="1"]');
  expect(await page.evaluate((d) => cardioMins(d), d)).toBe(38.5);
  // empty again means as planned
  await box.fill(''); await box.press('Tab');
  expect(await page.evaluate((d) => cardioMins(d), d)).toBe(plan);
  noErrors(page);
});

test('stopping a cardio timer fills in what it ran, without ticking it off', async ({ page }) => {
  await openApp(page); await quiet(page);
  const d = await page.evaluate(() => { for (let i = 0; i < 60; i++) { const d = addD(S.start, i), c = cardioFor(d); if (c && cardioPhases(c).length === 1) return d; } return null; });
  expect(d).not.toBeNull();
  await openDay(page, d);
  await page.click('[data-a="cardiotimer"]');
  await page.evaluate(() => { TM.end -= 12 * 60000; });
  await page.click('#timer [data-a="tstop"]');
  expect(await page.evaluate((d) => [S.logs[d]._cm, isChk(d, 'cardio')], d)).toEqual([12, false]);
  await expect(page.locator('.cardio input[data-in="tm"]')).toHaveValue('12');
  // starting again runs the planned time, not the 12 minutes
  await page.click('[data-a="cardiotimer"]');
  expect(await page.evaluate((d) => TM.phases[0].s === cardioFor(d).mins * 60, d)).toBe(true);
  noErrors(page);
});

test('timed sets and timed moves take your seconds, and Progress keeps their history', async ({ page }) => {
  await openApp(page); await quiet(page);
  const at = await page.evaluate(() => { for (let i = 0; i < 60; i++) { const d = addD(S.start, i); if (!blocksFor(d).length) continue; const it = coreFor(d).find((x) => E[x.ex].t); if (it) return { d, slot: it.slot, ex: it.ex, plan: secsOf(it) }; } return null; });
  expect(at).not.toBeNull();
  await openDay(page, at.d);
  const k = at.slot + '|0', box = page.locator(`input[data-in="r"][data-k="${k}"]`);
  await expect(box).toHaveAttribute('placeholder', String(at.plan));
  await box.fill('1:05'); await box.press('Tab');
  await expect(box).toHaveValue('65');
  await page.click(`button[data-a="set"][data-k="${k}"]`);
  expect(await page.evaluate((a) => S.logs[a.d][a.slot].sets[0], at)).toMatchObject({ r: '65', d: 1 });
  // the timer runs for the time in the box, and what it ran is what is kept
  await page.click(`button[data-a="tset"][data-k="${at.slot}|1"]`);
  expect(await page.evaluate(() => TM.phases[0].s)).toBe(65);
  await page.click('#timer [data-a="tadj"][data-v="15"]');
  await page.evaluate(() => { TM.i = TM.phases.length - 1; TM.end = Date.now(); });
  await expect.poll(() => page.evaluate((a) => S.logs[a.d][a.slot].sets[1].d, at)).toBe(1);
  const two = await page.evaluate((a) => !!E[a.ex].u, at);
  expect(await page.evaluate((a) => +S.logs[a.d][a.slot].sets[1].r, at)).toBe(two ? 73 : 80);
  // a timed mobility or warm-up move
  const mv = await page.evaluate((d) => { const m = mobFor(d).concat(warmFor(d)).find((x) => E[x.ex].t); return m && { slot: m.slot, dose: m.dose }; }, at.d);
  if (mv) {
    await page.evaluate((s) => { UI.exo[s] = true; rerender(); }, mv.slot);
    const mb = page.locator(`input[data-in="tm"][data-k="mv|${mv.slot}"]`);
    await mb.fill('50'); await mb.press('Tab');
    expect(await page.evaluate(([d, s]) => [S.logs[d]._xt[s], timeDone(d, 'mv|' + s)], [at.d, mv.slot])).toEqual([50, 50]);
  }
  await page.evaluate(() => { UI.tab = 'progress'; rerender(); });
  await page.click(`#timed-moves [data-a="holdhist"][data-e="${at.ex}"]`);
  await expect(page.locator('#panel')).toContainText('Longest');
  noErrors(page);
});

test('an activity takes its real minutes; a weekly one changes only that day', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS(); S.actRep = [{ id: 'r1', a: 'padel', mins: 60, eff: 'mod', note: '', dow: dow(t), from: t, to: '' }]; S.acts = { [t]: [{ id: 'a1', a: 'padel', mins: 45, eff: 'mod', note: '', done: false }] };
    save(); UI.date = t; UI.tab = 'train'; rerender(); return t;
  });
  for (const id of ['r1', 'a1']) { const i = page.locator(`input[data-in="tm"][data-k="act|${id}"]`); await i.fill('80'); await i.press('Tab'); }
  expect(await page.evaluate((t) => ({ day: actsFor(t).map((x) => x.mins), next: actsFor(addD(t, 7)).map((x) => x.mins), base: S.actRep[0].mins }), r)).toEqual({ day: [80, 80], next: [60], base: 60 });
  noErrors(page);
});
