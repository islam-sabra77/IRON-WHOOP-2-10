import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

// the stand-in answer only reaches the page while the offline helper (sw.js) is not in between, as in ask.spec
test.use({ serviceWorkers: 'block' });

test('AI asks for permission once, sends nothing without it, and the permission can be taken back', async ({ page }) => {
  await openApp(page);
  let sent = 0; await page.route('**/api/ask', (r) => { sent++; return r.fulfill({ json: { answer: 'Your bench is going up.' } }); });
  await page.evaluate(() => { localStorage.removeItem('iron-ai-perm'); UI.ask = null; askOpen(); });
  await page.fill('#askin', 'How is my bench going?'); await page.click('[data-a="askgo"]');
  await expect(page.locator('#aiperm')).toContainText('Anthropic');
  await expect(page.locator('#aiperm a')).toHaveAttribute('href', 'privacy.html');
  // both buttons can be seen: Allow is white text, so it needs its own color
  const allow = await page.locator('[data-aiperm="1"]').evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(allow).not.toBe('rgba(0, 0, 0, 0)'); expect(allow).not.toBe('rgb(255, 255, 255)');
  await page.click('[data-aiperm="0"]');
  await expect(page.locator('#aiperm')).toHaveCount(0);
  await expect(page.locator('#panel')).toContainText('Nothing was sent');
  expect(sent).toBe(0);
  await page.fill('#askin', 'How is my bench going?'); await page.click('[data-a="askgo"]'); await page.click('[data-aiperm="1"]');
  await expect(page.locator('#panel')).toContainText('Your bench is going up.');
  expect(sent).toBe(1);
  // allowed: no second question
  await page.fill('#askin', 'And my squat?'); await page.click('[data-a="askgo"]');
  await expect.poll(() => sent).toBe(2);
  await expect(page.locator('#aiperm')).toHaveCount(0);
  await page.evaluate(() => privacySheet());
  await page.click('[data-a="aipermoff"]');
  expect(await page.evaluate(() => aiAllowed())).toBe(false);
  await expect(page.locator('[data-a="aipermoff"]')).toHaveCount(0);
  noErrors(page);
});

test('Arabic: the AI question and the legal pages are in Arabic', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { S.prefs.lang = 'ar'; applyDisplay(); save(); rerender(); localStorage.removeItem('iron-ai-perm'); privacySheet(); });
  await expect(page.locator('#panel a[href="privacy-ar.html"]')).toHaveCount(1);
  await expect(page.locator('#panel a[href="terms-ar.html"]')).toHaveCount(1);
  await page.evaluate(() => { aiAsk(); });
  await expect(page.locator('#aiperm h4')).toHaveText('إرسال هذا إلى الذكاء الاصطناعي؟');
  for (const f of ['privacy-ar.html', 'terms-ar.html']) { await page.goto('/' + f); expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl'); }
});
