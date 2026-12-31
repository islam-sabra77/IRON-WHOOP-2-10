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
  await coach.fill('#panel [data-in="bxq"]', 'dumbbell row'); await coach.locator('#panel .bxp').first().click();
  await expect(coach.locator('.bxok')).toContainText('Add 2');
  await coach.click('.bxok');
  await coach.locator('.bxexh').first().click();
  await coach.click('.bxex.open [data-a="bxadj"][data-f="p.s"][data-v="1"]');
  await coach.fill('.bxex.open input[data-f=\"p.r\"]', '5'); await coach.fill('.bxex.open input[data-f=\"p.w\"]', '80');
  await coach.fill('.bxex.open input[data-f=\"p.t\"]', '3110'); await coach.fill('.bxex.open input[data-f=\"p.n\"]', 'Shoulders down');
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
  await expect(client.locator('#view')).toContainText('tempo 3-1-1-0');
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
