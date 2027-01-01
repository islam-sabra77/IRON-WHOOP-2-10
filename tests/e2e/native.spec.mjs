import { test, expect } from '@playwright/test';
import { openApp, noErrors, liftingDay } from './helpers.mjs';
// The iPhone app's screens with a stand-in for the phone. The real thing runs in .github/workflows/iphone.yml.
async function phone(page) {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const calls = window.__calls = [];
    let state = 'prompt'; const groups = {};
    const answers = {
      request: async (o) => { const r = await window.__web(o.url, { method: o.method, headers: o.headers, body: o.body || undefined }); return { status: r.status, headers: { 'content-type': r.headers.get('content-type') || '' }, body: await r.text() }; },
      alertsStatus: async () => ({ state, waiting: Object.values(groups).flat().length }), alertsAsk: async () => { state = 'granted'; return { state }; },
      alertsSet: async (o) => { groups[o.group] = o.items; return { count: o.items.length }; }, alertsClear: async () => { for (const k in groups) delete groups[k]; },
      signIn: async () => window.__signIn || Promise.reject(Object.assign(new Error('closed'), { code: 'CANCELED' })), share: async () => ({ done: true }), scan: async () => ({ code: '5000159407236' }), takeLink: async () => ({ url: '' }),
      liveSet: async (o) => { window.__live = { ...o, timer: o.timer ? JSON.parse(o.timer) : null, scene: JSON.parse(o.scene) }; return { shown: 1, allowed: true, alarm: true }; }, liveTake: async () => { const r = window.__take || {}; window.__take = null; return r; },
      alarmAsk: async () => ({ state: window.__alarm || 'denied' }),
      widgetsSet: async (o) => { window.__board = JSON.parse(o.board); window.__ticks = (window.__ticks || []).filter((x) => !(o.taken || []).includes(x.id)); },
      widgetsTake: async () => ({ ticks: structuredClone(window.__ticks || []) }),
      // Apple Health: window.__nights is what the watch recorded, [start, end, HRV, heart rate] for each night
      healthStatus: async () => ({ available: true, ask: !window.__asked }), healthAsk: async () => { window.__asked = true; return {}; },
      healthSleep: async () => ({ sleep: (window.__nights || []).map((n) => [n[0], n[1], 1]) }), healthHeart: async (o) => ({ nights: o.windows.map((w) => { const n = window.__nights.find((x) => x[0] === w[0]); return { hrv: n[2] ? [n[2]] : [], hr: n[3] || 0 }; }) }),
      healthKeep: async (o) => { window.__kept = o.text; return {}; }, healthKept: async () => ({ text: window.__kept || '{}' }), healthForget: async () => { window.__kept = null; return {}; },
    };
    window.__groups = groups; window.__web = window.fetch.bind(window); window.IRON_API = location.origin;
    window.Capacitor = { isNativePlatform: () => true, nativePromise: (p, m, o) => { calls.push([m, o]); return answers[m] ? answers[m](o) : Promise.resolve({}); } };
  });
}

test('rest timers and reminders are set on the phone, never on the server', async ({ page }) => {
  await phone(page); let pushes = 0; await page.route('**/api/push**', (r) => { pushes++; return r.fulfill({ json: {} }); });
  await openApp(page);
  await page.evaluate(async () => { await nAlertsOn(true); startTimer('Rest', [{ l: 'Rest', s: 60 }, { l: 'Set', s: 30 }]); });
  await expect.poll(() => page.evaluate(() => (__groups.timer || []).map((x) => x.title))).toHaveLength(2);
  expect(await page.evaluate(() => __groups.timer.map((x) => x.body).join(' ')) ).not.toMatch(/undefined|is over/);
  await page.click('[data-a="tpause"]');
  await expect.poll(() => page.evaluate(() => __groups.timer.length)).toBe(0);
  await page.click('[data-a="tpause"]');
  await expect.poll(() => page.evaluate(() => __groups.timer.length)).toBe(2);
  await page.click('[data-a="tstop"]');
  await expect.poll(() => page.evaluate(() => __groups.timer.length)).toBe(0);
  await page.evaluate(() => { S.supps = [{ id: 'c', n: 'Creatine', d: '5 g' }]; remPrefs().supp.on = true; remSync(true); });
  await expect.poll(() => page.evaluate(() => (__groups.rem || []).length)).toBeGreaterThanOrEqual(7);
  expect(await page.evaluate(() => pushStatus())).toContain('Alerts are on');
  expect(pushes).toBe(0);
  noErrors(page);
});

