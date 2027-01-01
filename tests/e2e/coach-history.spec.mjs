import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

// 200 days of made-up training: Sunday, Tuesday and Thursday, with the bench stuck at 80 kg, the squat climbing and every other Thursday missed, the latest one first, so it is at least half on any day of the week
const train = (page) => page.evaluate(() => {
  const t = todayS(); S.start = addD(sunOf(t), -7 * 30); S.end = addD(t, 60); const k = Object.keys(T).find((x) => ['upper', 'full'].includes(T[x].k)); S.map = { 0: k, 1: 'rest', 2: k, 3: 'rest', 4: k, 5: 'rest', 6: 'rest' }; if (S.custom) S.custom.maps = [];
  for (let i = 205; i >= 1; i--) { const d = addD(t, -i), w = 205 - i; S.wdata[d] = { rec: 60, hrv: i < 14 ? 45 : 62, rhr: 52, sleep: { dur: 7.4, perf: 85 } }; if (i % 3 === 0) S.body[d] = { weight: 84 - w * 0.02 };
    if (![0, 2, 4].includes(dow(d)) || (dow(d) === 4 && Math.floor((i - 1) / 7) % 2 === 0)) continue;
    S.logs[d] = { s0: { ex: 'bbBench', sets: [{ w: String(Math.min(80, 60 + w / 5)), r: '6', d: 1 }] }, s1: { ex: 'bbSquat', sets: [{ w: String(80 + w / 4), r: '5', d: 1 }] } }; S.done[d] = { t: 1 }; }
  save(); rerender();
});
async function pair(browser, pick) {
  const a = await browser.newContext(), b = await browser.newContext(), coach = await a.newPage(), client = await b.newPage(); await openApp(coach); await openApp(client); await train(client);
  const url = await coach.evaluate(async () => (await cmNewClient('Omar')).url); await client.evaluate((h) => cmTake(h), url.slice(url.indexOf('#')));
  await expect(client.locator('#panel [data-a="chspan"][data-v="w6"]')).toHaveAttribute('aria-checked', 'true'); // the shortest one until they say otherwise
  if (pick) await client.click(`#panel [data-a="chspan"][data-v="${pick}"]`);
  await client.click('#panel [data-a="cmjoin"]'); await expect(client.locator('#panel')).toContainText('You’re connected'); await client.evaluate(() => closeSheet()); await client.waitForFunction(() => S.coachLink.lastPush > 0 && !S.coachLink.histDue);
  await coach.evaluate(async () => { await cmRefresh(true); cpOpen('clients', { v: 'client', id: cmClients()[0].id }); });
  return { a, b, coach, client };
}
// what the coach's phone was given, straight from the server's box
const got = (coach) => coach.evaluate(async () => { const c = cmClients()[0], j = await cmApi('GET', 'id=' + c.id + '&box=hist', c.tok), h = await openState(j.enc, await cmKey(c.key)), d = (await openState((await cmApi('GET', 'id=' + c.id + '&box=data', c.tok)).enc, await cmKey(c.key))); const all = [...h.s, ...(h.rec || []), ...(h.wt || [])].map((x) => x[0]).concat(h.p).sort(); return { first: all[0], last: all[all.length - 1], n: h.s.length, rec: !!h.rec, snap: [...d.snap.sessions.map((s) => s.d), ...d.snap.rec.map((x) => x[0]), ...d.snap.wt.map((x) => x[0]), ...d.snap.lifts.flatMap((x) => x.pts.map((q) => q[0]))].sort() }; });

