import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

// A coach and a client who is already joined, without going through every invite screen.
async function pair(browser, who = {}) {
  const a = await browser.newContext(), b = await browser.newContext(), coach = await a.newPage(), client = await b.newPage();
  await openApp(coach); await openApp(client);
  const url = await coach.evaluate(async (n) => (await cmNewClient(n)).url, 'Omar');
  await client.evaluate((w) => { S.prof = Object.assign({}, S.prof || {}, { ans: Object.assign({}, (S.prof && S.prof.ans) || {}, w) }); save(); }, who);
  await client.evaluate((h) => cmTake(h), url.slice(url.indexOf('#')));
  await client.click('#panel [data-a="cmjoin"]'); await expect(client.locator('#panel')).toContainText('You’re connected'); await client.evaluate(() => closeSheet());
  await client.waitForFunction(() => S.coachLink.lastPush > 0);
  await coach.evaluate(async () => { await cmRefresh(true); cpOpen('clients', { v: 'client', id: cmClients()[0].id }); });
  return { a, b, coach, client };
}

test('a plan from scratch: sessions, numbers, a superset, and the client trains with them', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser);
  await expect(coach.locator('.cxhero')).toContainText('needs a first plan');
  await coach.click('.cxhero [data-a="bxopenb"]');
  await expect(coach.locator('#view')).toContainText('Start from scratch');
  await coach.click('[data-a="bxbegin"][data-v="blank"]');
  await expect(coach.locator('.cxweek .on')).toHaveCount(0);
  // nothing to send yet
  await coach.locator('.cxseg [data-v="send"]').click(); await expect(coach.locator('[data-a="bxsend"]')).toBeDisabled();
  await coach.locator('.cxseg [data-v="train"]').click();
  await coach.fill('input[data-f=\"co.n\"]', 'Strong base');
  // today's session
  const dow = await coach.evaluate(() => new Date().getDay());
  await coach.locator(`[data-a="bxday"][data-v="${dow}"]`).click();
  await coach.click('#panel [data-a="bxput"][data-v="+"]');
  await coach.fill('input[data-f=\"t.n\"]', 'Push day');
  await coach.click('[data-a="bxpick"][data-p="s"]');
  await coach.fill('#panel [data-in="bxq"]', 'barbell bench press'); await coach.locator('#panel [data-a="bxadd"][data-v="bbBench"]').click();
  await coach.fill('#panel [data-in="bxq"]', 'dumbbell row'); await coach.locator('#panel .lkadd').first().click();
  await expect(coach.locator('.bxok')).toContainText('Add 2');
  await coach.click('.bxok');
  await coach.locator('.bxexh').first().click();
  await coach.click('.bxex.open [data-a="bxadj"][data-f="p.s"][data-v="1"]');
  await coach.fill('.bxex.open input[data-f=\"p.r\"]', '5'); await coach.fill('.bxex.open input[data-f=\"p.w\"]', '80');
  await coach.click('.bxex.open [data-a="bxtempo"]'); await coach.fill('#panel input[data-f=\"p.t\"]', '3110'); await coach.locator('#panel input[data-f=\"p.t\"]').blur();
  await expect(coach.locator('#bxtp .tempo')).toContainText('Pause 1 s'); await coach.click('#panel [data-a="close"]');
  await coach.fill('.bxex.open input[data-f=\"p.n\"]', 'Shoulders down');
  await coach.locator('.bxex.open input[data-f=\"p.n\"]').blur();
  await coach.click('.bxex.open [data-a="bxtog"][data-f="p.v"]');
  await coach.click('.bxex.open [data-a="bxlink"]');
  await expect(coach.locator('.bxss .bxex')).toHaveCount(2);
  const item = await coach.evaluate(() => UI.cm.pkg.plan.tpls[cpAt().k].blocks[0].i[0]);
  expect(item[0]).toBe('bbBench'); expect(item[3]).toMatchObject({ s: 5, r: '5', w: 80, t: '3-1-1-0', n: 'Shoulders down', v: 1 });
  // the draft survives a restart
  await coach.reload(); await coach.evaluate(() => { UI.tab = 'coaching'; bxOpen(cmClients()[0].id); });
  await expect(coach.locator('input[data-f=\"co.n\"]')).toHaveValue('Strong base');
  await expect(coach.locator('#view')).toContainText('Push day');
  await coach.locator('.cxseg [data-v="send"]').click();
  await coach.click('[data-a="bxtog"][data-f="save"]'); await coach.click('[data-a="bxsend"]');
  await expect(coach.locator('#toast')).toContainText('Plan sent');
  expect(await coach.evaluate(() => [S.coachTpls.length, localStorage.getItem('iron-coach-draft')])).toEqual([1, null]);

  await client.evaluate(() => cmPull()); await client.evaluate(() => cpOpen('me'));
  await client.click('.cxhero [data-a="cmplan"]');
  await expect(client.locator('#panel')).toContainText('Push day');
  await Promise.all([client.waitForEvent('load'), client.click('#panel [data-a="cmapply"]')]);
  await client.evaluate(() => { S.prefs.fold = false; UI.date = todayS(); UI.tab = 'train'; rerender(); });
  const rx = await client.evaluate(() => { const it = blocksFor(todayS())[0].items; return { n: it.length, ex: it[0].ex, sets: it[0].rx.sets, reps: it[0].rx.reps, w: suggest(it[0], todayS()).w, on: coOn(todayS()) }; });
  expect(rx).toEqual({ n: 2, ex: 'bbBench', sets: 5, reps: '5', w: 80, on: true });
  await expect(client.locator('#view')).toContainText('Shoulders down');
  await expect(client.locator('#view .tempo').first()).toHaveAttribute('aria-label', /lower 3 seconds, pause 1 second, press 1 second/i);
  await expect(client.locator('.cxask').first()).toContainText('Your coach wants to see this');
  // a saved plan starts the next client's plan
  await coach.evaluate(async () => { const c = await cmNewClient('Lina'); c.joined = true; bxOpen(c.id); });
  await coach.click('[data-a="bxsaved"]'); await coach.click('#panel [data-a="bxbegin"]');
  await expect(coach.locator('input[data-f=\"co.n\"]')).toHaveValue('Strong base');
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('a plan changes nothing before today, and logged sessions keep their names', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS(); S.start = addD(t, -28); save();
    const past = [...Array(20)].map((_, i) => addD(t, -i - 1)), before = past.map((d) => tplOf(d));
    const c = { id: 'x', data: null }, b = bxBlank(c); const k = bxAddSession(b); b.plan.tpls[k].blocks = [{ i: [['bbBench', 'main', 0, { s: 4, r: '6-8', i: 2, q: 150 }]] }]; for (let i = 0; i < 7; i++) b.plan.map[i] = k;
    b.plan.co.weeks = 40; cmUse(cmCheckPlan(Object.assign({ v: 1 }, b))); applyProfile();
    return { same: past.every((d, i) => tplOf(d) === before[i]), today: T[tplOf(t)].n, end: S.end >= addD(t, 7 * 38) };
  });
  expect(r).toEqual({ same: true, today: 'Session A', end: true });
  noErrors(page);
});