// The Dynamic Island and lock screen timer: what the phone is told, and what IRON takes over when it is back on screen.
const away = (page, hidden) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
test('the live timer says what comes next, and IRON takes over what its buttons did', async ({ page }) => {
  await phone(page); await openApp(page); const d = await liftingDay(page);
  const k = await page.evaluate((d) => { UI.date = d; UI.tab = 'train'; rerender(); const b = blocksFor(d)[0], k = b.items[0].slot + '|0'; toggleSet(d, k, true); return k; }, d);
  await expect.poll(() => page.evaluate(() => window.__live && __live.timer && __live.scene.name)).toBeTruthy();
  const live = await page.evaluate(() => __live);
  expect(live.timer.rest).toBe(true); expect(live.scene.detail).toMatch(/^Set \d of \d · /); expect(live.scene.lead).toBe('Next'); expect(live.timer.phases[0].t).toBeTruthy(); expect(live.live).toBe(true);
  // +15 and pause were tapped in the Dynamic Island while another app was open
  await away(page, true);
  await page.evaluate(() => { const t = structuredClone(__live.timer); t.adj = 15; t.paused = true; t.left = 42; window.__take = { timer: JSON.stringify(t), presses: 3 }; });
  await away(page, false);
  await expect.poll(() => page.evaluate(() => TM && [TM.paused, TM.left, TM.adj].join())).toBe('true,42,15');
  await expect.poll(() => page.evaluate(() => __live.seen)).toBe(3); // so the phone knows that IRON has heard of those buttons
  // Skip was tapped there
  await away(page, true);
  await page.evaluate(() => { window.__take = { stopped: JSON.stringify({ id: TM.id, ran: 20, raw: '' }) }; });
  await away(page, false);
  await expect.poll(() => page.evaluate(() => TM)).toBe(null);
  await expect.poll(() => page.evaluate(() => __live.timer)).toBe(null);
  expect(await page.evaluate(([d, k]) => S.logs[d][k.split('|')[0]].sets[0].d, [d, k])).toBe(1);
  // the full-screen workout keeps its place there between timers; closing it ends that
  await page.evaluate((d) => { UI.date = d; focusOpen(); }, d);
  await expect.poll(() => page.evaluate(() => __live.scene.workout && !!__live.scene.name)).toBe(true);
  await page.click('[data-a="fxexit"]');
  await expect.poll(() => page.evaluate(() => __live.scene.workout)).toBe(false);
  noErrors(page);
});

test('a timer that ended or was started while IRON was away is not lost', async ({ page }) => {
  await phone(page); await openApp(page);
  const d = await page.evaluate(() => { for (let i = 0; i < 60; i++) { const d = addD(S.start, i); if (cardioFor(d)) return d; } return null; });
  await page.evaluate((d) => { cardioTimer(d); }, d); await expect.poll(() => page.evaluate(() => __live && !!__live.timer)).toBe(true);
  // iOS closed IRON in the background and the cardio finished meanwhile: opening it logs the cardio
  const t = await page.evaluate(() => { const t = __live.timer; t.i = t.phases.length - 1; t.end = Date.now() / 1000 - 60; return t; });
  await page.addInitScript((t) => { window.__take = { timer: JSON.stringify(t) }; }, t);
  await page.reload();
  await expect.poll(() => page.evaluate((d) => isChk(d, 'cardio') && !TM, d)).toBeTruthy();
  // a rest started from the widget
  await away(page, true);
  await page.evaluate(() => { window.__take = { timer: JSON.stringify({ id: 'w1', rest: true, i: 0, end: Date.now() / 1000 + 80, paused: false, left: 0, adj: 0, raw: '', phases: [{ l: 'Rest', s: 90, c: '#2F5BFF', t: '', b: '' }] }) }; });
  await away(page, false);
  await expect.poll(() => page.evaluate(() => TM && TM.id + ' ' + TM.title + ' ' + (Math.abs((TM.end - Date.now()) / 1000 - 80) < 5))).toBe('w1 Rest true');
  noErrors(page);
});

