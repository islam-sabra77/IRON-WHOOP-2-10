import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.mjs';

const uniq = () => 'u' + Math.random().toString(36).slice(2, 10);
async function lastCode(request, email, kind) {
  let code = null;
  await expect.poll(async () => { const list = await (await request.get('/__test/mail?to=' + encodeURIComponent(email))).json(); const m = list.filter((x) => x.kind === kind).at(-1); code = m && m.code; return !!code; }).toBe(true);
  return code;
}

test('create an account, confirm the email, then sign in on a fresh phone and get the data back', async ({ page, browser, request }) => {
  test.setTimeout(90_000);
  await openApp(page);
  await page.evaluate(() => { ACCT_ON = true; }); // this phone uses IRON with accounts switched on
  const user = uniq(), email = user + '@example.com', pw = 'blue horse 42 runs';
  await page.evaluate(() => { S.logs['2026-12-01'] = { 's0-0': { ex: 'incDB', sets: [{ w: '27.5', r: '9', d: 1 }] } }; save(); });
  await page.evaluate(() => syncSheet());
  // without an account, Settings opens the first screen; its last button goes back to the app
  await page.click('[data-a="acctopen"]');
  await expect(page.locator('#onb')).toContainText('Know when');
  await expect(page.locator('#onb [data-a="pksignin"]')).toBeVisible();
  await page.click('#onb [data-a="obclose"]'); await expect(page.locator('#onb')).toBeHidden();
  await page.evaluate(() => acctFirst()); await page.click('#onb [data-a="acctsignup"]');
  await expect(page.locator('#onb')).toContainText('Everything you’ve logged stays with you.');
  await page.fill('#aupuser', user); await page.fill('#aupemail', email);
  await page.fill('#auppw', 'short'); await page.click('[data-a="acctup"]');
  await expect(page.locator('#acctmsg')).toContainText('at least 10');
  await page.fill('#auppw', pw); await page.click('[data-a="acctup"]');
  await expect(page.locator('#acode')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => syncOn())).toBe(true);
  await page.fill('#acode', '000000' === (await lastCode(request, email, 'verify')) ? '111111' : '000000');
  await page.click('[data-a="acctverify"]');
  await expect(page.locator('#acctmsg')).toContainText('isn’t right');
  await page.fill('#acode', await lastCode(request, email, 'verify'));
  await page.click('[data-a="acctverify"]');
  await expect(page.locator('#onb')).toBeHidden(); // back in the app, with the training
  expect(await page.evaluate(() => !!S.logs['2026-12-01'])).toBe(true);
  await page.evaluate(() => acctSheet('me'));
  await expect(page.locator('#panel')).toContainText('Signed in as ' + user);
  await expect.poll(() => page.evaluate(() => !!(S.sync && S.sync.at))).toBe(true);
  noErrors(page);

  // a second phone: sign in from the questionnaire's first screen
  const ctx = await browser.newContext(); const p2 = await ctx.newPage();
  const errs = []; p2.on('pageerror', (e) => errs.push(e.message)); p2.on('dialog', (d) => d.accept());
  await p2.goto('/index.html');
  await p2.click('[data-a="acctsignin"]');
  await p2.fill('#ainuser', user.toUpperCase()); await p2.fill('#ainpw', 'wrong password here');
  await p2.click('[data-a="acctin"]');
  await expect(p2.locator('#acctmsg')).toContainText('isn’t right', { timeout: 20_000 });
  await p2.fill('#ainpw', pw);
  await Promise.all([p2.waitForEvent('load', { timeout: 30_000 }), p2.click('[data-a="acctin"]')]);
  await expect.poll(() => p2.evaluate(() => typeof S !== 'undefined' && !!S.logs['2026-12-01'])).toBe(true);
  expect(await p2.evaluate(() => acct().username)).toBe(user);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('forgot password: reset by email code, old password stops working, then delete the account', async ({ page, request }) => {
  test.setTimeout(120_000);
  await openApp(page);
  await page.evaluate(() => { ACCT_ON = true; });
  const user = uniq(), email = user + '@example.com', pw1 = 'first long password 1', pw2 = 'second long password 2';
  await page.evaluate(() => acctSheet('signup'));
  await page.fill('#aupuser', user); await page.fill('#aupemail', email); await page.fill('#auppw', pw1);
  await page.click('[data-a="acctup"]');
  await expect(page.locator('#acode')).toBeVisible({ timeout: 20_000 });
  await page.fill('#acode', await lastCode(request, email, 'verify')); await page.click('[data-a="acctverify"]');
  await expect(page.locator('#panel')).toContainText('Signed in as');
  await page.evaluate(() => localStorage.setItem('iron-acct-on', JSON.stringify({ v: true, t: Date.now() })));
  await page.click('[data-a="acctview"][data-v="out"]');
  await Promise.all([page.waitForEvent('load', { timeout: 40_000 }), page.click('[data-a="acctout"]')]);
  await expect(page.locator('#onb')).toContainText('Your body sets the pace.'); // the first screen of a new phone
  await expect(page.locator('#onb [data-a="obstart"], #onb [data-a="obskip"]')).toHaveCount(0);
  await page.click('#onb [data-a="acctsignin"]');
  await page.click('[data-a="acctview"][data-v="forgot"]');
  await page.fill('#afid', email); await page.click('[data-a="acctforgot"]');
  await expect(page.locator('#arcode')).toBeVisible();
  await page.fill('#arcode', await lastCode(request, email, 'reset')); await page.fill('#arpw', pw2);
  await page.click('[data-a="acctreset"]');
  // the app reloads with the backup: wait for that page, not the one that is leaving
  await expect.poll(() => page.evaluate(() => typeof S !== 'undefined' && !PHONE_OFF && document.readyState === 'complete' && !!syncOn() && acct() && acct().username).catch(() => null), { timeout: 20_000 }).toBe(user);
  await expect(page.locator('#onb')).toBeHidden(); // back in the app
  await page.evaluate(() => acctSheet('me'));
  await expect(page.locator('#panel')).toContainText('Signed in as ' + user);
  const v1 = await page.evaluate(([u, p]) => pwVerifier(u, p), [user, pw1]);
  expect((await request.post('/api/account?step=login', { data: { username: user, verifier: v1 } })).status()).toBe(401);
  await page.click('[data-a="acctview"][data-v="del"]');
  await page.fill('#adelpw', pw2);
  await Promise.all([page.waitForEvent('load', { timeout: 30_000 }), page.click('[data-a="acctdel"]')]);
  const v2 = await page.evaluate(([u, p]) => pwVerifier(u, p), [user, pw2]);
  expect((await request.post('/api/account?step=login', { data: { username: user, verifier: v2 } })).status()).toBe(401);
});

test('Home Screen help: shows on a phone browser, stays away once installed, and opens from Settings', async ({ browser }) => {
  const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); await openApp(page);
  await page.evaluate(() => { S.guide = { off: 1 }; save(); UI.tab = 'home'; rerender(); });
  await expect(page.locator('[data-a="instopen"]')).toBeVisible();
  await page.click('[data-a="instopen"]');
  await expect(page.locator('#panel')).toContainText('Add to Home Screen');
  await expect(page.locator('#panel')).toContainText('starts empty on iPhone');
  await page.evaluate(() => { closeSheet(); settingsSheet(); });
  await expect(page.locator('#set-install')).toBeVisible();
  await page.evaluate(() => { closeSheet(); UI.tab = 'home'; rerender(); });
  await page.click('[data-a="insthide"]');
  await expect(page.locator('#view [data-a="instopen"]')).toHaveCount(0);
  // once IRON runs from the Home Screen, none of it shows
  await page.evaluate(() => { S.inst = {}; save(); Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }); rerender(); });
  await expect(page.locator('#view [data-a="instopen"]')).toHaveCount(0);
  await page.evaluate(() => settingsSheet(''));
  await expect(page.locator('#set-install')).toHaveCount(0);
  noErrors(page); await ctx.close();
});

