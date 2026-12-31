// Supplements and recovery sessions from a coach: the limits, what is refused, and what an unsafe package turns into.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (f) => fs.readFileSync(path.join(root, 'js', f), 'utf8').replace(/^"use strict";?\s*$/m, '');
const quiz = read('07-supps-habits-videos-sync.js'), food = read('24-nutrition.js'), intake = read('32-intake.js');
const stub = `var AR = {}, AR_PART = [], S = {}, UI = {}, IC = new Proxy({}, { get: () => '' }), SYNC_DICTS = [], HAB_COLORS = ['#000'], document = { addEventListener() {} };
  function LA(en) { return en; } function trText(t) { return t; } function clone(o) { return JSON.parse(JSON.stringify(o)); } function todayS() { return '2026-12-31'; }`;
const ctx = vm.createContext({ console });
vm.runInContext([stub, read('06-supplement-guide.js'), quiz.slice(0, quiz.indexOf('/* swap animal products')), quiz.match(/^const SLOTS=.*$/m)[0], food.slice(food.indexOf('const FOOD_DB_RAW'), food.indexOf('/* targets: calories')), food.slice(food.indexOf('const PLAN_T ='), food.indexOf('function mealPlan')), intake.match(/^(const|function) inMinor.*$/m)[0], read('50-coach-care.js'),
  'globalThis.out = { SUPP_DB, SLOTS, FOOD_DB, PLAN_T, CC_TOP, CC_LEFT, CC_DEF, CC_REC, CC_BAN, S, ccSup, ccStart, ccDose, ccSuppIssue, ccRecIssue, ccSuppsIn, ccRecIn, ccMenu, ccOldMeals, ccSum, ccAmt, ccPutSupps, ccSig };'].join('\n'), ctx);
const o = ctx.out, adult = { age: 30, health: [] }, lv = (i) => (i ? i.lv : 0), sup = (k, a, u, s = ['Morning'], note = '') => ({ k, a, u, s, note });