test('widgets get two weeks of sessions, and recovery only when it is on', async ({ page }) => {
  await phone(page); await openApp(page);
  await page.evaluate(() => { const t = todayS(); S.wdata = { [t]: { rec: 71, src: 'checkin' } }; save(); wdSend(); });
  const b = await page.evaluate(() => __board);
  expect(b.days).toHaveLength(14); expect(b.rec).toMatchObject({ v: 71, c: '#16EC06' }); expect(b.days.every((x) => x.n && typeof x.p === 'number' && typeof x.x === 'boolean')).toBe(true);
  await page.evaluate(() => settingsSheet('alerts')); await page.click('[data-a="livetog"][data-f="wrec"]');
  await expect.poll(() => page.evaluate(() => __board.rec === null && !__board.on)).toBe(true);
  // the sound: Alarm only after the phone allows it
  await page.click('[data-a="bell"][data-v="alarm"]'); await expect(page.locator('#toast')).toContainText('Allow alarms'); expect(await page.evaluate(() => bellOf())).toBe('iron');
  await page.evaluate(() => { window.__alarm = 'granted'; }); await page.click('[data-a="bell"][data-v="alarm"]'); await expect.poll(() => page.evaluate(() => __live.bell)).toBe('alarm');
  await page.click('[data-a="livetog"][data-f="live"]'); await expect.poll(() => page.evaluate(() => __live.live)).toBe(false);
  await page.evaluate(() => { S.prefs.lang = 'ar'; applyDisplay(); wdSend(); }); expect(await page.evaluate(() => __board.ar && __board.dow[0])).toBe('ح');
  await page.evaluate(() => { closeSheet(); liveOpen('trainiron://recovery'); }); expect(await page.evaluate(() => UI.tab)).toBe('whoop');
  noErrors(page);
});

test("today's checks on the widget are the ones on Home, and a tick there is saved in IRON", async ({ page }) => {
  await phone(page); await openApp(page);
  await page.evaluate(() => {
    const t = todayS(); S.supps = [{ id: 'cr', n: 'Creatine', d: '5 g', slot: 'Morning' }, { id: 'om', n: 'Omega 3', d: '1 g', slot: 'Evening' }]; S.habits = [{ id: 'wa', n: 'Drink water', e: '' }]; S.recov = []; S.suppLog = { [t]: { cr: 1 } }; S.habitLog = {}; S.food = {};
    foodPush(t, 'Chicken', 31, 165); prefs().homeChk = 1; UI.tab = 'home'; save(); rerender(); wdSend();
  });
  const look = () => page.evaluate(() => { const c = __board.chk[0]; return { days: __board.chk.length, on: c.l.filter((x) => x.x).map((x) => x.i), share: Math.round((c.l.filter((x) => x.x).length + Math.min(1, c.p / c.t)) / (c.l.length + 1) * 100) + '%', home: document.querySelector('.hg-checks svg text').textContent, p: c.p, tomorrow: __board.chk[1].l.filter((x) => x.x).length + __board.chk[1].p }; });
  let b = await look(); expect(b).toMatchObject({ days: 8, on: ['cr'], p: 31, tomorrow: 0 }); expect(b.share).toBe(b.home);
  expect(await page.evaluate(() => __board.chk[0].l[1])).toEqual({ k: 's', i: 'om', n: 'Omega 3', s: '1 g', w: 'Evening', x: false });
  // ticked on the widget while IRON was away: one on, one off again, a habit, protein, one from yesterday, and something IRON no longer has
  await away(page, true);
  await page.evaluate(() => { const t = todayS(), q = (n, d, k, i, on) => ({ id: `176729000000${n}-AB`, d, k, i, on }); window.__ticks = [q(1, t, 's', 'om', true), q(2, t, 's', 'cr', false), q(3, t, 'h', 'wa', true), q(4, t, 'p', '', true), q(5, addD(t, -1), 's', 'cr', true), q(6, t, 's', 'gone', true)]; });
  await away(page, false);
  await expect.poll(() => page.evaluate(() => __ticks.length)).toBe(0);
  b = await look(); expect(b).toMatchObject({ on: ['om', 'wa'], p: 51 }); expect(b.share).toBe(b.home);
  expect(await page.evaluate(() => { const t = todayS(), s = JSON.parse(localStorage.getItem(KEY)); return [s.suppLog[t], s.suppLog[addD(t, -1)], !!s.habitLog.wa[t], s.food[t].length]; })).toEqual([{ om: 1 }, { cr: 1 }, true, 2]);
  expect(await page.evaluate(async () => { await new Promise((ok) => setTimeout(ok, 100)); window.__board = null; wdSend(); return [WD_TAKEN.length, __board]; })).toEqual([0, null]); // and nothing is sent again without a change
  await page.evaluate(() => { WD_LAST = ''; wdSend(); });
  // the phone was cut off before it heard that they are saved: nothing counts twice
  await page.evaluate(() => { const t = todayS(); WD_TAKEN = []; window.__ticks = [{ id: '1767290000004-AB', d: t, k: 'p', i: '', on: true }, { id: '1767290000003-AB', d: t, k: 'h', i: 'wa', on: true }]; return wdTake(); });
  await expect.poll(() => page.evaluate(() => __ticks.length)).toBe(0); b = await look(); expect(b).toMatchObject({ on: ['om', 'wa'], p: 51 });
  // ticked while IRON was closed altogether
  await page.addInitScript(() => { window.__ticks = [{ id: '1767290000009-AB', d: new Date().toLocaleDateString('en-CA'), k: 's', i: 'cr', on: true }]; }); await page.reload();
  await expect.poll(() => page.evaluate(() => S.suppLog[todayS()].cr === 1 && __ticks.length === 0)).toBe(true);
  await page.evaluate(() => { UI.tab = 'train'; rerender(); liveOpen('trainiron://checks'); }); expect(await page.evaluate(() => UI.tab)).toBe('home');
  noErrors(page);
});