test('a passkey made while signed in signs in to the account on a new phone, and goes with the account', async ({ page, request }) => {
  test.setTimeout(90_000);
  const cdp = await page.context().newCDPSession(page); await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } }); // no key sealing on this one: the account brings the backup key
  await openApp(page); await page.evaluate(() => { ACCT_ON = true; });
  const user = uniq(), email = user + '@example.com', pw = 'blue horse 42 runs';
  await page.evaluate(() => { S.logs['2026-12-02'] = { 's0-0': { ex: 'incDB', sets: [{ w: '30', r: '8', d: 1 }] } }; save(); acctSheet('signup'); });
  await page.fill('#aupuser', user); await page.fill('#aupemail', email); await page.fill('#auppw', pw); await page.click('[data-a="acctup"]');
  await expect(page.locator('#acode')).toBeVisible({ timeout: 20_000 });
  await page.fill('#acode', await lastCode(request, email, 'verify')); await page.click('[data-a="acctverify"]');
  await expect(page.locator('#panel')).toContainText('Signed in as ' + user);
  await expect.poll(() => page.evaluate(() => !!(S.sync && S.sync.at))).toBe(true);
  await page.click('[data-a="pkreg"]');
  await expect.poll(() => page.evaluate(() => !!(S.sync.pk))).toBe(true);
  // a new phone with the same passkey
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('iron-acct-on', JSON.stringify({ v: true, t: Date.now() })); });
  await page.reload();
  await Promise.all([page.waitForEvent('load', { timeout: 30_000 }), page.click('[data-a="pksignin"] >> nth=0')]);
  await expect.poll(() => page.evaluate(() => typeof S !== 'undefined' && !!S.logs['2026-12-02'] && acct() && acct().username)).toBe(user);
  // delete the account: the passkey stops working
  await page.evaluate(() => acctSheet('del')); await page.fill('#adelpw', pw);
  await Promise.all([page.waitForEvent('load', { timeout: 30_000 }), page.click('[data-a="acctdel"]')]);
  await page.evaluate(() => { ACCT_ON = true; });
  await page.click('#onb [data-a="pksignin"]');
  await expect(page.locator('#onb #acctmsg')).toContainText('IRON no longer knows that passkey');
  await expect(page.locator('#onb #ainuser')).toBeVisible(); // the way in with a password is right there
  expect(await page.evaluate(() => !!acct())).toBe(false);
});

