import { test, expect } from '@playwright/test';
import { openApp, noErrors, openDay, liftingDay } from './helpers.mjs';

const toArabic = (page) => page.evaluate(() => { prefs().lang = 'ar'; save(); applyDisplay(); rerender(); });

test('Arabic uses Cairo beside Archivo, with no letter-spacing on headings', async ({ page }) => {
  await openApp(page);
  await toArabic(page);
  const f = await page.evaluate(() => ({
    body: getComputedStyle(document.body).fontFamily,
    ls: getComputedStyle(document.querySelector('.disp') || document.body).letterSpacing,
    link: [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href).join(' '),
  }));
  expect(f.body).toMatch(/Archivo.*Cairo/);
  expect(['normal', '0px']).toContain(f.ls);
  expect(f.link).toContain('family=Cairo');
  noErrors(page);
});

test('WHOOP notes and plan reasons with live numbers read in Arabic', async ({ page }) => {
  await openApp(page);
  const d = await liftingDay(page);
  await page.evaluate((d) => {
    S.whoop.connected = true; S.whoop.auto = true;
    for (let i = 1; i <= 12; i++) S.wdata[addD(d, -i)] = { rec: 80, hrv: 60, rhr: 50 };
    S.wdata[d] = { rec: 70, hrv: 45, rhr: 57 };
    save();
  }, d);
  // English stays exactly as before
  const en = await page.evaluate((d) => whoopDay(d).why, d);
  expect(en).toEqual(['Recovery 70%', 'HRV 25% below your 30-day average', 'resting HR 7 bpm above your average']);
  await toArabic(page);
  const ar = await page.evaluate((d) => ({ why: whoopDay(d).why, ready: readyWhy(d) }), d);
  expect(ar.why).toEqual(['التعافي 70%', 'تقلب نبض القلب أقل بنسبة 25% من متوسطك خلال 30 يومًا', 'نبض الراحة أعلى بمقدار 7 نبضات في الدقيقة من متوسطك']);
  expect(ar.ready).toBe('WHOOP: ' + ar.why.join('، '));
  await openDay(page, d);
  const card = page.locator('.whycard');
  await card.locator('[data-a="whytog"]').click(); // the card starts collapsed
  await expect(card).toContainText('يوم أصفر: جلسة أخف');
  await expect(card).toContainText('التعافي 70%');
  await expect(card).not.toContainText('below your');
  noErrors(page);
});

test('a Yellow day you set yourself is explained in Arabic', async ({ page }) => {
  await openApp(page);
  const d = await liftingDay(page);
  await page.evaluate((d) => { S.ready[d] = 'y'; save(); }, d);
  await toArabic(page);
  await openDay(page, d);
  const card = page.locator('.whycard');
  await card.locator('[data-a="whytog"]').click(); // the card starts collapsed
  await expect(card).toContainText('يوم أصفر: جلسة أخف');
  await expect(card).toContainText('اخترت لهذا اليوم اللون الأصفر');
  await expect(page.locator('.whyline').first()).toContainText('يوم أصفر');
  noErrors(page);
});

test('Arabic: dates, the menu and the first-week guide, whose bar shows progress', async ({ page }) => {
  await openApp(page);
  await toArabic(page);
  await expect(page.locator('#tabs [data-v="more"]')).toContainText('المزيد');
  await expect(page.locator('.hg-date')).toHaveText(/^(الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت)، \d{1,2} [\u0600-\u06FF]+$/);
  const bar = await page.evaluate(async () => {
    const d = document.createElement('div'); document.getElementById('view').append(d); d.innerHTML = fwCard(); await new Promise((r) => setTimeout(r, 50));
    const i = d.querySelector('.hbar i'); return { color: getComputedStyle(i).backgroundColor, text: d.textContent };
  });
  expect(bar.color).not.toBe('rgba(0, 0, 0, 0)');
  expect(bar.text).toContain('خذ جولة في التطبيق'); expect(bar.text).not.toMatch(/Take the|Turn on|Finish/);
  noErrors(page);
});