test('a tick on a widget never puts an older copy over what another device saved', async ({ page }) => {
  await phone(page); await openApp(page);
  const r = await page.evaluate(async () => {
    const t = todayS(); S.supps = [{ id: 'cr', n: 'Creatine' }, { id: 'om', n: 'Omega 3' }]; S.suppLog = {}; S.name2 = 'old'; save();
    const other = structuredClone(S); other.suppLog = { [t]: { cr: 1 } }; other.name2 = 'new'; other._u = Date.now() + 5; await new Promise((ok) => setTimeout(ok, 20));
    syncOn = () => true; syncNow = async () => { const m = mergeState(S, other); Object.assign(S, m); return true; }; syncSoon = () => {};
    window.__ticks = [{ id: '1767290000001-AB', d: t, k: 's', i: 'om', on: true }]; await wdTake(); return [S.name2, S.suppLog[t], __ticks.length];
  });
  expect(r.slice(0, 2)).toEqual(['new', { cr: 1, om: 1 }]); noErrors(page);
});

test('the recovery widget says who chose another session than the score asks for, like Home', async ({ page }) => {
  await phone(page); await openApp(page);
  const say = (lvl, check) => page.evaluate(([lvl, check]) => { const t = todayS(); S.wdata = { [t]: { rec: 21, src: 'whoop' } }; S.whoop.connected = true; S.ready = lvl ? { [t]: lvl } : {}; S.rcheck = check ? { [t]: { lvl: check } } : {}; PHC = {}; return wdRecovery(t).l; }, [lvl, check]);
  expect(await say('r')).toBe('Recovery only'); expect(await say('g')).toBe('You chose a full session'); expect(await say('y', 'y')).toBe('Your check set a lighter session');
  noErrors(page);
});

test('server calls, sign-in, saving and links use the phone', async ({ page }) => {
  await phone(page); await openApp(page);
  const called = (m) => page.evaluate((x) => __calls.filter((c) => c[0] === x).map((c) => c[1]), m);
  expect(await page.evaluate(async () => (await (await fetch('/api/account?step=status', { method: 'POST' })).json()).enabled)).toBe(true);
  expect((await called('request')).some((r) => r.url.endsWith('/api/account?step=status'))).toBe(true);
  // WHOOP: closing the sheet leaves nothing waiting; finishing it connects
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'wconnect'; b.id = 'w'; document.body.append(b); });
  await page.evaluate(() => document.getElementById('w').click());
  await expect.poll(() => page.evaluate(() => S.whoop.pending)).toBe(0);
  expect((await called('signIn'))[0].url).toMatch(/\/api\/whoop-login\?k=\w+&app=1$/);
  await page.route('**/api/whoop-data**', (r) => r.fulfill({ json: { records: [], sleeps: [], cycles: [] } }));
  await page.evaluate(() => { window.__signIn = Promise.resolve({ url: 'trainiron://back?whoop=connected' }); document.getElementById('w').click(); });
  await expect.poll(() => page.evaluate(() => S.whoop.connected)).toBe(true);
  // files go to the share sheet, IRON's pages open by their full address
  await page.evaluate(() => bkDownload());
  await expect.poll(async () => (await called('share')).length).toBe(1);
  expect((await called('share'))[0].files[0].name).toMatch(/^iron-backup-.*\.json$/);
  await page.evaluate(() => privacySheet()); await page.click('#panel a[href="privacy.html"]');
  expect((await called('open')).at(-1).url).toBe('https://trainiron.com/privacy.html');
  expect(await page.evaluate(() => cmBaseUrl())).toBe('https://trainiron.com/');
  // the clock is white on the navy first screen, and follows the theme after it
  const bars = (await called('theme')).map((o) => o.bar); expect(bars).toContain('light'); expect(bars.at(-1)).toBe('auto');
  // no website advice inside the app
  expect(await page.evaluate(() => instNeeded())).toBe(false);
  await page.evaluate(() => settingsSheet());
  await expect(page.locator('#panel')).not.toContainText('Home Screen'); await expect(page.locator('#panel')).not.toContainText('Coming');
  noErrors(page);
});