test('a passkey IRON no longer knows says so, the password brings the training back, and a new passkey takes its place', async ({ page, request }) => {
  test.setTimeout(150_000);
  const cdp = await page.context().newCDPSession(page); await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const onPhone = async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials.map((c) => c.credentialId);
  const { user, pw } = await account(page, request, '2026-12-03');
  const signOut = async () => { await page.evaluate(() => acctSheet('out')); await Promise.all([page.waitForEvent('load', { timeout: 60_000 }), page.click('[data-a="acctout"]')]); };
  // the phone makes a passkey, but IRON never gets to save it
  await page.route('**/api/passkey?step=reg-verify', (r) => r.fulfill({ status: 400, json: { error: 'verify' } }));
  await page.click('[data-a="pkreg"]');
  await expect(page.locator('#toast')).toContainText('wasn’t saved'); expect(await onPhone()).toHaveLength(1);
  expect(await page.evaluate(() => !!S.sync.pk)).toBe(false);
  await page.unroute('**/api/passkey?step=reg-verify');
  const dead = (await onPhone())[0];
  // signing in with it says what happened, in the form that has the other way in
  await signOut(); await page.click('#onb [data-a="acctsignin"]'); await page.click('#onb .auth-card [data-a="pksignin"]');
  await expect(page.locator('#onb #acctmsg')).toContainText('sign in with your password');
  await page.fill('#ainuser', user); await page.fill('#ainpw', pw);
  await Promise.all([page.waitForEvent('load', { timeout: 40_000 }), page.click('[data-a="acctin"]')]);
  await expect.poll(() => page.evaluate(() => typeof S !== 'undefined' && !!S.logs['2026-12-03'] && acct() && acct().username)).toBe(user);
  // adding one again replaces the dead one on the phone, so there is nothing to choose between
  await page.evaluate(() => acctSheet('me')); await page.click('[data-a="pkreg"]');
  await expect.poll(() => page.evaluate(() => S.sync.pk && S.sync.pk.u)).toBe(user);
  const now = await onPhone(); expect(now).toHaveLength(1); expect(now[0]).not.toBe(dead);
  await page.evaluate(() => acctSheet('me')); await expect(page.locator('#panel')).toContainText('Passkey added');
  await signOut();
  await Promise.all([page.waitForEvent('load', { timeout: 40_000 }), page.click('#onb [data-a="pksignin"]')]);
  await expect.poll(() => page.evaluate(() => typeof S !== 'undefined' && !!S.logs['2026-12-03'] && acct() && acct().username)).toBe(user);
});

