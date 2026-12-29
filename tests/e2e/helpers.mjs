import { expect } from '@playwright/test';
// Most tests use IRON without an account and with AI on: the sign-up gate and the paid-only AI have their own tests
// (opening.spec, accounts.spec, ai-usage.spec). Call before the first page load: the phone then remembers
// "accounts off" (so the old Get started and sample plan paths show) and a paid AI allowance.
export async function localPhone(page) {
  await page.addInitScript(() => {
    if (window.top !== window) return; // not inside video frames
    try { if (sessionStorage.getItem('iron-test-init')) return; sessionStorage.setItem('iron-test-init', '1'); } catch (e) { return; }
    const d = new Date(), next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
    localStorage.setItem('iron-ai-perm', '2026-01-01'); // permission for AI already given; ai-permission.spec tests the question
    localStorage.setItem('iron-acct-on', JSON.stringify({ v: false, t: Date.now() }));
    localStorage.setItem('iron-ai-use', JSON.stringify({ plan: 'paid', used: 0, limit: 60, left: 60, resets: next, firstPlanFree: true, tiers: { guest: 0, free: 0, paid: 60 }, t: Date.now(), u: '' }));
  });
}
// Opens a fresh copy of the app, skips the questionnaire and fails the test on any page error.
export async function openApp(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) errors.push('CSP: ' + m.text()); });
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? (globalThis.__promptAnswer || '') : undefined));
  await localPhone(page);
  await page.goto('/index.html');
  await page.click('[data-a="obskip"]');
  // pages open fully in these tests (folding into sections has its own test in opening.spec)
  await page.evaluate(() => { S.prefs.fold = false; save(); rerender(); });
  page.__errors = errors;
  return errors;
}
export function noErrors(page) { expect(page.__errors, 'page errors').toEqual([]); }
// First day in the plan that has a lifting session (with barbell when asked).
export async function liftingDay(page, needBarbell) {
  return page.evaluate((nb) => {
    for (let i = 0; i < 60; i++) {
      const d = addD(S.start, i); const b = blocksFor(d);
      if (b.length && (!nb || b.some((x) => x.items.some((it) => isBarbell(it.ex))))) return d;
    }
    return null;
  }, !!needBarbell);
}
export async function openDay(page, d) { await page.evaluate((d) => { UI.date = d; UI.tab = 'train'; rerender(); }, d); }