test('Save image puts the picture straight in Photos, and says what to do when Photos is off', async ({ page }) => {
  await phone(page); await openApp(page);
  const called = (m) => page.evaluate((x) => __calls.filter((c) => c[0] === x).map((c) => c[1]), m);
  const answer = (state) => page.evaluate((s) => { const old = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => (m === 'photoSave' ? (__calls.push([m, o]), s ? Promise.resolve({ state: s }) : Promise.reject(new Error('full'))) : old(p, m, o)); }, state);
  const save = page.locator('#panel a[download]'), note = page.locator('#panel .photonote');
  await answer('denied');
  for (const [open, name] of [['shareSheet(todayS())', /^iron-workout-[\d-]+\.png$/], ['recapSheet(ymOf(todayS()))', /^iron-\d{4}-\d\d\.png$/]]) {
    await page.evaluate(open); await save.click(); await expect(note).toBeVisible();
    const o = (await called('photoSave')).at(-1); expect(o.name).toMatch(name); expect(o.data.startsWith('iVBORw0KGgo')).toBe(true);
    await note.getByRole('button').click(); expect((await called('phoneSettings')).at(-1)).toEqual({ page: 'app' });
    await save.click(); await expect.poll(async () => (await called('photoSave')).length % 2).toBe(0); await expect(note).toHaveCount(1);
  }
  await answer('saved'); await save.click();
  await expect(page.locator('#toast')).toHaveText('Saved to Photos'); await expect(note).toHaveCount(0);
  await answer(null); await save.click(); await expect(page.locator('#toast')).toHaveText('Couldn’t save the image');
  expect(await called('share')).toHaveLength(0);
  // sharing still opens the phone's sheet
  await page.click('#panel [data-a="recapshare"]'); await expect.poll(async () => (await called('share')).length).toBe(1);
  // Arabic
  await answer('denied'); await page.evaluate(() => { S.prefs.lang = 'ar'; applyDisplay(); shareSheet(todayS()); }); await save.click();
  await expect(note).toContainText('إذن الصور متوقف'); await expect(note.getByRole('button')).toHaveText('فتح الإعدادات');
  noErrors(page);
});

test('the barcode button uses the phone’s scanner', async ({ page }) => {
  await phone(page); await page.route('**/api/food?code=**', (r) => r.fulfill({ json: { ok: true, item: { code: '5000159407236', name: 'Test bar', brand: '', per100: { kcal: 400, p: 20, c: 40, f: 15 }, serving: null } } }));
  await openApp(page);
  await page.evaluate(() => { UI.nadd = { meal: 's', tab: 'scan' }; nAddSheet(); }); await page.click('[data-a="nscan"]');
  await expect(page.locator('#panel')).toContainText('Test bar');
  noErrors(page);
});

test('the two Apple-rules switches: start without an account, and nothing marked Coming soon', async ({ page }) => {
  await phone(page); await openApp(page);
  await page.evaluate(() => { const u = JSON.parse(localStorage.getItem('iron-ai-use')); localStorage.setItem('iron-ai-use', JSON.stringify({ ...u, plan: 'free', limit: 0, left: 0 })); });
  const seen = () => page.evaluate(async () => {
    const out = [], look = (name) => { if (/coming soon/i.test(document.body.innerText)) out.push(name); };
    for (const t of ['home', 'train', 'whoop', 'travel', 'plan', 'build', 'progress', 'supps', 'habits', 'more', 'goals', 'food', 'awards']) { UI.tab = t; rerender(); look(t); }
    UI.nadd = { meal: 's', tab: 'search' }; nAddSheet(); look('add food'); settingsSheet(); look('settings'); privacySheet(); look('privacy'); closeSheet();
    if (srResults('ask').sets.some((x) => x[2] === 'ask')) out.push('search');
    return out;
  });
  expect(await seen()).toEqual([]);
  await page.evaluate(() => { NAPP.hideSoon = false; });
  expect((await seen()).length).toBeGreaterThan(0); // as on the website
  await page.evaluate(() => { NAPP.hideSoon = true; });
  await page.evaluate(() => { ACCT_ON = true; UI.fresh = true; openOnboarding(); });
  await expect(page.locator('[data-a="acctsignup"]')).toBeVisible();
  await page.getByText('Continue without an account').click();
  await expect(page.locator('[data-a="obquick"]')).toBeVisible();
  expect(await page.evaluate(() => acctGateNeeded())).toBe(false);
  noErrors(page);
});

