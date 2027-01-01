import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

// Meals, supplements and recovery sessions in a coach's plan. The people here are made up.
const LEEN = { name: 'Leen', sex: 'female', age: 31, weight: 64, height: 168, goal: 'muscle', exp: 2, days: [0, 2, 4], len: 60, weeks: 12, equip: 'gym', health: [], diet: ['halal'], avoid: 'mushrooms', nmode: 'targets' };
async function pair(browser, who = {}, opts = {}) {
  const a = await browser.newContext(opts), b = await browser.newContext(opts), coach = await a.newPage(), client = await b.newPage();
  await openApp(coach); await openApp(client);
  const url = await coach.evaluate(async (n) => (await cmNewClient(n)).url, 'Leen');
  await client.evaluate((w) => { S.supps = []; S.prof = Object.assign({}, S.prof || {}, { ans: Object.assign({}, (S.prof && S.prof.ans) || {}, w) }); save(); }, Object.assign({}, LEEN, who));
  await client.evaluate((h) => cmTake(h), url.slice(url.indexOf('#')));
  await client.click('#panel [data-a="cmjoin"]'); await expect(client.locator('#panel')).toContainText('You’re connected'); await client.evaluate(() => closeSheet());
  await client.waitForFunction(() => S.coachLink.lastPush > 0);
  await coach.evaluate(async () => { await cmRefresh(true); });
  return { a, b, coach, client };
}
const build = (coach) => coach.evaluate(() => { const c = cmClients()[0]; UI.cm = { cid: c.id, pkg: bxDraft(c) }; bxKeep(); cpHomeTo({ v: 'client', id: c.id }); cpGo({ v: 'build', id: c.id }); });
const step = (p, v) => p.locator(`.cxseg [data-v="${v}"]`).click();
const send = async (coach) => { await step(coach, 'send'); await coach.click('[data-a="bxsend"]'); await expect(coach.locator('#toast')).toContainText('Plan sent'); };
const accept = async (client) => { await client.evaluate(() => cmPull()); await client.evaluate(() => cmPlanSheet()); await Promise.all([client.waitForEvent('load'), client.click('#panel [data-a="cmapply"]')]); await client.evaluate(() => { S.prefs.fold = false; save(); }); };

