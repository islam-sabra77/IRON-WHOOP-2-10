import { test, expect } from '@playwright/test';
import { openApp, liftingDay, openDay, noErrors } from './helpers.mjs';

// a coach with one client who trains at home and has a sore knee, and an empty session open
async function session(page, ans = {}) {
  await openApp(page);
  await page.evaluate((ans) => {
    const c = { id: 'a'.repeat(24), tok: 'x', key: 'k', label: 'Omar', created: Date.now(), joined: true, data: { v: 1, at: Date.now(), name: 'Omar', ans: Object.assign({ name: 'Omar', goal: 'muscle', exp: 2, days: [0, 2, 4], len: 60, equip: 'home', inj: ['kn'] }, ans) } };
    S.coachClients = [c]; cmApi = async () => { throw new Error('off'); }; save(); UI.cm = { cid: c.id, pkg: bxBlank(c) }; const k = bxAddSession(UI.cm.pkg); // eslint-disable-line
    for (let i = 0; i < 7; i++) UI.cm.pkg.plan.map[i] = k; UI.cp = [{ v: 'home' }, { v: 'build', id: c.id }, { v: 'sess', id: c.id, k }]; UI.tab = 'coaching'; rerender();
  }, ans);
  await page.click('[data-a="bxpick"][data-p="s"]');
}

test('a coach finds every move: by words, by equipment, and the ones that do not fit are one tap away', async ({ page }) => {
  await session(page);
  await page.fill('#panel [data-in="bxq"]', 'Barbell');
  // a home client without a barbell: nothing silently missing
  await expect(page.locator('#bxlist .bxcount')).toContainText('that don’t fit');
  await page.click('#bxlist [data-a="bxfit"]');
  await expect(page.locator('#panel [data-in="bxq"]')).toHaveValue('Barbell');
  await expect(page.locator('#panel .tgl')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('#bxlist .bxp')).toHaveCount(60);
  await expect(page.locator('#bxlist .bxp').first()).toContainText('Barbell');
  await page.click('#bxlist [data-a="bxmore"]'); await expect(page.locator('#bxlist .bxp')).toHaveCount(120);
  // no words, each part of the body and each kind of equipment: every move can be reached and tapped
  const r = await page.evaluate(() => {
    const rows = () => [...document.querySelectorAll('#bxlist .bxp')].map((x) => x.dataset.v), out = {}; UI.bxp.q = ''; UI.bxp.lim = 1e5; document.getElementById('bxlist').innerHTML = bxPickRows(); out.all = rows().length;
    const reach = (key, list) => { const s = new Set(); list.forEach((v) => { Object.assign(UI.bxp, { g: 'all', eq: '', [key]: v, lim: 1e5 }); document.getElementById('bxlist').innerHTML = bxPickRows(); rows().forEach((id) => s.add(E[id].n + MV_KIT[id])); }); return s.size; };
    out.parts = reach('g', LIB_PARTS.map((x) => x[0]).slice(1)); out.kits = reach('eq', LIB_EQG.map((x) => x[0]).slice(1)); out.want = EXDB_COUNT; Object.assign(UI.bxp, { g: 'all', eq: '', lim: 0 }); bxPickSheet(); return out;
  });
  expect(r.want).toBeGreaterThan(1200); expect(r).toEqual({ all: r.want, parts: r.want, kits: r.want, want: r.want });
  // the two rows of filters work together and stay where they were
  await page.locator('#panel .cxscroll.kit [data-v="kb"]').click(); await page.locator('#panel .cxscroll [data-a="bxpg"][data-v="power"]').click();
  await expect(page.locator('#panel .cxscroll.kit .on')).toHaveText('Kettlebell');
  await expect(page.locator('#bxlist .bxp').first()).toContainText('Kettlebell');
  noErrors(page);
});