test('weeks move on by themselves: reps, an easy week, and easing off on a low recovery day', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const t = todayS(), b = bxBlank({ id: 'x' }), k = bxAddSession(b); b.plan.tpls[k].blocks = [{ i: [['bbBench', 'main', 0, { s: 4, r: '6-8', i: 1, q: 150 }]] }, { i: [['dbRow', 'acc', 0, { s: 3, r: '10-12', i: 2, q: 60 }]] }].filter((x) => E[x.i[0][0]]); for (let i = 0; i < 7; i++) b.plan.map[i] = k;
    Object.assign(b.plan.co, { weeks: 8, prog: 'reps', deload: 4, auto: 1 }); cmUse(cmCheckPlan(Object.assign({ v: 1 }, b))); applyProfile();
    const w = (n) => { const d = addD(sunOf(S.prof.plan.co.from), n * 7 + 6); PHC = {}; return blocksFor(d)[0].items[0].rx; };
    const g = (x) => [x.sets, x.reps, x.rir]; const out = [w(0), w(1), w(3), w(4)].map(g);
    const d = addD(sunOf(S.prof.plan.co.from), 13); S.ready[d] = 'y'; out.push(blocksFor(d).map((x) => g(x.items[0].rx))); return out;
  });
  expect(r.slice(0, 4)).toEqual([[4, '6-8', '1'], [4, '7-9', '1'], [2, '6-8', '3'], [4, '6-8', '1']]);
  expect(r[4][0]).toEqual([4, '7-9', '2']); if (r[4][1]) expect(r[4][1][0]).toBe(2);
  noErrors(page);
});

