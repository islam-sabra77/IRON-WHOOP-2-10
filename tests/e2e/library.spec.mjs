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
  for (const q of ['landmine squat', 'ski erg', 'kettlebell snatch', 'dead bug', 'butterfly stretch', 'walking knee hug']) { await page.fill('#panel [data-in="bxq"]', q); const b = page.locator('#bxlist .bxp').first(); ids.push(await b.getAttribute('data-v')); await b.click(); }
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
