import { test, expect } from '@playwright/test';
import { localPhone } from './helpers.mjs';

// The picture that plays while a plan is built. Automated browsers skip it, unless ?intro=1.
const toReview = async (page, url = '/index.html?intro=1', set = {}) => {
  await localPhone(page);
  await page.addInitScript(() => { try { sessionStorage.setItem('iron-intro', '1'); } catch (e) { /* none */ } });
  await page.goto(url);
  await expect(page.locator('#onb')).toBeVisible();
  await page.click('#onb [data-a="obstart"]');
  await page.evaluate((x) => { Object.assign(UI.ob.a, { name: 'Omar', age: '34', weight: '82', supps: 'empty', habits: 'empty' }, x); UI.ob.step = OB_STEPS.indexOf('review'); drawOb(); }, set);
};
const aiPlan = (req) => ({ summary: 'Built around you.',
  sessions: req.draft.map((d) => ({ key: d.key, name: d.name + ' (AI)', focus: d.focus, why: 'Fits your week.', blocks: d.blocks.map((b) => ({ items: b.map(([id, role]) => ({ id, role })) })), core: [req.core[0][0]], cardio: { method: 'Bike', zone: 'z2' } })),
  nutrition: { mode: 'targets', train: req.targets.train, rest: req.targets.rest, meals: { b: [], l: [], d: [], s: [] }, tips: [], why: '' }, habits: [] });
const watch = (page) => { const errors = []; page.on('pageerror', (e) => errors.push(e.message)); return errors; };

test('building the standard plan plays the picture with the person’s own week, then opens Home', async ({ page }) => {
  const errors = watch(page);
  await toReview(page);
  await page.click('#onb [data-a="obfinish"]');
  await expect(page.locator('#intro.pb .pb-week')).toBeVisible();
  await expect(page.locator('#intro .pb-h')).toHaveText('It’s go time.');
  // training days Sun, Mon, Wed, Thu; long cardio on Saturday; the rest off
  expect(await page.locator('#intro .pb-d').evaluateAll((l) => l.map((x) => (x.classList.contains('off') ? 0 : x.querySelector('.lg') ? 'long' : 1)))).toEqual([1, 1, 0, 1, 1, 0, 'long']);
  expect(await page.evaluate(() => !!(S.prof && S.prof.plan))).toBe(true); // saved before it plays
  await expect(page.locator('#intro')).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator('#view .hg-hero')).toBeVisible();
  // it plays once: opening the app again goes straight in
  await page.reload();
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a tap skips it, and Arabic runs right to left', async ({ page }) => {
  const errors = watch(page);
  await toReview(page);
  await page.evaluate(() => { S.prefs.lang = 'ar'; save(); prefs(); });
  await page.click('#onb [data-a="obfinish"]');
  await expect(page.locator('#intro.pb .pb-in')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#intro .pb-h')).toHaveText('يلا نبدأ.');
  await page.waitForFunction(() => document.getElementById('intro') && typeof window.__S === 'function');
  // the tap itself ends it, at once; how fast the test machine got here doesn't matter
  expect(await page.evaluate(() => { const el = document.getElementById('intro'); if (!el) return true; el.click(); return !!el.dataset.out; })).toBe(true);
  await expect(page.locator('#intro')).toHaveCount(0, { timeout: 5000 });
  expect(errors).toEqual([]);
});

test('reduced motion shows the finished picture, still and shorter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toReview(page);
  await page.click('#onb [data-a="obfinish"]');
  await expect(page.locator('#intro.pb .pb-h')).toBeVisible();
  const r = await page.evaluate(() => ({ moving: document.getAnimations().filter((a) => a.effect.target && a.effect.target.closest('#intro .pb-in')).length, head: getComputedStyle(document.querySelector('#intro .pb-h')).opacity }));
  expect(r).toEqual({ moving: 0, head: '1' });
  // it covers the start of the app, so a slow machine keeps it longer: what counts is how long it stays once the app has started
  const stays = await page.evaluate(() => new Promise((done) => {
    let from = 0; const t = setInterval(() => { if (!from && typeof window.__S === 'function') from = performance.now(); if (from && !document.getElementById('intro')) { clearInterval(t); done(performance.now() - from); } }, 20);
  }));
  expect(stays).toBeLessThan(3000); // at most 1.4 s and a short fade, against 3.4 s with motion
});