test('a coach’s link that brings the open app forward shows the invite on the page that is up', async ({ page }) => {
  await phone(page); await openApp(page);
  await page.evaluate(() => { window.__link = ''; const was = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => (m === 'takeLink' ? Promise.resolve({ url: window.__link }).finally(() => { window.__link = ''; }) : was(p, m, o)); });
  await page.evaluate(async () => { const c = await cmNewClient('Omar'); S.coachClients = []; save(); window.__same = 1; settingsSheet(); window.__link = c.url; window.dispatchEvent(new Event('ironlink')); });
  await expect(page.locator('#panel')).toContainText('Your coach invited you');
  expect(await page.evaluate(() => window.__same)).toBe(1); // the page didn't restart
  await page.click('#panel [data-a="cmjoin"]');
  await expect(page.locator('#panel')).toContainText('You’re connected');
  noErrors(page);
});

test('every alert says something worth reading, in English and Arabic', async ({ page }) => {
  await phone(page); await openApp(page);
  const all = await page.evaluate(() => {
    const out = {};
    for (const lang of ['en', 'ar']) {
      S.prefs.lang = lang; const l = out[lang] = [], add = (k, w) => l.push([k, w.title, w.body]);
      const tm = (title, ls, i) => { for (let n = 0; n < 4; n++) add(title, timerWords({ title, n, phases: ls.map((x) => ({ l: x })) }, i || 0)); };
      tm('Rest', ['Set 3 is next']); tm('Rest', ['Next exercise is up']); tm('Transition', ['Go to ' + E.incDB.n]); tm('Side plank, set 1', ['Left side', 'Right side']); tm('Side plank, set 1', ['Left side', 'Right side'], 1); tm('Plank, set 2', ['Hold']);
      const c = cardioPhases({ z: 'int', mins: 16 }); c.forEach((_, i) => add('Cardio', timerWords({ title: 'Cardio', n: i, phases: c }, i)));
      S.supps = [{ id: 'c', n: 'Creatine', d: '5 g' }]; const R = remPrefs(); for (const k of ['work', 'supp', 'bed']) R[k].on = true;
      for (let i = 0; i < 28; i++) { const d = addD(S.start, i), k = tplOf(d); if (k && T[k] && T[k].k !== 'rest') add('work', remWords('work', d)); add('supp', remWords('supp', d)); add('bed', remWords('bed', d)); }
    }
    S.prefs.lang = 'en'; return out;
  });
  for (const lang of ['en', 'ar']) for (const [k, title, body] of all[lang]) {
    expect(title && body, k).toBeTruthy(); expect(title + body, k).not.toMatch(/undefined|null|NaN|is over|\.\./);
    expect(title.length, title).toBeLessThanOrEqual(34); if (k !== 'supp') expect(body.length, body).toBeLessThanOrEqual(90);
    if (lang === 'ar') expect(title, title).toMatch(/[\u0600-\u06FF]/);
  }
  for (const k of ['work', 'bed', 'supp', 'Rest']) expect(new Set(all.en.filter((x) => x[0] === k).map((x) => x[1])).size, k).toBeGreaterThanOrEqual(4);
  console.log(JSON.stringify([...new Map(all.en.concat(all.ar).map((x) => [x[1] + x[2].slice(0, 12), x])).values()].slice(0, 90)));
  noErrors(page);
});

// Apple Health as the recovery source. The scoring has its own unit tests; the real thing runs in mobile/test/health.js.
const watch = (page, n, last) => page.evaluate(async ([n, last]) => { const wake = pd(todayS()).getTime() + 6 * 36e5, H = [50, 55, 46, 53, 44, 52, 49], R = [55, 54, 56, 53, 57, 55, 56];
  window.__nights = Array.from({ length: n }, (_, i) => [wake - (n - i) * 864e5 - 27e6, wake - (n - i) * 864e5, H[i % 7], R[i % 7]]); if (last) __nights.push([wake - last[2] * 36e5, wake, last[0], last[1]]);
  HK_N = {}; HK_D = {}; S.hlv = {}; delete S.ready[todayS()]; await hkSync(true); }, [n, last]);
