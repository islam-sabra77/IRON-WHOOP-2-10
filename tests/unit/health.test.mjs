// Apple Health recovery (js/49-health.js): how nights are put together and scored, without a page or a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(root, 'js/49-health.js'), 'utf8').replace(/^"use strict";?\s*$/m, '');
const stub = `var NATIVE = false, S = { wdata: {}, ready: {} }, UI = {}, document = { addEventListener() {} }, localStorage = { getItem: () => null, setItem() {} };
function LA(en) { return en; } function recBand(v) { return v >= 67 ? 'g' : v >= 34 ? 'y' : 'r'; }
function ds(d) { return d.toISOString().slice(0, 10); } function addD(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }`;
const ctx = vm.createContext({ console });
vm.runInContext([stub, src, 'globalThis.out = { hkNights, hkScore, hkWhy };'].join('\n'), ctx);
const { hkNights, hkScore, hkWhy } = ctx.out;
const at = (s) => Date.parse(s + 'Z'), H = 36e5, day = (n) => new Date(Date.UTC(2026, 9, 1 + n)).toISOString().slice(0, 10);
/* n nights around one person's normal: HRV 50, heart rate 55, 7.5 hours, moving a little from night to night */
const usual = (n, o = {}) => { const N = {}; for (let i = 0; i < n; i++) N[day(i)] = { s: 0, e: 0, dur: 7.5, light: 4, deep: 1.5, rem: 2, awake: 0.3, hrv: 50 + [0, 5, -4, 3, -6, 2, -1][i % 7], hr: 55 + [0, -1, 1, -2, 2, 0, 1][i % 7], ...o }; return N; };
const night = (N, d, x) => { N[d] = { s: 0, e: 0, dur: 7.5, light: 4, deep: 1.5, rem: 2, awake: 0.3, hrv: 50, hr: 55, ...x }; return hkScore(N, d); };

test('sleep pieces become one night, for the day of waking up', () => {
  const N = hkNights([[at('2026-10-01T22:30'), at('2026-10-02T01:00'), 1, 0], [at('2026-10-02T01:00'), at('2026-10-02T01:20'), 0, 0], [at('2026-10-02T01:20'), at('2026-10-02T03:20'), 2, 0], [at('2026-10-02T03:20'), at('2026-10-02T06:00'), 3, 0]]);
  assert.deepEqual(Object.keys(N), ['2026-10-02']);
  const x = N['2026-10-02'];
  assert.equal(x.dur, 7.17); assert.equal(x.deep, 2); assert.equal(x.light, 2.5); assert.equal(x.awake, 0.33);
});
test('a nap is not a night, and two devices never count an hour twice', () => {
  const a = at('2026-10-01T23:00');
  const N = hkNights([[a, a + 7 * H, 1, 0], [a + 30 * 6e4, a + 6 * H, 2, 0], [at('2026-10-02T14:00'), at('2026-10-02T15:30'), 1, 0]]);
  assert.equal(Object.keys(N).length, 1); assert.equal(N['2026-10-02'].dur, 7);
  assert.equal(Object.keys(hkNights([[a, a + 2 * H, 1, 0]])).length, 0, 'under three hours says too little');
  assert.equal(Object.keys(hkNights([])).length, 0);
});
test('the day follows the clock where the person slept', () => {
  const s = at('2026-10-01T15:00'), list = [[s, s + 8 * H, 1, 180]]; // 18:00 to 02:00 in Riyadh
  assert.deepEqual(Object.keys(hkNights(list)), ['2026-10-02']);
});
test('no score before seven nights, and the count says how far along', () => {
  const N = usual(6);
  assert.equal(hkScore(N, day(4)).rec, null); assert.equal(hkScore(N, day(4)).learn, true); assert.equal(hkScore(N, day(4)).n, 5);
  assert.ok(night(N, day(6), {}).rec, 'the seventh night has one');
  assert.equal(hkScore(N, day(9)), null, 'no night, no record');
});
test('a normal night is green, a worse one yellow, a bad one red, and never outside 1 to 99', () => {
  const N = usual(30), d = day(30);
  const ok = night(N, d, {}); assert.equal(ok.lvl, 'g'); assert.ok(ok.rec >= 70 && ok.rec <= 85, String(ok.rec));
  const y = night(N, d, { hrv: 45, hr: 57, dur: 6.5 }); assert.equal(y.lvl, 'y'); assert.match(hkWhy(y).join(), /HRV \d+% below your normal/);
  const r = night(N, d, { hrv: 32, hr: 64, dur: 4.5 }); assert.equal(r.lvl, 'r'); assert.match(hkWhy(r).join(), /heart rate asleep 9 bpm above your normal,4h 30m asleep/);
  assert.ok(night(N, d, { hrv: 5, hr: 110, dur: 3 }).rec >= 1); assert.ok(night(N, d, { hrv: 200, hr: 38, dur: 10 }).rec <= 99);
});
test('a person is only compared with themselves: twice the HRV of someone else changes nothing', () => {
  const a = usual(30), b = Object.fromEntries(Object.entries(usual(30)).map(([d, x]) => [d, { ...x, hrv: x.hrv * 2 }]));
  assert.equal(night(a, day(30), { hrv: 44 }).rec, night(b, day(30), { hrv: 88 }).rec);
});
test('one missing measure is filled by the other; with neither there is no score', () => {
  const N = usual(30), d = day(30);
  const x = night(N, d, { hrv: null, hr: 60 }); assert.ok(x.rec < 67); assert.match(hkWhy(x).join(), /no HRV last night/);
  const n = night(N, d, { hrv: null, hr: null }); assert.equal(n.rec, null); assert.equal(n.learn, false); assert.equal(n.sleep.dur, 7.5);
});
test('over many ordinary nights most are green and few are red', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()), N = {}, c = { g: 0, y: 0, r: 0 };
  for (let i = 0; i < 1000; i++) { const st = g(); N[day(i)] = { s: 0, e: 0, dur: 7.2 + g() * 0.9, light: 4, deep: 1, rem: 2, awake: 0, hrv: 48 * Math.exp(0.12 * st + 0.12 * g()), hr: 56 - 1.8 * st + 1.8 * g() }; const x = hkScore(N, day(i)); if (x.rec != null) c[x.lvl]++; }
  const all = c.g + c.y + c.r; assert.ok(c.g / all > 0.5 && c.g / all < 0.8, JSON.stringify(c)); assert.ok(c.r / all > 0.005 && c.r / all < 0.12, JSON.stringify(c));
  console.log('1000 made-up nights', JSON.stringify(c));
});