test('a lift, a cardio move, a jump, a core move, a stretch and a warm-up drill all train like the rest', async ({ page }) => {
  await session(page, { equip: 'gym', inj: [] });
  const ids = [];
  for (const q of ['landmine squat', 'ski erg', 'kettlebell snatch', 'dead bug', 'butterfly stretch', 'walking knee hug']) { await page.fill('#panel [data-in="bxq"]', q); const b = page.locator('#bxlist .bxp').first(); ids.push(await b.getAttribute('data-v')); await b.locator('.lkadd').click(); }
  expect(new Set(ids).size).toBe(6); await expect(page.locator('.bxok')).toContainText('Add 6'); await page.click('.bxok');
  await expect(page.locator('.bxex')).toHaveCount(6);
  // what the client gets, put in place the way their app does it
  const got = await page.evaluate(() => { const p = clone(UI.cm.pkg); bxTidy(p); const k = cmCheckPlan(p); UI.cm = null; cmUse(k); applyProfile(); S.prefs.fold = false; UI.date = todayS(); UI.tab = 'train'; rerender(); return blocksFor(todayS()).flatMap((b) => b.items.map((it) => [it.ex, it.rx.sets > 0, E[it.ex].t ? +it.rx.reps >= 5 : /\d/.test(String(it.rx.reps)), !!ytId(it.ex)])); });
  expect(got).toEqual(ids.map((id) => [id, true, true, true]));
  for (const id of ids) await expect(page.locator(`#view [data-a="demo"][data-e="${id}"]`).first()).toBeVisible();
  // a timed one has its timer, and each has a video
  await expect(page.locator('#view button[data-a="tset"]').first()).toBeVisible();
  for (const id of ids) { await page.evaluate((id) => { UI.pl = { ex: id }; drawPlayer(); }, id); await expect(page.locator('#panel iframe')).toHaveAttribute('src', /[\w-]{11}/); }
  noErrors(page);
});

test('your own Add a move, the Plan Builder and the search find the same library', async ({ page }) => {
  await openApp(page); const d = await liftingDay(page); await openDay(page, d);
  await page.click('.daytools [data-a="mvopen"]'); await page.fill('#mvq', 'kettlebell'); await expect(page.locator('#mvq')).toBeFocused();
  await page.click('#mvlist [data-a="mvmore"]'); expect(await page.locator('#mvlist .mvrow').count()).toBeGreaterThan(60);
  await page.locator('#panel .cxscroll.kit [data-v="band"]').click(); await expect(page.locator('#mvlist')).not.toContainText('Kettlebell swing');
  await page.evaluate(() => { closeSheet(); searchSheet(''); }); await page.fill('#srq', 'landmine'); await expect(page.locator('#srlist .sr [data-a="demo"]')).toHaveCount(12);
  await page.click('#srlist [data-a="srmore"]'); expect(await page.locator('#srlist .sr [data-a="demo"]').count()).toBeGreaterThan(20);
  noErrors(page);
});

test('in Arabic the names, the filters and the search are Arabic', async ({ page }) => {
  await session(page, { equip: 'gym', inj: [] });
  await page.evaluate(() => { prefs().lang = 'ar'; applyDisplay(); bxPickSheet(); });
  await page.fill('#panel [data-in="bxq"]', 'بار');
  expect(await page.locator('#bxlist .bxp').count()).toBe(60);
  for (const t of await page.locator('#bxlist .bxp').allTextContents()) expect(t).not.toMatch(/[A-Za-z]{4}/);
  for (const t of await page.locator('#panel .cxscroll button').allTextContents()) expect(t).toMatch(/[\u0600-\u06FF]/);
  noErrors(page);
});