test('Apple Health sets the day’s session, and what it measured stays on the phone', async ({ page }) => {
  await phone(page); await openApp(page); const d = await liftingDay(page);
  await page.evaluate((d) => { S.moves[todayS()] = tplOf(d); UI.tab = 'home'; save(); rerender(); }, d);
  await expect(page.locator('.hg-link')).toContainText('Connect Apple Health, WHOOP or Oura'); await page.click('.hg-link');
  await expect(page.locator('#set-rec')).toContainText('Apple Health'); expect(await page.evaluate(() => __calls.some(([m]) => m === 'healthAsk'))).toBe(false); // only a tap on Connect asks
  await page.click('[data-a="hkon"]');
  await expect(page.locator('#set-rec')).toContainText('Nothing found yet'); await expect(page.locator('#set-rec')).toContainText('If access is off'); await expect(page.locator('#set-rec')).toContainText('not Apple’s or WHOOP’s score');
  await page.evaluate(() => closeSheet());
  // three nights: learning. Tapping it opens the check-in
  await watch(page, 2, [50, 55, 7.5]); await expect(page.locator('.hg-ready')).toContainText('3 of 7 nights'); expect(await page.evaluate(() => readyOf(todayS()))).toBe('');
  await page.click('.hg-ready'); await expect(page.locator('#panel')).toContainText('Morning check-in'); await page.click('[data-a="mcsave"]'); await expect(page.locator('.hg-ready')).toContainText('%'); expect(await page.evaluate(() => W(todayS()).src)).toBe('checkin');
  await page.evaluate(() => { delete S.wdata[todayS()]; S.rcheck = {}; });
  // a month of nights, then a worse one
  await watch(page, 34, [43, 57, 6.5]); const x = await page.evaluate(() => ({ r: HK_D[todayS()], l: S.hlv[todayS()], why: dayWhy(todayS())[0], s: JSON.stringify(S), ai: JSON.stringify([askContext(), airWeek(sunOf(todayS()))]), link: JSON.stringify(coachSnapshot()), board: wdBoard().rec }));
  expect(x.board.c).toBe('#E8A900');
  expect(x.l).toBe('y'); expect(x.why.why).toMatch(/^IRON recovery \d+%, HRV \d+% below your normal/); await expect(page.locator('.hg-ready')).toContainText('Yellow recovery');
  expect(x.s).not.toMatch(/"src":"apple"|"hrvD"/); expect(x.ai).not.toMatch(/IRON recovery|Lighter session today|"level":"[gyr]"/); expect(x.link).toContain('"rec":[]');
  await page.evaluate(() => { UI.date = todayS(); UI.tab = 'train'; rerender(); }); await expect(page.locator('.rdy .wstats')).toContainText('HR asleep'); await expect(page.locator('.rbtn.on')).toContainText('Lighter');
  await page.click('.rbtn[data-v="g"]'); await expect(page.locator('.rdy .wwhy')).toContainText('You chose a full session.'); await page.click('[data-a="useWhoop"]'); await expect(page.locator('.rbtn.on')).toContainText('Lighter');
  await page.evaluate(() => { UI.tab = 'whoop'; rerender(); }); await expect(page.locator('#view')).toContainText('Heart rate asleep'); await expect(page.locator('#view')).not.toContainText('WHOOP'); await expect(page.locator('#view')).not.toContainText('Strain');
  // a started workout keeps its level, whatever arrives later
  expect(await page.evaluate(() => { const t = todayS(); S.logs[t] = { _t0: 1 }; HK_N[t].hrv = 20; hkBuild(); hkLetters(); const r = [HK_D[t].lvl, S.hlv[t]].join(); delete S.logs[t]; return r; })).toBe('r,y');
  // a coach sees it only with its own switch
  const sent = await page.evaluate(() => { S.coachLink = { id: 'x', key: 'y', share: { train: 1, whoop: 1 }, span: { k: 'all' }, tok: 't' }; const n = () => [cmClientData().snap.rec.length, chBuild(S.coachLink).rec.length].join(); const off = n(); S.coachLink.share.health = 1; return [off, n(), cmShareList().length - CM_SHARE.length]; });
  expect(sent[0]).toBe('0,0'); expect(sent[1]).not.toMatch(/^0|,0/); expect(sent[2]).toBe(1); await page.evaluate(() => { delete S.coachLink; save(); });
  // WHOOP comes first
  expect(await page.evaluate(() => { S.whoop.connected = true; const r = [hkOn(), recName()].join(); settingsSheet('recovery'); return r; })).toBe('false,WHOOP'); await expect(page.locator('#set-rec')).toContainText('WHOOP comes first');
  await page.evaluate(() => { S.whoop.connected = false; settingsSheet('recovery'); }); await page.click('[data-a="hkoff"]'); await expect(page.locator('#set-rec')).toContainText('Not connected');
  expect(await page.evaluate(() => [window.__kept, Object.keys(HK_D).length, readyOf(todayS()), localStorage.getItem('iron-health')].join('|'))).toBe('|0||{}');
  noErrors(page);
});
test('Apple Health in Arabic', async ({ page }) => {
  await phone(page); await openApp(page); await page.evaluate(() => { S.prefs.lang = 'ar'; applyDisplay(); save(); window.__asked = true; HK = { on: true, from: todayS() }; HK_HAS = true; UI.tab = 'home'; });
  await watch(page, 34, [43, 57, 6.5]); await expect(page.locator('.hg-ready')).toContainText('تعافٍ أصفر'); await page.click('.hg-ready'); await expect(page.locator('.hg-note').first()).toContainText('تقلب نبض القلب أقل بنسبة');
  await page.evaluate(() => settingsSheet('recovery')); await expect(page.locator('#set-rec')).toContainText('الليلة الماضية 6 س 30 د');
  noErrors(page);
});
test('Apple Health’s rings: hours against 7, never a sleep need it doesn’t measure', async ({ page }) => {
  await phone(page); await openApp(page); await page.evaluate(() => { window.__asked = true; HK = { on: true, from: todayS() }; HK_HAS = true; UI.tab = 'home'; S.prefs.homeRec = 1; });
  const say = () => page.locator('.hg-ready svg[role="img"]').evaluateAll((a) => a.map((e) => e.getAttribute('aria-label')));
  await watch(page, 34, [51, 55, 6.3]); expect((await say())[1]).toBe('of 7h sleep, 90%'); expect((await say())[2]).toMatch(/^HRV vs avg, 10\d%$/); await expect(page.locator('.hg-why')).toContainText('HR asleep');
  await expect(page.locator('.hg-ready')).not.toContainText('Sleep need'); await watch(page, 2, [50, 55, 7.5]); expect(await say()).toEqual(['3 of 7 nights']);
  noErrors(page);
});
test('the website shows the session Apple Health led to on the phone, and AI doesn’t hear of it', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { S.hlv = { [todayS()]: 'y' }; UI.tab = 'home'; save(); rerender(); }); await expect(page.locator('.hg-ready')).toContainText('From Apple Health on your iPhone');
  expect(await page.evaluate(() => [readyOf(todayS()), askContext().today.level, recName()].join())).toBe('y,,Check-in');
  noErrors(page);
});