test('the AI plan keeps the picture moving until it is ready, then shows the plan', async ({ page }) => {
  const errors = watch(page); let go; const hold = new Promise((r) => { go = r; });
  await page.route('**/api/plan-ai', async (r) => { const req = r.request().postDataJSON().req; await hold; await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, plan: aiPlan(req) }) }); });
  await toReview(page);
  await page.click('#onb [data-a="aiplan"]');
  await expect(page.locator('#aibuild')).toBeVisible();
  await expect(page.locator('#aibuild .pb-m')).toHaveText('Reading your answers');
  await expect(page.locator('#aibuild .pb-m')).toHaveText('Picking your lifts', { timeout: 9000 });
  go();
  await expect(page.locator('#aibuild.go .pb-h')).toHaveText('Built for you.');
  await expect(page.locator('#aibuild')).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator('#onb .aiplan')).toContainText('Your AI-built plan');
  await expect(page.locator('#onb .aiplan')).toBeInViewport();
  // that plan already had its picture: finishing goes straight to Home
  await Promise.all([page.waitForEvent('load'), page.click('#onb [data-a="obfinish"]')]);
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(await page.evaluate(() => S.prof.src)).toBe('ai');
  expect(errors).toEqual([]);
});

test('an AI plan that fails closes the picture and says why, and Back leaves it running', async ({ page }) => {
  const errors = watch(page); let go, hold = new Promise((r) => { go = r; }), ok = false;
  await page.route('**/api/plan-ai', async (r) => { const req = r.request().postDataJSON().req; await hold; await r.fulfill(ok ? { status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, plan: aiPlan(req) }) } : { status: 502, contentType: 'application/json', body: '{"error":"empty"}' }); });
  await toReview(page);
  await page.click('#onb [data-a="aiplan"]');
  await expect(page.locator('#aibuild')).toBeVisible();
  go();
  await expect(page.locator('#aibuild')).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator('#onb .aiplan')).toContainText('Couldn’t build an AI plan just now');
  await expect(page.locator('#onb .aiplan .errtxt')).toBeInViewport();
  // again, and leave the picture this time
  hold = new Promise((r) => { go = r; }); ok = true;
  await page.click('#onb [data-a="aiplan"]');
  await expect(page.locator('#aibuild .pb-back')).toBeVisible();
  await page.click('#aibuild .pb-back');
  await expect(page.locator('#aibuild')).toHaveCount(0, { timeout: 1500 });
  await expect(page.locator('#onb .aiplan')).toContainText('Building your AI plan');
  go();
  await expect(page.locator('#onb .aiplan')).toContainText('Your AI-built plan');
  await expect(page.locator('#aibuild')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the first AI plan: the permission question sits above the picture, and both answers work', async ({ page }) => {
  const errors = watch(page); let sent = 0;
  await page.route('**/api/plan-ai', async (r) => { sent++; const req = r.request().postDataJSON().req; await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, plan: aiPlan(req) }) }); });
  await toReview(page);
  await page.evaluate(() => localStorage.removeItem('iron-ai-perm'));
  await page.click('#onb [data-a="aiplan"]');
  await expect(page.locator('#aibuild')).toBeVisible();
  await page.click('[data-aiperm="0"]');
  await expect(page.locator('#aibuild')).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator('#onb .aiplan')).toContainText('Nothing was sent');
  expect(sent).toBe(0);
  await page.click('#onb [data-a="aiplan"]');
  await expect(page.locator('#aibuild')).toBeVisible();
  await page.click('[data-aiperm="1"]');
  await expect(page.locator('#onb .aiplan')).toContainText('Your AI-built plan', { timeout: 9000 });
  expect(sent).toBe(1);
  expect(errors).toEqual([]);
});

test('Arabic: the setup’s last page reads in Arabic', async ({ page }) => {
  const errors = watch(page);
  await toReview(page);
  await page.evaluate(() => { S.prefs.lang = 'ar'; save(); applyDisplay(); drawOb(); });
  const onb = page.locator('#onb');
  await expect(onb.locator('[data-a="obfinish"]')).toHaveText('أنشئ خطتي');
  await expect(onb).toContainText('خطتك جاهزة يا Omar');
  await expect(onb).toContainText('المستوى المبدئي');
  for (const w of ['Sunday', 'Assessment', 'Your week', 'Starting level', 'Extra focus', 'weeks from', 'Build my plan']) await expect(onb).not.toContainText(w);
  expect(errors).toEqual([]);
});