test('only the period the client picks leaves their phone, and they can change it', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser, 'm3'), day = (n) => client.evaluate((n) => addD(todayS(), -n), n);
  let g = await got(coach); expect(g.first >= await day(90)).toBe(true); expect(g.snap[0] >= await day(90)).toBe(true); expect(g.n).toBeGreaterThan(25);
  // the coach's phone saves no history
  await coach.evaluate(() => save()); expect(await coach.evaluate((d) => JSON.stringify(localStorage).includes(d), g.first)).toBe(false);
  // everything
  await client.evaluate(() => cpOpen('me')); await client.click('.cxmore summary'); await client.click('[data-a="chopen"]'); await client.click('#panel [data-a="chspan"][data-v="all"]'); await client.click('#panel [data-a="chsave"]');
  await expect(client.locator('#toast')).toContainText('view is updated'); g = await got(coach); expect(g.first <= await day(200)).toBe(true);
  // a stretch in the past: nothing before, nothing after, in the history or in the regular update
  await client.click('[data-a="chopen"]'); await client.click('#panel [data-a="chspan"][data-v="dates"]'); await client.fill('#panel [data-f="a"]', await day(120)); await client.fill('#panel [data-f="b"]', await day(20)); await client.locator('#panel [data-f="b"]').blur();
  await expect(client.locator('#panel')).toContainText('can’t be taken back'); await client.click('#panel [data-a="chsave"]'); await client.waitForFunction(() => !S.coachLink.histDue);
  g = await got(coach); expect(g.first >= await day(120) && g.last <= await day(20)).toBe(true); expect(g.snap.every((d) => d <= g.last || d <= '9')).toBe(true); expect(g.snap[g.snap.length - 1] <= await day(20)).toBe(true);
  await coach.evaluate(() => cmRefresh(true)); await coach.waitForFunction((d) => { const m = CH[cmClients()[0].id]; return m && m.h && m.h.b === d; }, await day(20));
  // turning WHOOP off takes it out at once
  await client.click('[data-a="cmsh2"][data-v="whoop"]'); await client.waitForFunction(() => !S.coachLink.histDue); expect((await got(coach)).rec).toBe(false);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('the coach sees progress over time, and what to act on', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser, 'all');
  await expect(coach.locator('#view')).toContainText('Barbell bench press: no new best in', { timeout: 10_000 });
  await coach.click('[data-a="chprog"]'); await expect(coach.locator('.chshared')).toContainText('Full history');
  await expect(coach.locator('#view')).toContainText('Misses most Thursdays'); await expect(coach.locator('#view')).toContainText('HRV is 27% below normal');
  await coach.click('[data-a="chr"][data-v="w6"]'); const box = coach.locator('.cxgrid .stat').first(); await expect(box).toContainText('Sessions done'); await expect(box).toContainText('8'); // about 83%
  await coach.click('[data-a="chr"][data-v="all"]'); await coach.click('[data-a="chtab"][data-v="lifts"]'); await coach.locator('[data-a="chlift"]', { hasText: 'squat' }).click(); await expect(coach.locator('.chlift.open')).toContainText('Start'); await expect(coach.locator('.chlift.open .achart')).toHaveCount(1);
  await coach.click('[data-a="chtab"][data-v="body"]'); await expect(coach.locator('#view')).toContainText('A week');
  await coach.click('[data-a="chtab"][data-v="log"]'); await expect(coach.locator('.chmiss').first()).toContainText('Missed'); await coach.click('[data-a="chmore"]'); expect(await coach.locator('.cxsess').count()).toBeGreaterThan(40);
  await coach.click('.backlink'); await expect(coach.locator('[data-a="chprog"]')).toBeVisible();
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('a client who joined before periods keeps today’s sharing until they choose, and thin data says so', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser);
  // as an older version left it: no period, no history box
  await client.evaluate(async () => { delete S.coachLink.span; delete S.coachLink.histDue; S.coachLink.histTry = 0; save(); await cmPush(true); await chPush(true); cpOpen('me'); });
  await expect(client.locator('#view')).toContainText('Your coach sees about 6 weeks now'); expect(await client.evaluate(() => { const d = cmClientData(); return [d.span, d.snap.sessions.every((s) => s.d >= addD(todayS(), -41)), d.adh14.of > 0]; })).toEqual([null, true, true]);
  await coach.evaluate(() => { const c = cmClients()[0]; delete CH[c.id]; c.histAt = 0; cpGo({ v: 'prog', id: c.id }); }); await expect(coach.locator('.chshared')).toContainText('6 weeks');
  const say = await coach.evaluate(() => { const t = todayS(), h = chClean({ s: [[addD(t, -3), 'A', 1, 50, 0, [['bbBench', [[60, 8]]]]]], p: [addD(t, -3)] }), o = chStats(h, addD(t, -30), t); return [chFind(h, o, 'muscle').length, o.str, o.lifts[0].pc == null, o.mus == null]; }); expect(say).toEqual([0, null, true, true]);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});