test('a coach writes meals, supplements and recovery; the client chooses, uses them, and the coach sees how it goes', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser); await build(coach);
  // food: exact numbers, then meals
  await step(coach, 'food');
  await coach.fill('input[data-f="n.tk"]', '2200'); await coach.fill('input[data-f="n.tp"]', '140'); await coach.locator('input[data-f="n.tp"]').blur();
  await coach.fill('input[data-f="n.tc"]', '250'); await coach.locator('input[data-f="n.tc"]').blur();
  await expect.poll(() => coach.evaluate(() => { const m = UI.cm.pkg.nplan.train; return m.kcal === m.p * 4 + m.c * 4 + m.f * 9 && m.c; })).toBe(250);
  await coach.click('[data-a="bxset"][data-f="n.mode"][data-v="meals"]');
  await expect(coach.locator('#view')).toContainText('mushrooms');
  await coach.click('[data-a="ccfill"]'); await expect(coach.locator('.ccit')).toHaveCount(4);
  const near = await coach.evaluate(() => { const n = UI.cm.pkg.nplan; return [ccDayTot(n.menu, true).kcal / n.train.kcal, ccDayTot(n.menu, false).kcal / n.rest.kcal, ccDayTot(n.menu, false).p / n.rest.p]; }); near.forEach((x) => { expect(x).toBeGreaterThan(0.9); expect(x).toBeLessThan(1.1); });
  // a fifth meal: from the list, and food of their own
  await coach.click('[data-a="ccmealadd"]'); await coach.fill('.ccit.open [data-f="m.n"]', 'Before bed'); await coach.fill('.ccit.open [data-f="m.t"]', '22:00');
  await coach.click('.ccit.open [data-a="ccfadd"]'); await coach.fill('#panel [data-in="ccfq"]', 'yogurt'); await coach.locator('#panel .bxp').first().click(); await expect(coach.locator('.bxok')).toContainText('Add 1'); await coach.click('.bxok');
  await coach.fill('.ccit.open [data-f="m.g0"]', '150'); await coach.locator('.ccit.open [data-f="m.g0"]').blur();
  await coach.click('.ccit.open [data-a="ccfadd"]'); await coach.click('#panel [data-a="ccfown"]'); await coach.fill('#ccfn', 'Date ball'); await coach.fill('#ccfk', '90'); await coach.fill('#ccfp', '2'); await coach.click('#panel [data-a="ccown"]');
  await expect(coach.locator('.ccit.open .ccfood')).toHaveCount(2);
  expect(await coach.evaluate(() => UI.cm.pkg.nplan.menu[4].o[0])).toEqual([['Greek yogurt, 0%', 150], ['Date ball', 100, [90, 2, 0, 0], 1]]);
  // supplements: a safe start, a warning above the limit, a stop far above it
  await step(coach, 'supps'); await coach.click('[data-a="ccsadd"]');
  await coach.fill('#panel [data-in="ccsq"]', 'creatine mono'); await coach.locator('#panel .bxp').first().click(); await coach.fill('#panel [data-in="ccsq"]', 'vitamin d'); await coach.locator('#panel .bxp').first().click(); await coach.fill('#panel [data-in="ccsq"]', 'dhea'); await expect(coach.locator('#panel .bxp')).toHaveCount(0);
  await coach.click('.bxok'); await expect(coach.locator('.ccit')).toHaveCount(2);
  await coach.locator('.ccit .bxexh').nth(1).click(); const dose = coach.locator('.ccit.open [data-f="u.a"]');
  await expect(coach.locator('.ccit.open .cxissue')).toHaveCount(0);
  await coach.fill('.ccit.open input[data-f="u.a"]', '5000'); await coach.locator('.ccit.open input[data-f="u.a"]').blur(); await expect(coach.locator('.ccit.open .cxissue')).toContainText('4,000 IU');
  await coach.fill('.ccit.open input[data-f="u.a"]', '50000'); await coach.locator('.ccit.open input[data-f="u.a"]').blur(); await expect(coach.locator('.ccit.open .cxissue.stop')).toHaveCount(1);
  await step(coach, 'send'); await expect(coach.locator('[data-a="bxsend"]')).toBeDisabled(); await step(coach, 'supps');
  await coach.locator('.ccit .bxexh').nth(1).click(); await coach.fill('.ccit.open input[data-f="u.a"]', '2000'); await coach.locator('.ccit.open input[data-f="u.a"]').blur(); await coach.fill('.ccit.open [data-f="u.t"]', '13:00'); await expect(coach.locator('.ccit.open .cxissue')).toHaveCount(0); expect(await dose.count()).toBeGreaterThan(0);
  // recovery: sauna and cold plunge, today, inside their limits
  const dow = await coach.evaluate(() => new Date().getDay());
  await step(coach, 'recov'); await expect(coach.locator('.ccgrid button')).toHaveCount(15);
  for (const k of ['sauna', 'plunge']) { await coach.click(`[data-a="ccradd"][data-v="${k}"]`); if (!(await coach.locator(`.ccit.open [data-a="ccday"][data-v="${dow}"].on`).count())) await coach.click(`.ccit.open [data-a="ccday"][data-v="${dow}"]`); }
  for (let i = 0; i < 6; i++) await coach.click('.ccit.open [data-a="bxadj"][data-f="r.min"][data-v="1"]'); await expect(coach.locator('.ccit.open input[data-f="r.min"]')).toHaveValue('5');
  await expect(coach.locator('.ccweek .on').first()).toBeVisible();
  // the draft survives a restart
  await coach.reload(); await coach.evaluate(() => { UI.tab = 'coaching'; bxOpen(cmClients()[0].id); }); expect(await coach.evaluate(() => [UI.cm.pkg.nplan.menu.length, UI.cm.pkg.supps.length, UI.cm.pkg.recov.length])).toEqual([5, 2, 2]);
  await step(coach, 'send'); await coach.click('[data-a="bxtog"][data-f="save"]'); await expect(coach.locator('.cxissue')).toHaveCount(0); await send(coach);

  // the client says no to one
  await client.evaluate(async () => { await cmPull(); cmPlanSheet(); });
  await expect(client.locator('#panel')).toContainText('Before bed'); await expect(client.locator('#panel [data-a="ccpick"].on')).toHaveCount(4);
  await client.locator('#panel [data-a="ccpick"][data-f="s"][data-v="0"]').click(); await expect(client.locator('#panel [data-a="ccpick"].on')).toHaveCount(3);
  await Promise.all([client.waitForEvent('load'), client.click('#panel [data-a="cmapply"]')]); await client.evaluate(() => { S.prefs.fold = false; save(); });
  expect(await client.evaluate(() => [S.supps.map((s) => [s.n, s.d, s.t, s.from]), S.recov.map((x) => x.k)])).toEqual([[['Vitamin D3', '2,000 IU', '13:00', 'coach']], ['sauna', 'plunge']]);
  // supplements page, Home, Train and Nutrition
  await client.evaluate(() => { UI.tab = 'supps'; rerender(); }); await expect(client.locator('#view')).toContainText('1:00 PM · Coach'); await client.click('#view [data-a="supp"]');
  await client.evaluate(() => { UI.tab = 'train'; UI.date = todayS(); rerender(); }); await expect(client.locator('.ccrec')).toHaveCount(2); await expect(client.locator('.ccrec').last()).toContainText('Never alone');
  await client.locator('.ccrec [data-a="ccrec"]').first().click(); await expect(client.locator('.ccrec.done')).toHaveCount(1);
  await client.locator('.ccrec [data-a="cctimer"]').click(); await expect(client.locator('body')).toContainText('Cold plunge'); await client.evaluate(() => { if (typeof stopTimer === 'function') stopTimer(); });
  await client.evaluate(() => { S.prefs.homeChk = true; UI.tab = 'home'; rerender(); }); await expect(client.locator('.hg-checks')).toContainText('Sauna');
  await client.evaluate(() => { UI.tab = 'food'; rerender(); }); const n0 = await client.locator('.ccmeal').count(); expect(n0).toBeGreaterThanOrEqual(4);
  await client.locator('.ccmeal [data-a="ccopt"][data-v="1"]').first().click(); await client.locator('.ccmeal [data-a="ccmeal"]').first().click(); await expect(client.locator('.ccmeal')).toHaveCount(n0 - 1);
  await client.click('[data-a="nplan"]'); await expect(client.locator('#panel [data-a="nshuffle"]')).toHaveCount(0); await client.click('#panel [data-a="nplanall"]'); await expect(client.locator('.ccmeal')).toHaveCount(0);
  const f = await client.evaluate(() => { const l = S.food[todayS()]; return [new Set(l.map((x) => x.cm)).size, l.some((x) => x.n === 'Date ball' && x.c === 90)]; }); expect(f).toEqual([n0, true]);
  // and the coach
  await client.evaluate(() => cmPush(true)); await coach.evaluate(async () => { await cmRefresh(true); cpOpen('clients', { v: 'client', id: cmClients()[0].id }); });
  await expect(coach.locator('#view')).toContainText('Supplements, 2 weeks'); await expect(coach.locator('#view')).toContainText('Not taken on'); await expect(coach.locator('.ccgo2').last()).toContainText('1/1');

  // changing only the food keeps the workouts and their week
  const keys = await client.evaluate(() => { S.prof.plan.co.from = addD(S.prof.plan.co.from, -14); save(); return Object.keys(S.prof.plan.tpls); });
  await coach.evaluate(() => { const c = cmClients()[0]; c.lastPlan.since = c.lastPlan.sent = Date.now() - 14 * 864e5; bxOpen(c.id, 'last'); }); await step(coach, 'food'); await coach.locator('.ccit [data-a="bxopen"]').last().click(); await coach.click('.ccit.open [data-a="ccdel"]');
  await step(coach, 'supps'); await coach.locator('.ccit .bxexh').first().click(); await coach.click('.ccit.open [data-a="ccdel"]'); await send(coach);
  await expect(coach.locator('#view')).toContainText(/Week [23] of/);
  await client.evaluate(async () => { await cmPull(); cmPlanSheet(); }); await expect(client.locator('#panel')).toContainText('Your workouts stay as they are'); await client.evaluate(() => closeSheet()); await accept(client);
  expect(await client.evaluate(() => [Object.keys(S.prof.plan.tpls), S.nplan.menu.length, S.supps.length])).toEqual([keys, 4, 1]);
  // one session can be taken out by the client
  await client.evaluate(() => { UI.tab = 'train'; UI.date = todayS(); rerender(); }); const r0 = await client.locator('.ccrec').count(); await client.locator('.ccrec [data-a="rcout"]').first().click(); await client.click('#panel [data-a="rcout"][data-v="all"]'); await expect(client.locator('.ccrec')).toHaveCount(r0 - 1); await expect(client.locator('#toast')).toContainText('removed');
  // and back to the plan before it
  await client.evaluate(() => cpOpen('me')); await Promise.all([client.waitForEvent('load'), client.click('[data-a="cmundo"]')]); expect(await client.evaluate(() => S.nplan.menu.length)).toBe(5);
  // the saved plan carries all of it to the next client
  await coach.evaluate(async () => { const c = await cmNewClient('Omar'); c.joined = true; bxOpen(c.id); }); await coach.click('[data-a="bxsaved"]'); await coach.click('#panel [data-a="bxbegin"]'); expect(await coach.evaluate(() => [UI.cm.pkg.nplan.menu.length, UI.cm.pkg.supps.length, UI.cm.pkg.recov.length])).toEqual([5, 2, 2]);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('health answers stop heat and cold, and a client’s own answers warn without reaching the coach', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser, { health: ['heart'], cleared: false }); await build(coach);
  await step(coach, 'recov'); await expect(coach.locator('.ccgrid button[disabled]')).toHaveCount(6); await expect(coach.locator('.cxissue.stop')).toContainText('not cleared');
  // even a package that skipped the coach's own checks is refused on the client's phone
  await client.evaluate(() => { S.suppQ = { meds: ['kidney'] }; const L = S.coachLink, b0 = bxDraft({ id: 'x', data: { ans: S.prof.ans } }); L.pending = Object.assign({ v: 9, sent: Date.now() }, b0, { supps: [{ k: 'creatine', a: 5, u: 'g', s: ['Morning'] }, { k: 'vitd', a: 90000, u: 'IU', s: ['Morning'] }, { k: 'whey', a: 30, u: 'g', s: ['Post-workout'] }], recov: [{ k: 'sauna', min: 60, c: 120, d: [1] }, { k: 'stretch', min: 10, d: [1] }] }); save(); cmPlanSheet(); });
  await expect(client.locator('#panel')).toContainText('kidney problems'); await expect(client.locator('#panel [data-a="ccpick"][disabled]')).toHaveCount(2); await expect(client.locator('#panel [data-a="ccpick"].on')).toHaveCount(2);
  await Promise.all([client.waitForEvent('load'), client.click('#panel [data-a="cmapply"]')]);
  expect(await client.evaluate(() => [S.supps.map((s) => s.k), S.recov.map((x) => x.k), JSON.stringify(cmClientData()).includes('kidney')])).toEqual([['whey'], ['stretch'], false]);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('nobody under 18 gets supplements or heat and cold from a coach', async ({ browser }) => {
  const { a, b, coach } = await pair(browser, { age: 16 }); await build(coach);
  await step(coach, 'supps'); await expect(coach.locator('[data-a="ccsadd"]')).toHaveCount(0); await expect(coach.locator('#view')).toContainText('for adults');
  await step(coach, 'recov'); await expect(coach.locator('.ccgrid button[disabled]')).toHaveCount(6); await a.close(); await b.close();
});

