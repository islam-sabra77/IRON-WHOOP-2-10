import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

// The app's service worker takes over the page a moment after it opens, and a request in that moment slips past the stand-in server below.
test.use({ serviceWorkers: 'block' });

// Stands in for IRON's server: answers with the days asked for, or with what `next` holds, and remembers every question.
async function whoop(page) {
  const asked = [], w = { asked, next: null, bare: null };
  await page.route('**/api/whoop-data*', async (r) => {
    const q = new URL(r.request().url()).searchParams, days = +q.get('days'); asked.push(days + (q.get('body') === '0' ? '' : '+body'));
    if (w.next) { const n = w.next; w.next = null; return r.fulfill(n); }
    const at = [...Array(days).keys()].map((i) => new Date(Date.now() - i * 864e5).toISOString()), last = days - 1;
    const some = (i) => !(w.bare && i === last); // the oldest day comes without its sleep and strain, as at the edge of a short answer
    return r.fulfill({ json: { connected: true, workoutAccess: true, partial: false, body: q.get('body') === '0' ? null : { height: 1.8, weight: 80, maxhr: 190 }, workouts: [],
      records: at.map((t, i) => ({ cycle_id: i, sleep_id: 's' + i, created_at: t, state: 'SCORED', rec: 70, hrv: 60, rhr: 50 })),
      sleeps: at.map((t, i) => ({ id: 's' + i, start: t, end: t, perf: 90, inBed: 288e5, awake: 0 })).filter((x, i) => some(i)),
      cycles: at.map((t, i) => ({ id: i, start: t, end: t, strain: 12, kj: 9000, ahr: 70, mhr: 160 })).filter((x, i) => some(i)) } });
  });
  await page.evaluate(() => { S.whoop.key = 'k'.repeat(64); S.whoop.connected = false; S.whoop.pending = Date.now(); S.whoop.last = 0; save(); });
  return w;
}
const later = (page, days) => page.evaluate((n) => { S.whoop.last = 0; if (n) S.whoop.upto = addD(todayS(), -n); return whoopSync(false); }, days || 0);
const seen = (page, back) => page.evaluate((n) => S.wdata[addD(todayS(), -n)], back);

test('WHOOP: the first sync brings 90 days, later ones only the recent days, and a gap is filled', async ({ page }) => {
  await openApp(page); const w = await whoop(page);
  await page.evaluate(() => whoopSync(false));
  expect(w.asked).toEqual(['90+body']); expect(Object.keys(await page.evaluate(() => S.wdata)).length).toBeGreaterThanOrEqual(89);
  await later(page); expect(w.asked.at(-1)).toBe('7');            // same day: no body measurements again
  await page.evaluate(() => whoopSync(true)); expect(w.asked.at(-1)).toBe('7+body'); // Sync now reads them too
  await later(page, 10); expect(w.asked.at(-1)).toBe('17');       // ten days without IRON
  await later(page, 300); expect(w.asked.at(-1)).toBe('90');
  await page.evaluate(() => whoopSync(false)); expect(w.asked).toHaveLength(5); // at most every 20 minutes
  // two at the same moment are one
  await page.evaluate(() => { S.whoop.last = 0; return Promise.all([whoopSync(false), whoopSync(false)]); }); expect(w.asked).toHaveLength(6);
  // no data on the phone, or a new connection: everything again
  await page.evaluate(() => { S.wdata = {}; }); await later(page); expect(w.asked.at(-1)).toBe('90');
  await page.evaluate(() => { S.whoop.pending = Date.now(); }); await later(page); expect(w.asked.at(-1)).toBe('90');
  noErrors(page);
});

test('WHOOP: a short answer never empties a day the phone already has', async ({ page }) => {
  await openApp(page); const w = await whoop(page);
  await page.evaluate(() => whoopSync(false));
  const before = await seen(page, 6); expect(before.sleep.dur).toBe(8); expect(before.strain).toBe(12);
  w.bare = true; await later(page);
  expect(await seen(page, 6)).toEqual(before);
  // an answer that isn't complete is asked for again in full length next time
  w.next = { json: { connected: true, partial: true, records: [], sleeps: [], cycles: [], workouts: [], body: null } };
  await later(page, 5); expect(w.asked.at(-1)).toBe('12'); await page.evaluate(() => { S.whoop.last = 0; return whoopSync(false); });
  expect(w.asked.at(-1)).toBe('12');
  noErrors(page);
});

test('WHOOP busy: IRON waits, tries again by itself and says nothing, unless Sync now was pressed', async ({ page }) => {
  await openApp(page); const w = await whoop(page);
  await page.evaluate(() => { Math.random = () => 0; return whoopSync(false); });
  const busy = (sec) => ({ status: 429, json: { connected: true, error: 'busy', retryAfter: sec } });
  await expect(page.locator('#toast')).toContainText('WHOOP connected'); // said once, at the first sync
  await page.evaluate(() => { window.said = []; const t = toast; window.toast = (m) => { said.push(m); t(m); }; });
  w.next = busy(5); await later(page);
  const n = w.asked.length; await later(page); expect(w.asked).toHaveLength(n); // opening IRON again doesn't ask in between
  expect(await page.evaluate(() => S.whoop.connected)).toBe(true); expect(await page.evaluate(() => said)).toEqual([]);
  await expect.poll(() => w.asked.length, { timeout: 15000 }).toBe(n + 1);
  await expect.poll(() => page.evaluate(() => S.whoop.wait)).toBe(0); expect(await page.evaluate(() => said)).toEqual([]);
  // the day's limit: a long wait isn't tried again by itself
  w.next = busy(40000); await page.evaluate(() => whoopSync(true));
  expect(await page.evaluate(() => said)).toEqual(['WHOOP is busy. IRON will try again soon.']);
  expect(await page.evaluate(() => Math.round((S.whoop.wait - Date.now()) / 60000))).toBe(60);
  await page.evaluate(() => { prefs().lang = 'ar'; applyDisplay(); return whoopSync(true); });
  expect(await page.evaluate(() => said.at(-1))).toContain('WHOOP مشغول الآن'); expect(w.asked).toHaveLength(n + 2);
  noErrors(page);
});
