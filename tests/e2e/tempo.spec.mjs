// Tempo: IRON's own on every lift, the coach's first, an optional count, and the coach's side of it.
import { test, expect } from '@playwright/test';
import { openApp, noErrors, liftingDay, openDay } from './helpers.mjs';

const quiet = (page) => page.evaluate(() => { prefs().alerts = false; save(); });

test('Train and the full-screen workout show each lift’s tempo in words, and holds have none', async ({ page }) => {
  await openApp(page); await quiet(page);
  const d = await liftingDay(page); await openDay(page, d);
  const r = await page.evaluate((d) => { const it = [...blocksFor(d).flatMap((b) => b.items), ...coreFor(d)]; return { lifts: it.filter((x) => x.rx.t).map((x) => x.slot), none: it.filter((x) => !x.rx.t).map((x) => x.slot), timed: it.filter((x) => E[x.ex].t && x.rx.t).length }; }, d);
  expect(r.lifts.length).toBeGreaterThan(3); expect(r.timed).toBe(0);
  for (const s of r.lifts) await expect(page.locator(`#view .tempo[data-k="${s}"]`)).toHaveCount(1);
  for (const s of r.none) await expect(page.locator(`#view .tempo[data-k="${s}"]`)).toHaveCount(0);
  await expect(page.locator('#view .tempo').first()).toContainText(/(Lower|Return) [23] s/);
  await expect(page.locator('#view .tempo').first()).toHaveAttribute('aria-label', /^Tempo: .*second/);
  // nothing sticks out of its card
  expect(await page.evaluate(() => [...document.querySelectorAll('.tempo')].filter((e) => e.scrollWidth > e.clientWidth + 1).length)).toBe(0);
  await page.click('[data-a="focus"]'); await page.click('[data-a="fxsec"][data-v="str"]');
  await expect(page.locator('#focus .tempo.mid')).toBeVisible();
  expect(await page.locator('#focus .fxbody').evaluate((m) => m.scrollHeight - m.clientHeight)).toBeLessThanOrEqual(1);
  // a hold in the core part has none
  const timed = await page.evaluate((d) => coreFor(d).findIndex((x) => E[x.ex].t), d);
  if (timed === 0) { await page.click('[data-a="fxsec"][data-v="core"]'); await expect(page.locator('#focus .tempo')).toHaveCount(0); }
  noErrors(page);
});

test('every tempo fits a small phone, in both languages and with larger text', async ({ page }) => {
  await openApp(page); await page.setViewportSize({ width: 320, height: 640 });
  const d = await liftingDay(page); await openDay(page, d);
  for (const [lang, ts] of [['en', 'n'], ['ar', 'n'], ['en', 'xl'], ['ar', 'xl']]) {
    const out = await page.evaluate(async ([lang, ts]) => {
      prefs().lang = lang; prefs().ts = ts; applyDisplay(); rerender(); await new Promise((r) => setTimeout(r, 50));
      const at = document.querySelector('#view .block.ss .tempo') || document.querySelector('#view .tempo'), seen = new Set(), bad = [];
      Object.keys(E).forEach((id) => { const t = tempoDef(id, 'main', true) || tempoDef(id, 'acc'); if (!t) return; for (const x of [t, '3-2-1-1']) { const key = tpWords(id).join() + x; if (seen.has(key)) continue; seen.add(key); at.querySelector('.tpbars').outerHTML = tpBars(tpPhases(id, x)); const b = at.querySelector('.tpbars'); if (b.scrollWidth > b.clientWidth + 1 || at.scrollWidth > at.clientWidth + 1) bad.push(`${id} ${x} ${b.scrollWidth}>${b.clientWidth}`); } });
      return bad;
    }, [lang, ts]);
    expect(out, lang + ' ' + ts).toEqual([]);
  }
  noErrors(page);
});