// A phone app can be older than the website: a plan, a swap or a log from there may hold a move it doesn't have
test('a move this copy does not know yet keeps its place, and every screen still opens', async ({ page }) => {
  await openApp(page);
  const d = await liftingDay(page);
  const sets = await page.evaluate((d) => {
    const C = { tpls: clone(T), mob: {}, wu: {}, rot: {} };
    for (const t of Object.values(C.tpls)) { if (t.blocks && t.blocks.length) t.blocks.at(-1).i[0][0] = 'zzNewMove'; if (t.core && t.core.length) t.core[0][0] = 'zzNewCore'; }
    S.custom = C; S.swapsAll.bbRow = 'zzNewSwap'; S.logs[d] = { s9: { ex: 'zzNewMove', sets: [{ w: '60', r: '5', d: 1 }] } }; save();
    return JSON.stringify(S.logs[d]);
  }, d);
  await page.reload(); await page.waitForFunction(() => typeof newerMoves === 'function' && UI.tab);
  for (const tab of ['train', 'plan', 'home', 'build', 'progress', 'goals', 'more']) {
    const t = await page.evaluate(({ tab, d }) => { S.prefs.fold = false; UI.date = d; UI.tab = tab; rerender(); return document.getElementById('view').textContent; }, { tab, d });
    expect(t.length, tab).toBeGreaterThan(20); expect(t, tab).not.toContain('zzNew'); if (tab === 'train') expect(t).toContain('A newer exercise');
  }
  // what came from the other device is still there to go back, and the library doesn't offer it
  expect(await page.evaluate((d) => [JSON.stringify(S.logs[d]), JSON.stringify(S.custom).includes('zzNewMove'), libFind('newer', 'all', '').filter((id) => /^zz/.test(id)).length], d)).toEqual([sets, true, 0]);
  noErrors(page);
});

