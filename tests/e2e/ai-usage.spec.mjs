import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';
// the background worker can let a request slip past the fake AI answers, so it stays off here
test.use({ serviceWorkers: 'block' });
// The API is mocked with context.route: once IRON's service worker controls the page, page.route can miss its requests.

const resets = (() => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10); })();
const st = (o) => ({ plan: 'guest', used: 0, limit: 3, left: 3, resets, firstPlanFree: true, tiers: { guest: 3, free: 10, paid: 60 }, ...o });

test('AI usage: the meter in More and Settings, a warning near the end, and a clear limit message', async ({ page }) => {
  await openApp(page);
  let usage = st({ used: 1, left: 2 }), sentKey = null;
  await page.context().route('**/api/ai-usage', (r) => { sentKey = r.request().headers()['x-iron-key']; return r.fulfill({ json: usage }); });
  await page.evaluate(() => { localStorage.removeItem('iron-ai-use'); UI.tab = 'more'; rerender(); });
  await page.click('[data-a="aiuse"]');
  const panel = page.locator('#panel');
  await expect(panel.locator('.aimeter')).toContainText('of 3 AI uses this month');
  await expect(panel.locator('.aimnum b')).toHaveText('1');
  await expect(panel.locator('.aimeter')).toContainText('Guest, no account');
  await expect(panel.locator('.aimeter')).toContainText('your first one is free');
  expect(sentKey && sentKey.length).toBeGreaterThan(30);

  // the ask sheet shows how many are left, then the limit message once an answer brings the count to zero
  await page.context().route('**/api/ask', (r) => r.fulfill({ status: 200, json: { ok: true, answer: 'Looking good.', ai: st({ used: 2, left: 1 }) } }));
  await page.evaluate(() => { closeSheet && closeSheet(); });
  await page.click('[data-a="ask"]');
  await expect(panel.locator('.aihint')).toContainText('2 AI uses left this month');
  await page.locator('[data-a="askidea"]').first().click();
  await expect(panel.locator('.aska')).toContainText('Looking good.');
  await expect(panel.locator('.aihint')).toContainText('1 AI use left this month');
  await page.context().unroute('**/api/ask');
  await page.context().route('**/api/ask', (r) => r.fulfill({ status: 429, json: { error: 'allowance', ai: st({ used: 3, left: 0 }) } }));
  await page.fill('#askin', 'One more?');
  await page.click('[data-a="askgo"]');
  await expect(panel.locator('.aihint-out')).toContainText('You’ve used your 3 AI uses for');
  await expect(panel).toContainText('They come back on');
  await expect(panel.locator('.aihint-out')).toBeVisible();

  // Settings shows the count, and its row opens the same meter, full
  usage = st({ used: 3, left: 0 });
  await page.evaluate(() => settingsSheet(''));
  await expect(panel.locator('#set-ai')).toContainText('of 3');
  await panel.locator('#set-ai').click();
  await expect(panel.locator('#set-ai .aimnum b')).toHaveText('3');
  await expect(panel.locator('#set-ai .aimbar i')).toHaveClass(/t-bad/);
  await expect(panel.locator('#set-ai')).toContainText('They come back on');
  noErrors(page);
});

test('AI usage: a signed-in account sends its session, and the limit message points free users to paid', async ({ page }) => {
  await openApp(page);
  let session = null;
  await page.context().route('**/api/meal-photo', (r) => { session = r.request().headers()['x-iron-session']; return r.fulfill({ status: 429, json: { error: 'allowance', ai: st({ plan: 'free', used: 10, limit: 10, left: 0 }) } }); });
  await page.context().route('**/api/ai-usage', (r) => r.fulfill({ json: st({ plan: 'free', used: 10, limit: 10, left: 0 }) }));
  await page.evaluate(() => { acctSave({ token: 'f'.repeat(64), username: 'sara', email: 's@example.com' }); });
  const msg = await page.evaluate(async () => {
    const r = await fetch('/api/meal-photo', { method: 'POST', headers: aiHeaders(), body: '{}' }); const j = await r.json(); aiuNote(j); return aiLimitMsg(j.ai);
  });
  expect(session).toBe('f'.repeat(64));
  expect(msg).toContain('You’ve used your 10 AI uses');
  expect(msg).toContain('Paid plans with 60 a month are coming soon.');
  // signing out drops the account's saved count, so the guest count is asked for again
  await page.evaluate(() => acctSave(null));
  expect(await page.evaluate(() => aiu())).toBeNull();
  noErrors(page);
});

test('AI usage in Arabic', async ({ page }) => {
  await openApp(page);
  await page.context().route('**/api/ai-usage', (r) => r.fulfill({ json: st({ used: 3, left: 0 }) }));
  await page.evaluate(() => { S.prefs.lang = 'ar'; save(); localStorage.removeItem('iron-ai-use'); UI.tab = 'more'; rerender(); });
  await page.click('[data-a="aiuse"]');
  const panel = page.locator('#panel');
  await expect(panel.locator('.aimeter')).toContainText('من 3 مرات للذكاء الاصطناعي هذا الشهر');
  await expect(panel.locator('.aimeter')).toContainText('استخدمت مرات الذكاء الاصطناعي الـ3');
  noErrors(page);
});