test('a tap counts the reps, a second tap stops, and finishing the set ends the count', async ({ page }) => {
  await openApp(page); await quiet(page);
  const d = await liftingDay(page); await openDay(page, d);
  await page.click('[data-a="focus"]'); await page.click('[data-a="fxsec"][data-v="str"]');
  const el = page.locator('#focus .tempo');
  await el.click(); await expect(el).toHaveClass(/live/); await expect(el).toHaveClass(/ready/);
  await expect(el.locator('.tpgo')).toHaveText(/^1\/\d+$/, { timeout: 6000 }); // three seconds to get in place, then rep 1
  await expect(el.locator('.now')).toHaveCount(1);
  await el.click(); await expect(el).not.toHaveClass(/live/); expect(await page.evaluate(() => TC)).toBe(null);
  await el.click(); await expect(el).toHaveClass(/live/);
  await page.click('[data-a="fxdone"]');
  await expect.poll(() => page.evaluate(() => TC)).toBe(null);
  // the last rep ends it by itself
  await page.evaluate((d) => { if (TM) TM = null; focusClose(); rerender(); const it = blocksFor(d).flatMap((b) => b.items).find((x) => x.rx.t && !(S.logs[d] && S.logs[d][x.slot])); tempoGo(d, it.slot); TC.i = TC.ph.length - 1; TC.rep = TC.reps; TC.end = Date.now(); }, d);
  await expect.poll(() => page.evaluate(() => TC)).toBe(null);
  noErrors(page);
});

test('slower repetitions show in the session’s time and leave the cardio as it was', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => { const days = [...Array(28)].map((_, i) => addD(S.start, i)).filter((d) => cardioFor(d) && blocksFor(d).length), at = () => days.map((d) => [cardioFor(d).mins, estimate(d).total]), now = at(), real = tempoSet;
    tempoSet = (it) => { it.rx.t = ''; return it; }; const was = at(); tempoSet = real; return { n: days.length, cardio: now.every((x, i) => x[0] === was[i][0]), more: now.map((x, i) => x[1] - was[i][1]) }; }); // eslint-disable-line
  expect(r.n).toBeGreaterThan(5); expect(r.cardio).toBe(true); for (const m of r.more) { expect(m).toBeGreaterThan(0); expect(m).toBeLessThan(8); }
  console.log('minutes added by tempo: ' + r.more.map((m) => m.toFixed(1)).join(' '));
  noErrors(page);
});

test('heavy weeks lift fast, but not for a beginner, in an easy week or around an injury', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = addD(sunOf(todayS()), 1), real = phaseOf; let ph = { s: 'S', deload: false }; phaseOf = (d) => Object.assign({}, real(d), ph); // eslint-disable-line
    const go = () => { INJCACHE = {}; return tempoDef('bbSquat', 'main', tempoStrong('bbSquat', t)); }; const out = [];
    S.logs = {}; S.done = {}; S.prof = null; out.push(go());
    S.prof = { sc: { lvl: 1 }, ans: {} }; out.push(go()); S.prof.sc.lvl = 2; out.push(go());
    ph.deload = true; out.push(go()); ph.deload = false; ph.s = 'H'; out.push(go()); ph.s = 'S';
    S.injuries = [{ id: 'a', j: 'kn', from: addD(t, -3), to: '' }]; out.push(go()); S.injuries[0].to = addD(t, -1); out.push(go()); S.injuries = []; out.push(go());
    phaseOf = real; return out; // eslint-disable-line
  });
  const calm = '3-0-1-0', fast = '2-0-x-0'; expect(r).toEqual([calm, calm, fast, calm, calm, calm, calm, fast]);
  noErrors(page);
});