// A short clip made in the page itself, so no real person is in the tests.
const clip = (page, secs) => page.evaluate(async (secs) => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 568; const x = c.getContext('2d'), rec = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm;codecs=vp8' }), parts = []; rec.ondataavailable = (e) => parts.push(e.data);
  rec.start(); const t0 = Date.now(); while (Date.now() - t0 < secs * 1000) { const t = (Date.now() - t0) / 1000; x.fillStyle = '#191A4A'; x.fillRect(0, 0, 320, 568); x.fillStyle = '#FF6A13'; x.fillRect(110, 200 + 120 * Math.sin(t * 3), 100, 100); await new Promise((r) => setTimeout(r, 40)); }
  await new Promise((r) => { rec.onstop = r; rec.stop(); }); const u = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; u.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s);
}, secs);

test('a client sends a movement video, the coach answers on a moment of it, and it can be deleted', async ({ browser, browserName }) => {
  test.skip(browserName === 'webkit', 'the Linux build of WebKit can’t record; the shrink step is checked on the simulated iPhone');
  const { a, b, coach, client } = await pair(browser, { age: 30 });
  await client.evaluate(async () => { await cmPull(); cpOpen('me'); });
  await client.click('#view [data-a="cvnew"]');
  await expect(client.locator('#panel [data-a="cvagree"]')).toBeDisabled();
  await client.click('#panel [data-a="cvok"]'); await client.click('#panel [data-a="cvagree"]');
  await client.selectOption('#panel [data-in="cvex"]', 'other'); await client.fill('#panel [data-in="cvnote"]', 'Is my back straight?');
  const bytes = Buffer.from(await clip(client, 2), 'base64');
  const sent = []; client.on('request', (q) => { if (q.url().includes('/api/coachvideo')) sent.push(q.postData() || ''); });
  const [ch] = await Promise.all([client.waitForEvent('filechooser'), client.click('#panel [data-a="cvpick"]')]);
  await ch.setFiles({ name: 'squat.webm', mimeType: 'video/webm', buffer: bytes });
  await expect(client.locator('#toast')).toContainText('Sent to your coach', { timeout: 30_000 });
  await expect(client.locator('.cxvid')).toHaveCount(1);
  expect(sent.join('')).not.toContain('GkXfo'); // never the plain video (every WebM file starts with these letters)

  await coach.evaluate(() => cmRefresh(true)); await coach.evaluate(() => cpDraw());
  await expect(coach.locator('.cxhero')).toContainText('Omar sent a video');
  await coach.click('.cxhero [data-a="cvopen"]');
  await expect(coach.locator('#panel')).toContainText('Is my back straight?');
  await expect.poll(() => coach.evaluate(() => { const v = document.querySelector('#cvbox video'); return !!v && v.readyState >= 2 && v.videoWidth; }), { timeout: 15_000 }).toBe(320);
  await coach.click('#panel [data-a="cvspeed"][data-v="0.5"]'); expect(await coach.evaluate(() => document.querySelector('#cvbox video').playbackRate)).toBe(0.5);
  await coach.fill('#cvnt', 'Brace before you go down'); await coach.click('[data-a="cvnadd"]');
  await coach.click('#panel [data-a="cvreply"]'); await expect(coach.locator('#toast')).toContainText('Answer sent');

  await client.evaluate(async () => { await cmPull(); UI.tab = 'home'; rerender(); });
  await client.click('.cmcard [data-a="cvsee"]');
  await expect(client.locator('#panel')).toContainText('Brace before you go down');
  await client.click('#panel [data-a="cvdel"]'); await expect(client.locator('#toast')).toContainText('Video deleted');
  await client.waitForFunction(() => !S.coachLink.vids.length);
  await expect.poll(async () => { await coach.evaluate(() => cmRefresh(true)); return coach.evaluate(() => cvOf(cmClients()[0]).length); }).toBe(0);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('a video for every move: they go out while the client trains, and the coach goes through them in a row', async ({ browser, browserName }) => {
  test.skip(browserName === 'webkit', 'the Linux build of WebKit can’t record; the shrink step is checked on the simulated iPhone');
  const { a, b, coach, client } = await pair(browser, { age: 30 }), moves = ['bbBench', 'bbSquat', 'dbRow'];
  const file = { name: 'move.webm', mimeType: 'video/webm', buffer: Buffer.from(await clip(client, 1), 'base64') };
  await client.evaluate(async () => { await cmPull(); S.coachLink.vok = 1; save(); cpOpen('me'); });
  let down = true; await client.route('**/api/coachvideo**', (r) => (down ? r.abort() : r.continue())); // no signal at first
  for (const m of moves) { await client.evaluate((m) => { cvNewSheet('other'); UI.cv.ex = m; const s = document.querySelector('[data-in="cvex"]'); s.add(new Option(m, m)); s.value = m; }, m); const [ch] = await Promise.all([client.waitForEvent('filechooser'), client.click('#panel [data-a="cvpick"]')]); await ch.setFiles(file); await expect(client.locator('#sheet')).toHaveClass(/hide/); }
  await expect(client.locator('#cvpill')).toContainText('Sending 3 videos');
  // IRON is closed halfway and opened again: nothing is lost
  await client.reload(); await client.evaluate(() => { cvResume(); }); await expect(client.locator('#cvpill')).toContainText('Sending 3 videos'); down = false;
  await client.waitForFunction(() => (S.coachLink.vids || []).length === 3 && !CVQ.l.length, null, { timeout: 60_000 }); await expect(client.locator('#cvpill')).toHaveCount(0);
  expect(await client.evaluate(() => cvDb((o) => o.count()))).toBe(0); await client.evaluate(() => cmPush(true));

  await coach.evaluate(async () => { await cmRefresh(true); cpDraw(); }); await expect(coach.locator('.cxhero')).toContainText('Omar sent 3 videos'); await coach.click('.cxhero [data-a="cvopen"]');
  await expect(coach.locator('#panel')).toContainText('Barbell bench press'); await expect(coach.locator('#panel')).toContainText('2 more to watch'); await coach.click('#panel [data-a="cvgood"]');
  await expect(coach.locator('#panel')).toContainText('Barbell back squat'); await expect.poll(() => coach.evaluate(() => { const v = document.querySelector('#cvbox video'); return !!v && v.readyState >= 2; }), { timeout: 15_000 }).toBe(true);
  await coach.fill('#cvnt', 'Sit back more'); await coach.click('#panel [data-a="cvnadd"]'); await coach.click('#panel [data-a="cvreply"]');
  await expect(coach.locator('#panel')).toContainText('row'); await expect(coach.locator('#panel [data-a="cvnext"]')).toHaveCount(0); await coach.click('#panel [data-a="cvgood"]'); await expect(coach.locator('#sheet')).toHaveClass(/hide/);
  await expect(coach.locator('#toast')).toContainText('Answer sent'); await client.evaluate(() => cmPull());
  expect(await client.evaluate((m) => m.map((e) => { const v = S.coachLink.vids.find((x) => x.ex === e); return [v.r.ok, v.r.n.length]; }), moves)).toEqual([[1, 0], [0, 1], [1, 0]]);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('a month of a video per move fits, and both sides hear when storage is full', async ({ browser }) => {
  const { a, b, coach, client } = await pair(browser, { age: 30 });
  const size = await client.evaluate(async () => { const th = 'data:image/jpeg;base64,' + 'A'.repeat(8900), L = S.coachLink, ex = Object.keys(E); L.vids = cvPics(Array.from({ length: 150 }, (_, i) => ({ id: i.toString(16).padStart(24, '0'), n: 2, ex: ex[i % 40], note: 'Is this deep enough on the last rep?', at: Date.now() - Math.floor(i / 7) * 1.4 * 864e5 - (i % 7) * 6e4, s: 30, th }))); L.vfull = cvMonth(); save(); await cmPush(true); return JSON.stringify(cmClientData()).length; });
  expect(size).toBeLessThan(200_000);
  await client.evaluate(() => cpOpen('me')); await expect(client.locator('#view')).toContainText('Videos are full for this month');
  // switched off for this client later: nothing new, but what was sent stays in view
  await client.evaluate(() => { S.coachLink.video = 'off'; cpDraw(); }); await expect(client.locator('#view [data-a="cvnew"]')).toHaveCount(0); await expect(client.locator('.cxvid').first()).toBeVisible(); await client.evaluate(() => { S.coachLink.video = 'on'; });
  await coach.evaluate(async () => { await cmRefresh(true); cpOpen('clients', { v: 'client', id: cmClients()[0].id }); }); await expect(coach.locator('#view')).toContainText('can’t send videos until'); await expect(coach.locator('.cxhero')).toContainText('Omar sent 150 videos');
  expect(await coach.locator('.cxday').count()).toBeGreaterThan(15); await coach.locator('.cxday summary').first().click(); await expect(coach.locator('.cxday[open] .cxvid').first()).toBeVisible();
  // one switch asks for every move in a session
  await coach.evaluate(() => { const c = cmClients()[0], b = bxBlank(c), k = bxAddSession(b); b.plan.tpls[k].blocks = [{ i: [['bbBench', 'main', 0, { s: 4, r: '6-8', i: 1, q: 150 }]] }, { i: [['bbSquat', 'main', 0]] }]; UI.cm = { cid: c.id, pkg: b }; cpGo({ v: 'sess', id: c.id, k }); });
  const asked = () => coach.evaluate(() => bxMoves(bxT()).map((x) => (bxNums(x).v ? 1 : 0)));
  await coach.click('[data-a="bxvall"]'); expect(await asked()).toEqual([1, 1]); await coach.click('[data-a="bxvall"]'); expect(await asked()).toEqual([0, 0]);
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});

test('people under 18 are not offered videos', async ({ browser }) => {
  const { a, b, client } = await pair(browser, { age: 16 });
  await client.evaluate(async () => { await cmPull(); cpOpen('me'); });
  await expect(client.locator('[data-a="cvnew"]')).toHaveCount(0);
  await client.evaluate(() => cvNewSheet()); await expect(client.locator('#toast')).toContainText('18 and over');
  await a.close(); await b.close();
});

test('clients can’t start their own plan here, and the page works in Arabic', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { S.prefs.lang = 'ar'; save(); applyDisplay(); cpOpen('me'); });
  await expect(page.locator('#view')).toContainText('مدربي');
  await expect(page.locator('[data-a="bxopenb"]')).toHaveCount(0);
  await page.click('[data-a="cprole"][data-v="clients"]'); await expect(page.locator('.cxhero')).toContainText('أضف أول عميل');
  noErrors(page);
});