// The member count (reports page) goes by the WHOOP login, so these two calls have to run for someone with no IRON account.
for (const where of ['in the iPhone app', 'on the website, where the sign-up screen is waiting']) test('someone who linked WHOOP without an account is synced and counted ' + where, async ({ page }) => {
  const web = where.includes('website'), calls = [];
  if (!web) await phone(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false })); // test browsers aren't counted
  await page.context().route(/\/api\/(usage|whoop-data)/, (r) => { calls.push([new URL(r.request().url()).pathname.slice(5), r.request().headers()]); return r.fulfill({ json: r.request().url().includes('usage') ? { ok: true } : { connected: true, records: [], sleeps: [], cycles: [], workouts: [], workoutAccess: true, body: null } }); });
  await openApp(page);
  await page.evaluate((on) => { S.whoop.key = 'k'.repeat(64); S.whoop.connected = true; S.whoop.last = 0; save(); localStorage.setItem('iron-acct-on', JSON.stringify({ v: on, t: Date.now() })); localStorage.removeItem('iron-seen'); }, web);
  calls.length = 0; await page.reload();
  await expect.poll(() => [...new Set(calls.map((c) => c[0]))].sort(), { timeout: 12000 }).toEqual(['usage', 'whoop-data']);
  expect(await page.evaluate(() => acct())).toBeNull(); expect(await page.evaluate(() => acctGateNeeded())).toBe(web);
  for (const [, h] of calls) { expect(h['x-iron-key']).toBe('k'.repeat(64)); expect(h['x-iron-session']).toBeUndefined(); }
});
