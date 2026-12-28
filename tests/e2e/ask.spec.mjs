import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';
// the background worker can let a request slip past the fake AI answers, so it stays off here
test.use({ serviceWorkers: 'block' });
// The API is mocked with context.route: once IRON's service worker controls the page, page.route can miss its requests.

test('Ask about my training sends numbers and the question, never notes, and keeps the chat on the phone', async ({ page }) => {
  await openApp(page);
  let sent = null;
  await page.context().route('**/api/ask', async (route) => {
    sent = JSON.parse(route.request().postData());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, answer: 'Your recovery averaged 61%.\nKeep sleeping 8 hours.' }) });
  });
  await page.evaluate(() => { S.habits.push({ id: 'hx', n: 'My secret habit', e: '💧', c: '#00A3FF' }); save(); UI.tab = 'more'; rerender(); });
  await page.click('[data-a="ask"]');
  const panel = page.locator('#panel');
  await expect(panel).toContainText('Ask about my training');
  await expect(panel.locator('[data-a="askidea"]')).toHaveCount(4);
  await page.fill('#askin', 'Am I recovering well?');
  await page.click('[data-a="askgo"]');
  await expect(panel.locator('.aska')).toContainText('Your recovery averaged 61%.');
  expect(sent.question).toBe('Am I recovering well?');
  expect(sent.context.weeks.length).toBeGreaterThan(0);
  expect(JSON.stringify(sent)).not.toContain('My secret habit');
  const log = await page.evaluate(() => S.askLog);
  expect(log.length).toBe(1);
  // a second question carries the first as history
  await panel.locator('#askin').fill('And my sleep?');
  await page.click('[data-a="askgo"]');
  await expect(panel.locator('.aska')).toHaveCount(2);
  expect(sent.history).toEqual([{ q: 'Am I recovering well?', a: 'Your recovery averaged 61%.\nKeep sleeping 8 hours.' }]);
  await page.click('[data-a="askclear"]');
  expect(await page.evaluate(() => S.askLog.length)).toBe(0);
  noErrors(page);
});

test('Ask about my training explains a daily limit', async ({ page }) => {
  await openApp(page);
  await page.context().route('**/api/ask', (route) => route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'limit' }) }));
  await page.evaluate(() => { UI.tab = 'more'; rerender(); });
  await page.click('[data-a="ask"]');
  await page.locator('[data-a="askidea"]').first().click();
  await expect(page.locator('#panel .airerr')).toContainText('most questions for today');
  noErrors(page);
});