test('Delete my data ends the account\'s passkeys, and the account still signs in with its password', async ({ page, request }) => {
  test.setTimeout(150_000);
  const cdp = await page.context().newCDPSession(page); await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const { user, pw } = await account(page, request, '2026-12-03');
  await page.click('[data-a="pkreg"]'); await expect.poll(() => page.evaluate(() => S.sync.pk && S.sync.pk.u)).toBe(user);
  await page.evaluate(() => privacySheet()); await page.click('[data-a="wipe1"]');
  await expect(page.locator('#panel')).toContainText('IRON passkeys stop working too'); await expect(page.locator('#panel')).toContainText('sign in with your password');
  await Promise.all([page.waitForEvent('load', { timeout: 60_000 }), page.click('[data-a="wipe2"]')]);
  await page.evaluate(() => { ACCT_ON = true; }); await page.click('#onb [data-a="pksignin"]');
  await expect(page.locator('#onb #acctmsg')).toContainText('IRON no longer knows that passkey');
  await page.fill('#ainuser', user); await page.fill('#ainpw', pw); await page.click('[data-a="acctin"]');
  await expect.poll(() => page.evaluate(() => typeof acct === 'function' && acct() && acct().username)).toBe(user);
  expect(await page.evaluate(() => Object.keys(S.logs).length)).toBe(0); // the training itself is gone, as asked
});

async function account(page, request, log) {
  await openApp(page); await page.evaluate(() => { ACCT_ON = true; localStorage.setItem('iron-acct-on', JSON.stringify({ v: true, t: Date.now() })); });
  const user = uniq(), email = user + '@example.com', pw = 'blue horse 42 runs';
  await page.evaluate((d) => { S.logs[d] = { 's0-0': { ex: 'incDB', sets: [{ w: '30', r: '8', d: 1 }] } }; save(); acctSheet('signup'); }, log);
  await page.fill('#aupuser', user); await page.fill('#aupemail', email); await page.fill('#auppw', pw); await page.click('[data-a="acctup"]');
  await expect(page.locator('#acode')).toBeVisible({ timeout: 20_000 });
  await page.fill('#acode', await lastCode(request, email, 'verify')); await page.click('[data-a="acctverify"]');
  await expect(page.locator('#panel')).toContainText('Signed in as ' + user);
  return { user, pw };
}

test('signing out saves the latest, empties the phone, opens the first screen, and signing in brings it all back', async ({ page, request }) => {
  test.setTimeout(120_000);
  const { user, pw } = await account(page, request, '2026-12-03');
  await page.evaluate(() => { S.prefs.lang = 'ar'; S.whoop.key = 'k'.repeat(64); S.logs['2026-12-04'] = { 's0-0': { ex: 'incDB', sets: [{ w: '32.5', r: '7', d: 1 }] } }; save(); acctSheet('out'); }); // logged a moment ago, not backed up yet
  await Promise.all([page.waitForEvent('load', { timeout: 40_000 }), page.click('[data-a="acctout"]')]);
  await expect(page.locator('#onb [data-a="acctsignup"]')).toBeVisible(); await expect(page.locator('#onb [data-a="acctsignin"]')).toBeVisible();
  expect(await page.evaluate(() => ({ logs: Object.keys(S.logs).length, acct: acct(), sync: !!syncOn(), whoop: S.whoop.key || '', prof: S.prof || null, ar: isAr() }))).toEqual({ logs: 0, acct: null, sync: false, whoop: '', prof: null, ar: true });
  const left = await page.evaluate(() => Object.entries(localStorage).map(([k, v]) => k + v).join(' '));
  expect(left).not.toContain(user); expect(left).not.toContain('32.5');
  await page.click('#onb [data-a="acctsignin"]'); await expect(page.locator('#onb .auth-card [data-a="pksignin"]')).toBeVisible();
  await page.fill('#ainuser', user); await page.fill('#ainpw', pw);
  await Promise.all([page.waitForEvent('load', { timeout: 40_000 }), page.click('[data-a="acctin"]')]);
  await expect.poll(() => page.evaluate(() => typeof S !== 'undefined' && !!S.logs['2026-12-03'] && !!S.logs['2026-12-04'] && acct() && acct().username)).toBe(user);
});