test('every supplement in the guide starts at a dose that passes its own check', () => {
  for (const e of o.SUPP_DB) { if (o.CC_LEFT.has(e.id)) continue; const d = o.ccStart(e); assert.ok(d.a > 0, e.id); assert.equal(o.ccDose({ k: e.id, a: d.a, u: d.u, s: ['Morning'] }, adult), null, `${e.id}: ${d.a} ${d.u}`); assert.ok(o.SLOTS.includes(e.s), e.id + ' ' + e.s); }
  for (const k of [...Object.keys(o.CC_TOP), ...Object.keys(o.CC_DEF), ...o.CC_LEFT]) assert.ok(o.SUPP_DB.some((e) => e.id === k), 'not in the guide: ' + k);
});
test('doses above an adult limit warn, and far above it they are refused', () => {
  const at = (k, a, u, s) => lv(o.ccSuppIssue(sup(k, a, u, s), adult));
  assert.deepEqual([at('vitd', 4000, 'IU'), at('vitd', 5000, 'IU'), at('vitd', 100, 'mcg'), at('vitd', 12500, 'IU')], [0, 1, 0, 2]);
  assert.deepEqual([at('caffeine', 400, 'mg'), at('caffeine', 0.5, 'g'), at('caffeine', 700, 'mg'), at('caffeine', 200, 'mg', ['Morning', 'Pre-workout', 'With meals'])], [0, 1, 2, 1]);
  assert.deepEqual([at('magnesium', 350, 'mg'), at('magnesium', 400, 'mg'), at('zinc', 40, 'mg'), at('zinc', 50, 'mg'), at('selenium', 0.5, 'mg')], [0, 1, 0, 1, 1]);
  assert.deepEqual([at('iron', 18, 'mg'), at('iron', 100, 'mg'), at('creatine', 5, 'g'), at('creatine', 12, 'g'), at('creatine', 60, 'g')], [1, 2, 0, 1, 2]);
  assert.equal(lv(o.ccSuppIssue(sup('calcium', 2200, 'mg'), { age: 60, health: [] })), 1); assert.equal(at('calcium', 2200, 'mg'), 0);
  assert.match(o.ccSuppIssue(sup('vitd', 5000, 'IU'), adult).t, /4,000 IU/);
});
test('no medicines, hormones or children: refused whatever the dose', () => {
  assert.equal(lv(o.ccSuppIssue(sup('creatine', 5, 'g'), { age: 16, health: [] })), 2);
  assert.equal(lv(o.ccSuppIssue(sup('dhea', 25, 'mg'), adult)), 2);
  for (const n of ['with 200 mg testosterone', 'ostarine 10 mg', 'BPC-157', 'Ozempic weekly', 'تستوستيرون']) assert.equal(lv(o.ccSuppIssue(sup('creatine', 5, 'g', ['Morning'], n), adult)), 2, n);
  for (const n of ['with breakfast', 'mix in cold water', 'half before, half after']) assert.equal(lv(o.ccSuppIssue(sup('creatine', 5, 'g', ['Morning'], n), adult)), 0, n);
  assert.equal(o.ccSuppsIn([sup('dhea', 25, 'mg'), sup('nope', 1, 'g'), sup('whey', 30, 'g'), sup('whey', 30, 'g')]).length, 1);
});
test('health answers: pregnancy, medicines and the answers that stay on the phone', () => {
  assert.equal(lv(o.ccSuppIssue(sup('ashwagandha', 300, 'mg'), { age: 30, health: ['preg'] })), 1); assert.equal(lv(o.ccSuppIssue(sup('folate', 400, 'mcg'), { age: 30, health: ['preg'] })), 0);
  assert.equal(lv(o.ccSuppIssue(sup('caffeine', 200, 'mg'), { age: 30, health: ['heart'], cleared: true })), 1);
  o.S.suppQ = { meds: ['kidney'] }; const c = sup('creatine', 5, 'g'); assert.equal(lv(o.ccSuppIssue(c, adult, 1)), 1); assert.equal(lv(o.ccSuppIssue(c, adult)), 0); delete o.S.suppQ;
});
test('heat and cold: not under 18, in pregnancy or before a doctor cleared the health check', () => {
  for (const k of ['sauna', 'steam', 'bath', 'plunge', 'shower', 'contrast']) {
    assert.equal(lv(o.ccRecIssue({ k }, adult)), 0); assert.equal(lv(o.ccRecIssue({ k }, { age: 15, health: [] })), 2); assert.equal(lv(o.ccRecIssue({ k }, { age: 30, health: ['preg'], cleared: true })), 2);
    assert.equal(lv(o.ccRecIssue({ k }, { age: 50, health: ['heart'] })), 2); assert.equal(lv(o.ccRecIssue({ k }, { age: 50, health: ['heart'], cleared: true })), 1); assert.equal(lv(o.ccRecIssue({ k }, { age: 70, health: [] })), 1);
  }
  assert.equal(lv(o.ccRecIssue({ k: 'stretch' }, { age: 15, health: ['heart'] })), 0);
});
test('a package with impossible numbers comes out inside the limits', () => {
  const [p, s, c] = o.ccRecIn([{ k: 'plunge', min: 40, c: -5, d: [3, 3, 9, 'x'], w: 'never' }, { k: 'sauna', min: 90, c: 140, d: [1] }, { k: 'contrast', r: 20, min: 9, d: [2] }, { k: 'constructor', d: [1] }, { k: 'nap', d: [] }]);
  assert.deepEqual([p.min, p.c, [...p.d], p.w], [5, 4, [3], '']); assert.deepEqual([s.min, s.c], [20, 90]); assert.deepEqual([c.r, c.min], [4, 5]);
  assert.equal(o.ccRecIn([{ k: 'constructor', d: [1] }]).length, 0); assert.equal(o.ccRecIn('x').length, 0); assert.equal(o.ccSuppsIn(null).length, 0);
  const m = o.ccMenu([{ m: 'zz', t: '99:99', on: 'x', o: [[['Oats', 1e9], ['Soup', 50, [1e6, 500, -3, 'x']], ['Unknown food', 100], null], []] }, { m: 'b', o: [] }, null]);
  assert.equal(m.length, 1); assert.deepEqual([m[0].m, m[0].t, m[0].on, m[0].o.length], ['s', '', '', 1]); assert.deepEqual(JSON.parse(JSON.stringify(m[0].o[0])), [['Oats', 1500], ['Soup', 50, [900, 100, 0, 0]]]);
});
test('meals: the older form is only sent when an older IRON can use all of it', () => {
  const meal = (k, op) => ({ m: k, o: [op] }), day = Object.keys(o.PLAN_T).map((k) => meal(k, o.PLAN_T[k][0]));
  assert.deepEqual(Object.keys(o.ccOldMeals(o.ccMenu(day))).sort(), ['b', 'd', 'l', 's']); assert.equal(o.ccOldMeals(o.ccMenu(day.slice(1))), null);
  assert.equal(o.ccSum(o.ccMenu([meal('b', [['Soup', 200, [320, 18, 40, 9], 1]])])[0].o[0]).kcal, 640);
});
test('a coach’s list takes the place of the client’s own entry and keeps its days', () => {
  o.S.supps = [{ id: 's1', n: 'Creatine monohydrate', d: '3 g', slot: 'Evening', c: '#111' }, { id: 's2', n: 'Ginger', d: '1 g', slot: 'Morning' }, { id: 'old', k: 'zinc', n: 'Zinc', from: 'coach', slot: 'Evening' }];
  o.ccPutSupps(o.ccSuppsIn([sup('creatine', 5, 'g', ['Morning']), sup('magnesium', 150, 'mg', ['Morning', 'Evening'])]));
  assert.deepEqual(JSON.parse(JSON.stringify(o.S.supps.map((x) => [x.id === 's1' || x.id === 's2' ? x.id : 'new', x.d, x.slot, x.since || '']))), [['s2', '1 g', 'Morning', ''], ['s1', '5 g', 'Morning', ''], ['new', '150 mg', 'Morning', '2026-12-31'], ['new', '150 mg', 'Evening', '2026-12-31']]);
  const ids = o.S.supps.map((x) => x.id); o.ccPutSupps(o.ccSuppsIn([sup('magnesium', 200, 'mg', ['Morning', 'Evening']), sup('creatine', 5, 'g', ['Morning'])]));
  assert.deepEqual([...o.S.supps.map((x) => x.id)].sort(), [...ids].sort());
});
