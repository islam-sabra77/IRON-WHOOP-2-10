import { test } from '@playwright/test';
import { openApp } from '../e2e/helpers.mjs';
// every person and number here is made up
const TR = { 'Barbell back squat': 'سكوات خلفي بالبار', 'Barbell bench press': 'ضغط الصدر بالبار' };
for (const [name, mode] of [['en', {}], ['dark', { dark: 1 }], ['ar', { ar: 1 }]]) test(name, async ({ page }) => {
  await openApp(page); const ev = (f, a) => page.evaluate(f, a);
  await page.route('**/api/translate', (r) => r.fulfill({ status: 501, body: '{}' }));
  const shot = async (n) => { await ev(() => document.querySelectorAll('.toast,#toast').forEach((x) => { x.style.display = 'none'; })); await page.waitForTimeout(450); await page.screenshot({ path: `pics/${name}-${n}.jpg`, type: 'jpeg', quality: 70 }); };
  await ev(([mode, TR]) => {
    document.documentElement.setAttribute('data-theme', mode.dark ? 'dark' : 'light'); if (mode.ar) { prefs().lang = 'ar'; Object.assign(AR_DYN, TR); } prefs().alerts = false; applyDisplay();
    const a = { goal: 'muscle', exp: 2, days: [0, 1, 2, 3, 4, 5, 6], split: ['gLA', 'gUA'], len: 60, equip: 'gym', inj: [], pushups: 30, squats: 40, plank: 60 }, plan = buildPlan(a), t = todayS();
    const L = plan.tpls.gLA.blocks, U = plan.tpls.gUA.blocks; L[0].i[0][0] = 'bbSquat'; L[1].i[0][0] = 'bbRDL'; U[0].i[0][0] = 'bbBench'; if (U[1].i[0]) U[1].i[0][0] = 'dbRow';
    for (let i = 0; i < 7; i++) plan.map[i] = 'gLA'; S.prof = { ans: a, sc: plan.sc, plan, created: t }; S.map = Object.assign({}, plan.map); applyProfile();
    const p = addD(t, -3); S.logs[p] = { s0: { ex: 'bbSquat', sets: [1, 2, 3].map(() => ({ w: '90', r: '8', d: 1 })) }, s1: { ex: 'bbRDL', sets: [1, 2, 3].map(() => ({ w: '80', r: '10', d: 1 })) } }; save(); UI.date = t; UI.tab = 'train'; rerender();
  }, [mode, TR]);
  const top = async (i) => { await ev((i) => { const el = document.querySelectorAll('#view .tempo')[i]; if (el) { el.closest('.ex').scrollIntoView({ block: 'start' }); window.scrollBy(0, -170); } }, i); };
  await top(0); await shot('1-train'); await top(2); await shot('2-train-superset'); await top(4); await shot('2b-train');
  await ev(() => { focusOpen(); UI.fx.sec = 'str'; drawFocus(); }); await shot('3-focus');
  await page.click('#focus .tempo'); await page.waitForTimeout(4700); await shot('4-count'); await ev(() => { tempoStop(); focusClose(); });
  await ev((ar) => {
    const c = { id: 'a'.repeat(24), tok: 'x', key: 'k', label: ar ? 'عمر' : 'Omar', created: Date.now(), joined: true, data: { v: 1, at: Date.now(), name: ar ? 'عمر' : 'Omar', ans: { name: 'Omar', goal: 'muscle', exp: 2, days: [0, 2, 4], len: 60, equip: 'gym' } } };
    S.coachClients = [c]; cmApi = async () => { throw new Error('off'); }; UI.cm = { cid: c.id, pkg: bxBlank(c) }; const k = bxAddSession(UI.cm.pkg), t = UI.cm.pkg.plan.tpls[k]; t.n = ar ? 'سفلي' : 'Lower'; // eslint-disable-line
    t.blocks = [{ i: [['bbSquat', 'main', 0, { s: 4, r: '6-8', i: 2, q: 150 }]] }, { i: [['bbRDL', 'sec', 0, { s: 3, r: '8-10', i: 2, q: 120, t: '4-1-1-0' }]] }]; UI.cp = [{ v: 'home' }, { v: 'build', id: c.id }, { v: 'sess', id: c.id, k }]; UI.tab = 'coaching'; UI.cm.open = 's|0|0'; rerender();
    document.querySelector('.bxex.open').scrollIntoView({ block: 'start' }); window.scrollBy(0, -150);
  }, !!mode.ar); await shot('5-coach');
  await page.click('.bxex.open [data-a="bxtempo"]'); await page.click('#bxtp [data-a="bxtp"][data-f="1"][data-v="1"]'); await shot('6-coach-sheet');
});