test('signing out never loses training: offline or with a failed backup nothing is removed', async ({ page, request, context }) => {
  test.setTimeout(120_000);
  await account(page, request, '2026-12-03');
  await expect.poll(() => page.evaluate(() => !!(S.sync && S.sync.at))).toBe(true);
  const kept = () => page.evaluate(() => !!S.logs['2026-12-05'] && !!acct() && !!JSON.parse(localStorage.getItem(KEY)).logs['2026-12-05']);
  await page.route('**/api/sync', (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, json: {} }) : r.continue()));
  await page.evaluate(() => { S.logs['2026-12-05'] = { 's0-0': { ex: 'incDB', sets: [{ w: '35', r: '6', d: 1 }] } }; save(); acctSheet('out'); });
  await page.click('[data-a="acctout"]');
  await expect(page.locator('#panel')).toContainText('Not signed out yet', { timeout: 40_000 }); expect(await kept()).toBe(true);
  await context.setOffline(true);
  await page.click('[data-a="acctout"]');
  await expect(page.locator('#panel')).toContainText('Not signed out yet'); expect(await kept()).toBe(true);
  await context.setOffline(false); await page.unroute('**/api/sync');
  await Promise.all([page.waitForEvent('load', { timeout: 40_000 }), page.click('[data-a="acctout"]')]); // Try again
  expect(await page.evaluate(() => Object.keys(S.logs).length + (acct() ? 1 : 0))).toBe(0);
});

/* A page that is leaving cuts its requests off. A backup that was still on its way must not put the old data back. */
for (const how of ['sign-out', 'delete']) test('a backup still on its way never brings the data back after ' + how, async ({ page, request }) => {
  test.setTimeout(120_000);
  const { pw } = await account(page, request, '2026-12-03');
  await expect.poll(() => page.evaluate(() => !!(S.sync && S.sync.at) && !SYNC_BUSY)).toBe(true);
  // while the server is answering the sign-out or the deletion, another backup starts and never gets its answer
  await page.route('**/api/account?step=' + (how === 'delete' ? 'delete' : 'logout'), async (r) => {
    await page.route('**/api/sync', () => {}); // no answer from now on
    await page.evaluate(() => { S.habits = S.habits || {}; save(); syncNow(false); });
    await r.continue();
  });
  await page.evaluate((v) => acctSheet(v), how === 'delete' ? 'del' : 'out');
  if (how === 'delete') await page.fill('#adelpw', pw);
  await Promise.all([page.waitForEvent('load', { timeout: 60_000 }), page.click(how === 'delete' ? '[data-a="acctdel"]' : '[data-a="acctout"]')]);
  await page.waitForFunction(() => typeof S !== 'undefined' && document.readyState === 'complete');
  expect(await page.evaluate(() => ({ logs: Object.keys(S.logs).length, acct: acct(), sync: !!syncOn() }))).toEqual({ logs: 0, acct: null, sync: false });
});

test('something saved while the backup is on its way is saved too before signing out', async ({ page, request }) => {
  test.setTimeout(120_000);
  const { user, pw } = await account(page, request, '2026-12-03');
  await expect.poll(() => page.evaluate(() => !!(S.sync && S.sync.at) && !SYNC_BUSY)).toBe(true);
  let once = true;
  await page.route('**/api/sync', async (r) => {
    if (once && r.request().method() === 'PUT') { once = false; await page.evaluate(() => { S.logs['2026-12-06'] = { 's0-0': { ex: 'incDB', sets: [{ w: '36', r: '5', d: 1 }] } }; save(); }); }
    await r.continue();
  });
  await page.evaluate(() => { save(); acctSheet('out'); });
  await Promise.all([page.waitForEvent('load', { timeout: 60_000 }), page.click('[data-a="acctout"]')]);
  await page.unroute('**/api/sync');
  await page.evaluate(() => { localStorage.setItem('iron-acct-on', JSON.stringify({ v: true, t: Date.now() })); }); await page.reload();
  await page.click('#onb [data-a="acctsignin"]'); await page.fill('#ainuser', user); await page.fill('#ainpw', pw);
  await page.click('[data-a="acctin"]');
  await expect.poll(() => page.evaluate(() => typeof S !== 'undefined' && !!S.logs['2026-12-06']).catch(() => false), { timeout: 30_000 }).toBe(true);
});