test('older versions: a client who hasn’t updated keeps working, and an older coach’s update leaves the lists alone', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser); await build(coach);
  await coach.evaluate(() => { delete cmClients()[0].data.care; UI.cm.pkg.nplan.mode = 'meals'; ccFill(UI.cm.pkg); UI.cm.pkg.supps = [ccNewSupp('creatine')]; UI.cm.pkg.recov = [ccNewRec(UI.cm.pkg, 'plunge')]; bxDone(); });
  await step(coach, 'send'); await expect(coach.locator('.cxissue')).toContainText('latest IRON'); await expect(coach.locator('[data-a="bxsend"]')).toBeEnabled(); await send(coach); await accept(client);
  const old = await client.evaluate(() => { const L = S.coachLink; return { meals: Object.keys(S.nplan.meals || {}).sort(), known: npMeals() !== null, L: !!L }; }); expect(old.meals).toEqual(['b', 'd', 'l', 's']);
  // a plan written before this version has no lists at all
  await client.evaluate(() => { const b0 = bxDraft({ id: 'x', data: { ans: S.prof.ans } }); delete b0.supps; delete b0.recov; cmUse(cmCheckPlan(Object.assign({ v: 5 }, b0))); save(); });
  expect(await client.evaluate(() => [S.supps.length, S.recov.length])).toEqual([1, 1]);
  // someone who joined before shares supplements only once they say so
  await client.evaluate(() => { delete S.coachLink.share.supps; delete S.coachLink.share.recov; }); expect(await client.evaluate(() => { const d = cmClientData(); return [d.sup, d.rcv, d.care]; })).toEqual([null, null, 1]);
  await client.evaluate(() => { UI.cpShare = true; cpOpen('me'); }); await client.click('[data-a="cmsh2"][data-v="supps"]'); expect(await client.evaluate(() => cmClientData().sup.length)).toBe(1);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('pictures: both sides, both languages, light and dark, and nothing runs off the page', async ({ browser }) => {
  test.setTimeout(240_000); fs.mkdirSync('screens', { recursive: true });
  const { a, b, coach, client } = await pair(browser, {}, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await build(coach);
  await coach.evaluate(() => { const p = UI.cm.pkg, n = p.nplan; p.plan.co.n = 'Strong base'; n.mode = 'meals'; ccFill(p); p.supps = ['creatine', 'whey', 'vitd', 'magnesium'].map(ccNewSupp); p.supps[0].t = '08:00'; p.supps[2].t = '13:00'; p.supps[3].t = '21:30'; const t = new Date().getDay(); p.recov = [ccNewRec(p, 'sauna'), ccNewRec(p, 'plunge'), ccNewRec(p, 'contrast'), ccNewRec(p, 'stretch')]; p.recov[2].d = [6]; p.recov.slice(0, 2).forEach((x) => { if (!x.d.includes(t)) x.d = x.d.concat(t).sort(); }); p.recov[0].note = 'Two glasses of water first'; bxKeep(); });
  const wide = {}, shot = async (p, n, full = true) => { await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.classList.add('hide'); }); await p.evaluate((f) => { document.querySelectorAll('nav.tabs').forEach((x) => { x.style.visibility = f ? 'hidden' : ''; }); }, full); await p.waitForTimeout(350); const w = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (w > 0) wide[n] = w; await p.screenshot({ path: `screens/care-${n}.jpg`, type: 'jpeg', quality: 82, fullPage: full }); };
  const look = (p, lang, theme) => p.evaluate(([l, t]) => { S.prefs.lang = l; save(); applyDisplay(); applyTheme(t); rerender(); }, [lang, theme]);
  const go = (s, open) => coach.evaluate(([s, open]) => { UI.cm.open = open; cpGo({ v: 'build', id: UI.cm.cid, step: s }, 1); }, [s, open || null]);
  for (const [lang, theme] of [['en', 'light'], ['ar', 'dark'], ['en', 'dark'], ['ar', 'light']]) { const k = `${lang}-${theme}`; await look(coach, lang, theme);
    await go('food', 'm|1'); await shot(coach, `coach-food-${k}`); await go('supps', 'u|2'); await shot(coach, `coach-supps-${k}`); await go('recov', 'r|1'); await shot(coach, `coach-recovery-${k}`); await go('send'); await shot(coach, `coach-send-${k}`); }
  await look(coach, 'en', 'light'); await go('food', 'm|1'); await coach.click('[data-a="ccfadd"]'); await shot(coach, 'coach-foods-en-light', false); await coach.evaluate(() => closeSheet()); await go('supps'); await coach.click('[data-a="ccsadd"]'); await shot(coach, 'coach-pick-en-light', false); await coach.evaluate(() => closeSheet());
  await send(coach); await client.evaluate(() => cmPull());
  for (const [lang, theme] of [['en', 'light'], ['ar', 'dark']]) { await look(client, lang, theme); await client.evaluate(() => cmPlanSheet()); await client.evaluate(() => { document.getElementById('panel').style.maxHeight = 'none'; }); await client.setViewportSize({ width: 390, height: 1750 }); await shot(client, `client-plan-${lang}-${theme}`, false); await client.setViewportSize({ width: 390, height: 844 }); await client.evaluate(() => { document.getElementById('panel').style.maxHeight = ''; closeSheet(); }); }
  await look(client, 'en', 'light'); await accept(client);
  await client.evaluate(() => { UI.tab = 'home'; rerender(); }); if (await client.locator('[data-a="fwoff"]').count()) await client.click('[data-a="fwoff"]');
  await client.evaluate(() => { const t = todayS(); S.supps.forEach((s) => { s.since = addD(t, -13); for (let i = 1; i < 14; i++) if ((i * 7 + s.n.length) % 5) { const d = addD(t, -i); (S.suppLog[d] = S.suppLog[d] || {})[s.id] = 1; } }); S.recov.forEach((x) => { x.since = addD(t, -13); for (let i = 1; i < 14; i++) { const d = addD(t, -i); if (x.d.includes(dow(d)) && (i + x.k.length) % 4) ccRecTick(x.id, d, 1); } }); ccRecTick(S.recov[0].id, t, 1); S.prefs.homeChk = true; rcOpen(t); rcPick('massage'); UI.rcm.min = 30; rcSave(); rcOpen(t); rcPick('yoga'); Object.assign(UI.rcm, { rep: true, d: [0, 3] }); rcSave(); ccLogMeal(t, 0); for (let i = 1; i < 14; i++) { const d = addD(t, -i); if (inPlan(d) && isTraining(tplOf(d)) && i !== 3) S.done[d] = 1; } save(); });
  for (const [lang, theme] of [['en', 'light'], ['ar', 'dark'], ['en', 'dark'], ['ar', 'light']]) { const k = `${lang}-${theme}`; await look(client, lang, theme);
    for (const t of ['food', 'supps', 'home']) { await client.evaluate((t) => { UI.tab = t; UI.fday = null; rerender(); window.scrollTo(0, 0); }, t); await shot(client, `client-${t}-${k}`); }
    await client.evaluate(() => { UI.tab = 'train'; UI.date = todayS(); rerender(); document.querySelector('.ccrec').previousElementSibling.scrollIntoView(); }); await shot(client, `client-recovery-${k}`, false); await client.evaluate(() => cpOpen('me')); await shot(client, `client-coach-${k}`); }
  await client.evaluate(() => cmPush(true)); await coach.evaluate(async () => { await cmRefresh(true); cpOpen('clients', { v: 'client', id: cmClients()[0].id }); });
  for (const [lang, theme] of [['en', 'light'], ['ar', 'dark']]) { await look(coach, lang, theme); await shot(coach, `coach-client-${lang}-${theme}`); }
  expect(wide).toEqual({}); noErrors(coach); noErrors(client); await a.close(); await b.close();
});