test('reports page: AI usage per person, and the owner changes plans, extras and the allowance', async ({ page }) => {
  const posts = [];
  const month = new Date().toISOString().slice(0, 7);
  let tiers = { guest: 3, free: 10, paid: 60 };
  await page.route('**/api/feedback*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/log-error*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/usage*', (r) => r.fulfill({ status: 404, body: '' }));
  await page.route('**/api/ai-usage*', (r) => {
    if (r.request().method() === 'POST') { const b = JSON.parse(r.request().postData()); posts.push(b); if (b.action === 'tiers') tiers = { guest: b.guest, free: b.free, paid: b.paid }; return r.fulfill({ json: { ok: true } }); }
    return r.fulfill({ json: { month, tiers, video: { on: true, who: 'free', gb: 0, cap: 8, env: 8, used: 1.25 }, brake: { cap: 3000, used: 412, set: 0, env: 3000 }, totals: { people: 2, uses: 13, usd: 0.5, atLimit: 1, byPlan: { guest: 1, free: 1, paid: 0 } }, shared: { usd: 0.01, by: { translate: 3 } },
      users: [{ id: 'u:sara', label: 'Sara', kind: 'account', plan: 'free', used: 10, limit: 10, usd: 0.42, by: { ask: 8, plan: 1 }, last: Date.now(), extra: 0, custom: false },
        { id: 'd:0123456789abcdef01234567', label: 'Guest phone 012345', kind: 'guest', plan: 'guest', used: 3, limit: 3, usd: 0.08, by: { meal: 3 }, last: Date.now(), extra: 0, custom: false }], more: 0 } });
  });
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  const ai = page.locator('#ai');
  await page.click('[data-tab="ai"]');
  await ai.locator('[data-fold="aipeople"] > summary').click(); await ai.locator('[data-fold="ailimits"] > summary').click();
  await expect(ai.locator('tbody tr')).toHaveCount(2);
  await expect(ai.locator('tbody tr').first()).toContainText('Sara');
  await expect(ai.locator('tbody tr').first()).toContainText('8 chats, 1 AI plan');
  await expect(ai).toContainText('412 of 3,000');
  await expect(ai.locator('.st .val').first()).toHaveText('2');
  await ai.locator('tbody tr').first().locator('[data-f="plan"]').selectOption('paid');
  await ai.locator('tbody tr').first().locator('[data-f="extra"]').fill('5');
  await ai.locator('tbody tr').first().locator('[data-ai="saveuser"]').click();
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0]).toEqual({ action: 'user', id: 'u:sara', plan: 'paid', extra: 5, limit: null });
  await expect(ai.locator('#ai-msg')).toHaveText('Saved.');
  await expect(ai.locator('tbody tr').nth(1).locator('[data-f="plan"]')).toHaveCount(0); // guests can't be made paid
  await ai.locator('#ai-tiers [name="free"]').fill('12');
  await ai.locator('#ai-tiers button').click();
  await expect.poll(() => posts.length).toBe(2);
  expect(posts[1]).toEqual({ action: 'tiers', guest: 3, free: 12, paid: 60 });
  await expect(ai.locator('#ai-msg')).toHaveText('Saved.');
  await expect(ai.locator('#ai-tiers [name="free"]')).toHaveValue('12');
  await ai.locator('#ai-brake [name="cap"]').fill('5000');
  await ai.locator('#ai-brake button').click();
  await expect.poll(() => posts.length).toBe(3);
  expect(posts[2]).toEqual({ action: 'brake', cap: 5000 });
  await expect(ai.locator('#ai-msg')).toHaveText('Saved.'); // the page is drawn again after each save
  await expect(ai).toContainText('1.25 of 8 GB sent this month');
  await ai.locator('#ai-video [name="who"]').selectOption('coach'); await ai.locator('#ai-video [name="gb"]').fill('50'); await ai.locator('#ai-video button').click();
  await expect.poll(() => posts.length).toBe(4); expect(posts[3]).toEqual({ action: 'video', who: 'coach', gb: 50 });
});