test('a coach sees the demo and the how-to of a move, in the list and in the session, without adding or losing anything', async ({ page }) => {
  // the videos themselves are not loaded here: only where they come from, and that they start once
  let plays = 0; await page.route(/youtube-nocookie\.com/, (r) => { plays++; return r.fulfill({ contentType: 'text/html', body: '<p>video</p>' }); }); await page.route(/i\.ytimg\.com/, (r) => r.abort());
  await session(page, { equip: 'gym', inj: [] }); const panel = page.locator('#panel'), row = (id) => page.locator(`#bxlist .lkrow[data-v="${id}"]`);
  await page.evaluate(() => { S.vids = { bbBench: 'AAAAAAAAAAA' }; }); // the coach's own pick is not what the client gets
  await page.fill('#panel [data-in="bxq"]', 'barbell'); await row('bbBench').locator('.lkadd').click(); await expect(page.locator('.bxok')).toContainText('Add 1');
  const second = await page.locator('#bxlist .lkrow').nth(14).getAttribute('data-v'); await row(second).scrollIntoViewIfNeeded();
  await row(second).locator('.lkname').click(); await expect(row(second).locator('iframe')).toBeVisible();
  const want = await page.evaluate((id) => ({ cue: E[id].c, vid: YT[id] }), second);
  await expect(row(second).locator('.lkcue')).toHaveText(want.cue); await expect(row(second).locator('iframe')).toHaveAttribute('src', new RegExp(want.vid)); await expect(row(second).locator('.lkfoot a')).toHaveAttribute('href', `https://www.youtube.com/shorts/${want.vid}`);
  await expect(page.locator('.bxok')).toContainText('Add 1'); await expect(row(second).locator('.lkadd')).toHaveAttribute('aria-pressed', 'false'); // looking adds nothing
  await row(second).locator('.lkadd').click(); await expect(page.locator('.bxok')).toContainText('Add 2'); await expect(row(second).locator('iframe')).toBeVisible(); // adding doesn't close it
  // another one: a single demo at a time, and the tapped row stays in view
  const next = await page.locator('#bxlist .lkrow').nth(16).getAttribute('data-v'); await row(next).locator('.lkname').click(); await expect(page.locator('#bxlist iframe')).toHaveCount(1); await expect(row(next).locator('.lkname')).toBeInViewport();
  const y = await page.evaluate(() => document.getElementById('panel').scrollTop); expect(y).toBeGreaterThan(200);
  await row(next).locator('.lkname').click(); await expect(page.locator('#bxlist .lkopen')).toHaveCount(0); await expect(page.locator('#panel [data-in="bxq"]')).toHaveValue('barbell');
  // no connection: it says so, and the how-to is still there
  await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })); await row(next).locator('.lkname').click(); await expect(row(next)).toContainText('You’re offline'); await expect(row(next).locator('.lkcue')).not.toBeEmpty(); await expect(row(next).locator('iframe')).toHaveCount(0);
  await page.evaluate(() => { delete navigator.onLine; }); await page.click('.bxok');

  // in the session: the picture and the how-to are there as soon as an exercise is opened
  await page.locator('.bxexh').first().click(); const ex = page.locator('.bxex.open'); await expect(ex.locator('.lkstrip .lkcue')).toContainText(await page.evaluate(() => E.bbBench.c));
  await page.fill('.bxex.open [data-f="p.n"]', 'Pause on the chest'); await page.locator('.bxex.open [data-f="p.n"]').blur();
  const top = await ex.evaluate((e) => e.getBoundingClientRect().top), before = plays; await ex.locator('.lkthumb').click();
  await expect(ex.locator('iframe')).toHaveAttribute('src', new RegExp(await page.evaluate(() => YT.bbBench))); expect(Math.abs(await ex.evaluate((e) => e.getBoundingClientRect().top) - top)).toBeLessThan(2); await expect.poll(() => plays).toBe(before + 1);
  await page.waitForTimeout(600); await expect(ex.locator('iframe')).toBeVisible(); // the refresh after typing doesn't take the video away
  // changing a number keeps the space and the note, and no video starts over by itself
  const h = await ex.locator('.lkopen').evaluate((e) => e.offsetHeight); await ex.locator('button[data-a="bxadj"][data-f="p.s"]').last().click(); await expect(ex.locator('.lkstill')).toBeVisible(); expect(Math.abs(await ex.locator('.lkopen').evaluate((e) => e.offsetHeight) - h)).toBeLessThan(2); expect(plays).toBe(before + 1);
  await expect(ex.locator('[data-f="p.n"]')).toHaveValue('Pause on the chest'); await ex.locator('.lkstill').click(); await expect(ex.locator('iframe')).toBeVisible(); await ex.locator('[data-a="lkshut"]').click(); await expect(ex.locator('.lkstrip')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(E).filter((id) => id !== 'rampUp' && (!cueOf(E[id]).trim() || !/^[\w-]{11}$/.test(YT[id] || ''))))).toEqual([]); // every move has both
  noErrors(page);
});

test('the demo fits a small phone and reads right to left', async ({ page }) => {
  await page.route(/youtube-nocookie\.com/, (r) => r.fulfill({ contentType: 'text/html', body: '' })); await page.route(/i\.ytimg\.com/, (r) => r.abort()); await page.setViewportSize({ width: 320, height: 568 });
  await session(page, { equip: 'gym', inj: [] }); await page.evaluate(() => { prefs().lang = 'ar'; applyDisplay(); AR_DYN[E.bbBench.c] = 'اخفض البار إلى الصدر ثم ادفعه'; bxPickSheet(); });
  await page.fill('#panel [data-in="bxq"]', 'بنش'); const r = page.locator('#bxlist .lkrow[data-v="bbBench"]'); await r.locator('.lkname').click(); await expect(r.locator('.lkcue')).toHaveText('اخفض البار إلى الصدر ثم ادفعه'); await expect(r.locator('.lkfoot')).toContainText('افتح على يوتيوب');
  await expect(r.locator('.lkname')).toBeInViewport(); expect(await page.evaluate(() => { const p = document.getElementById('panel'); return p.scrollWidth <= p.clientWidth; })).toBe(true);
  expect(await r.locator('.lkadd').evaluate((e) => e.getBoundingClientRect().left < e.parentNode.querySelector('.lkname').getBoundingClientRect().left)).toBe(true); noErrors(page);
});