test('the coach’s tempo wins, IRON fills the gaps, older plans keep working, and a longer tempo takes more time', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS(), b = bxBlank({ id: 'x' }), k = bxAddSession(b), n = (o) => Object.assign({ s: 3, r: '8', i: 2, q: 60 }, o);
    b.plan.tpls[k].blocks = [{ i: [['bbBench', 'main', 0, n({ t: '4-2-1-0' })], ['dbRow', 'acc', 0, n({})]] }, { i: [['dbCurl', 'arm']] }, { i: [['kbSwing', 'acc', 0, n({})]] }]; b.plan.tpls[k].core = [['plank', 'coreT', 0, { s: 3, r: 30, t: '1-1-1-1' }]];
    for (let i = 0; i < 7; i++) b.plan.map[i] = k; delete b.plan.co; cmUse(cmCheckPlan(Object.assign({ v: 1 }, b))); applyProfile(); PHC = {};
    const it = blocksFor(t).flatMap((x) => x.items), w0 = itemWork(it[0]), one = Object.assign({}, it[0], { rx: Object.assign({}, it[0].rx, { t: '' }) }), core = coreFor(t)[0].rx.t;
    // a swap to a hold drops a tempo that was meant for a lift
    S.swaps[t] = { 's0-0': 'plank' }; const sw = blocksFor(t)[0].items[0]; delete S.swaps[t];
    return { t: it.map((x) => x.rx.t), core, more: w0 - itemWork(one), sw: [sw.ex, sw.rx.t], logs: JSON.stringify(S.logs).includes('-0') };
  });
  expect(r.t).toEqual(['4-2-1-0', '2-0-1-1', '3-0-1-0', '']); expect(r.core).toBe('1-1-1-1');
  expect(Math.round(r.more * 10)).toBe(Math.round(8 * (7 - 3.2) * 10)); expect(r.sw).toEqual(['plank', '']);
  noErrors(page);
});

test('the coach starts from IRON’s tempo and changes it with the same picture the client sees', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => {
    const c = { id: 'a'.repeat(24), tok: 'x', key: 'k', label: 'Omar', created: Date.now(), joined: true, data: { v: 1, at: Date.now(), name: 'Omar', ans: { name: 'Omar', goal: 'muscle', exp: 2, days: [0, 2, 4], len: 60, equip: 'gym' } } };
    S.coachClients = [c]; cmApi = async () => { throw new Error('off'); }; save(); UI.cm = { cid: c.id, pkg: bxBlank(c) }; const k = bxAddSession(UI.cm.pkg); // eslint-disable-line
    UI.cm.pkg.plan.tpls[k].blocks = [{ i: [['bbSquat', 'main']] }, { i: [['kbSwing', 'acc']] }]; UI.cp = [{ v: 'home' }, { v: 'build', id: c.id }, { v: 'sess', id: c.id, k }]; UI.tab = 'coaching'; rerender();
  });
  const tempo = () => page.evaluate(() => { const x = bxT().blocks[0].i[0]; return x[3] ? x[3].t || '' : null; });
  await page.locator('.bxexh').first().click();
  const row = page.locator('.bxex.open .bxtempo');
  await expect(row).toContainText('Auto'); await expect(row).toContainText('Lower 3 s'); expect(await tempo()).toBe(null);
  await row.locator('.tempo').click();
  await expect(page.locator('#bxtp input')).toHaveValue('3-0-1-0');
  await page.click('#bxtp [data-a="bxtp"][data-f="1"][data-v="1"]'); expect(await tempo()).toBe('3-1-1-0');
  await expect(page.locator('#bxtp .tempo')).toContainText('Pause 1 s');
  await page.click('#bxtp [data-a="bxtp"][data-f="2"][data-v="-1"]'); expect(await tempo()).toBe('3-1-x-0');
  await expect(page.locator('#bxtp .tempo')).toContainText('Lift fast');
  // four numbers can be typed too, and the tap that ends the typing still counts
  await page.fill('#bxtp input', '4010'); await page.click('#bxtp [data-a="bxtp"][data-f="3"][data-v="1"]');
  await expect.poll(tempo).toBe('4-0-1-1');
  await expect(page.locator('#bxtp .tempo')).toContainText('Lower 4 s');
  await page.click('[data-a="bxtpauto"]'); expect(await tempo()).toBe('');
  await expect(page.locator('#bxtp input')).toHaveValue('3-0-1-0'); await page.click('#panel [data-a="close"]');
  // a swing has none until the coach gives it one
  await page.locator('.bxexh').nth(1).click(); await expect(row).toContainText('None');
  noErrors(page);
});