test('AI is Coming soon for free accounts: visible, explained, and never called', async ({ page }) => {
  await openApp(page);
  const calls = [];
  await page.context().route('**/api/ai-usage', (r) => r.fulfill({ json: st({ plan: 'free', used: 0, limit: 0, left: 0, firstPlanFree: false, tiers: { guest: 0, free: 0, paid: 60 } }) }));
  for (const p of ['ask', 'coach', 'meal-photo', 'inbody-read', 'plan-ai']) await page.context().route('**/api/' + p, (r) => { calls.push(p); return r.fulfill({ status: 500, json: {} }); });
  await page.evaluate(async () => { localStorage.removeItem('iron-ai-use'); await aiuFetch(); UI.tab = 'more'; rerender(); });
  // More: the chat shows as Coming soon, the usage meter is hidden
  await expect(page.locator('[data-a="aisoon"] .aisoon')).toHaveText('Coming soon');
  await expect(page.locator('[data-a="aiuse"]')).toHaveCount(0);
  await page.click('[data-a="aisoon"]');
  await expect(page.locator('#panel')).toContainText('AI coach is coming soon');
  await expect(page.locator('#panel')).toContainText('Meal photos turned into calories and macros');
  // Settings has no meter for them
  await page.evaluate(() => settingsSheet());
  await expect(page.locator('#set-ai')).toHaveCount(0);
  // the ask chat can't be opened another way either
  await page.evaluate(() => { closeSheet(); document.body.insertAdjacentHTML('beforeend', '<button id="t-ask" data-a="ask">x</button>'); document.getElementById('t-ask').click(); });
  await expect(page.locator('#panel')).toContainText('AI coach is coming soon');
  // coach review, meal photo, InBody and the AI plan card
  expect(await page.evaluate(() => airCard(todayS()))).toContain('Coming soon');
  expect(await page.evaluate(() => { UI.ob = { a: obDefaults() }; const h = aiReviewHTML(UI.ob.a); UI.ob = null; return h; })).toContain('Coming soon');
  await page.evaluate(() => { closeSheet(); ibUploadPick(); });
  await expect(page.locator('#panel')).toContainText('Reading your InBody sheet automatically is coming soon');
  await expect(page.locator('#panel #ibdate')).toBeVisible(); // the numbers can still be typed in
  expect(calls).toEqual([]);
  // once Sabra marks the account paid, AI appears without reopening the app
  await page.context().unroute('**/api/ai-usage');
  await page.context().route('**/api/ai-usage', (r) => r.fulfill({ json: st({ plan: 'paid', used: 0, limit: 60, left: 60 }) }));
  await page.evaluate(async () => { closeSheet(); UI.tab = 'more'; localStorage.removeItem('iron-ai-use'); await aiuFetch(); });
  await expect(page.locator('#view [data-a="ask"]')).toBeVisible();
  await expect(page.locator('#view [data-a="aiuse"]')).toBeVisible();
  noErrors(page);
});

test('reports page: every account with its plan, a search, and Free or Paid per account', async ({ page }) => {
  const posts = [];
  let plans = { 'u:sabra': 'free', 'u:omar_k': 'free', 'u:lina.fit': 'free' };
  const now = Date.now();
  await page.route('**/api/feedback*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/log-error*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/usage*', (r) => r.fulfill({ status: 404, body: '' }));
  await page.route('**/api/ai-usage*', (r) => {
    const u = new URL(r.request().url());
    if (r.request().method() === 'POST') { const b = JSON.parse(r.request().postData()); posts.push(b); plans[b.id] = b.plan; return r.fulfill({ json: { ok: true } }); }
    if (u.searchParams.get('view') === 'accounts') {
      const acc = [['sabra', 's•••@outlook.com', true], ['omar_k', 'o•••@gmail.com', true], ['lina.fit', 'l•••@yahoo.com', false]].map(([n, e, c], i) => ({ username: n, id: 'u:' + n, email: e, confirmed: c, joined: now - i * 864e5, lastSignIn: now - i * 3600e3, plan: plans['u:' + n], used: 0, limit: plans['u:' + n] === 'paid' ? 60 : 0 }));
      return r.fulfill({ json: { total: 3, confirmed: 2, paid: acc.filter((a) => a.plan === 'paid').length, accounts: acc, more: 0 } });
    }
    return r.fulfill({ json: { month: new Date().toISOString().slice(0, 7), tiers: { guest: 0, free: 0, paid: 60 }, brake: { cap: 3000, used: 0, set: 0, env: 3000 }, totals: { people: 0, uses: 0, usd: 0, atLimit: 0, byPlan: { guest: 0, free: 0, paid: 0 } }, shared: null, users: [], more: 0 } });
  });
  await page.goto('/admin.html');
  await page.fill('#key', 'secret-key-123');
  await page.click('#login button[type=submit]');
  const ac = page.locator('#accts');
  await page.click('[data-tab="people"]');
  await ac.locator('[data-fold="accts"] > summary').click();
  await expect(ac.locator('tbody tr')).toHaveCount(3);
  await expect(ac.locator('.st .val')).toHaveText(['3', '2', '0']);
  await expect(ac.locator('tbody tr').nth(2)).toContainText('Not yet');
  await expect(ac.locator('tbody tr').first()).toContainText('Off');
  await ac.locator('#acc-q').fill('SAB');
  await expect(ac.locator('tbody tr')).toHaveCount(1);
  await ac.locator('tbody tr').first().locator('[data-acc="plan"]').selectOption('paid');
  await expect(ac.locator('#acc-msg')).toHaveText('Saved: sabra is now Paid.');
  expect(posts).toEqual([{ action: 'user', id: 'u:sabra', plan: 'paid' }]);
  await expect(ac.locator('tbody tr').first()).toContainText('0 of 60');
  await expect(ac.locator('.st .val').nth(2)).toHaveText('1');
});
