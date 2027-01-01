// IRON's tempos against the exercise library: each one is readable, fits what the exercise's own instructions say,
// and nothing that is held, carried, jumped, thrown or stretched has one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (f) => fs.readFileSync(path.join(root, 'js', f), 'utf8').replace(/^"use strict";?\s*$/m, '');
// the library, the skill moves and the tempo file, without a page: everything else is a stand-in
const lib = read('01-data-exercises-plan-generator.js'), skills = read('26-skills.js');
const more = read('07-supps-habits-videos-sync.js').match(/const PAT_NEAR=\{[\s\S]*?\};/)[0] + '\n' + read('11-more-exercises.js');
const stub = `var YT = {}, AR = {}, document = { addEventListener() {}, querySelectorAll: () => [] }, localStorage = { getItem: () => null, setItem() {} }, IC = {}; function LA(en) { return en; }`;
const ctx = vm.createContext({ console, setTimeout, clearTimeout });
vm.runInContext([stub, lib, more, skills.slice(0, skills.indexOf('/* focus areas')), read('48-tempo.js'), 'globalThis.out = { E, META, TP_PAT, TP_EX, TP_OWN, TP_W, tempoDef, tempoRep, tpParse, tpPhases };'].join('\n'), ctx);
const { E, META, TP_EX, TP_OWN, TP_W, tempoDef, tempoRep, tpParse, tpPhases } = ctx.out;
const ids = Object.keys(E), of = (id) => tempoDef(id, 'acc', false).split('-');

test('every lift has a readable tempo of a sensible length, and only lifts have one', () => {
  for (const id of ids) {
    const t = tempoDef(id, 'main', true), t0 = tempoDef(id, 'acc', false), pat = META[id] && META[id].pat;
    for (const x of [t, t0]) if (x) { assert.ok(tpParse(x), id + ' ' + x); const s = tempoRep(x); assert.ok(s >= 3 && s <= 7, `${id}: ${s} s a rep`); }
    if (E[id].t || pat === 'cardio' || pat === 'power' || pat === 'carry') assert.equal(t0, '', id + ' should have no tempo');
    if (/jump|swing|slam|throw|hop|bound|carry|hold|hang\b|stretch/i.test(E[id].n) && !/calf/i.test(E[id].n)) assert.equal(t0, '', `${id} (${E[id].n}) should have no tempo`);
    if (META[id] && META[id].main && pat !== 'power' && id !== 'kbSwing') assert.ok(t0, id + ' is a main lift without a tempo');
  }
  for (const id of [...Object.keys(TP_EX), ...Object.keys(TP_OWN)]) assert.ok(E[id], 'unknown exercise ' + id);
  for (const w of Object.values(TP_OWN)) w.forEach((x) => assert.ok(TP_W[x], x));
});

test('the tempo never contradicts the exercise’s own instructions', () => {
  for (const id of ids) {
    if (!tempoDef(id, 'acc', false)) continue; const c = E[id].n + '. ' + E[id].c, [dn, pause, up, hold] = of(id), at = (re) => { const m = c.match(re); return m && +m[1]; };
    const low = at(/(\d)(?:-second| s| seconds) (?:lower|return|down)/i) || at(/lower over (\d) seconds/i) || at(/(\d) seconds down/i); if (low) assert.equal(+dn, low, `${id}: ${c}`);
    const stretch = at(/(\d)-second pause in the bottom/i); if (stretch) assert.equal(+pause, stretch, `${id}: ${c}`);
    const top = at(/(\d)-second (?:squeeze|pause\.?$)/i); if (top && !stretch) assert.equal(+hold, top, `${id}: ${c}`);
    if (/slow(ly)? (lower|return|way down|down)|(lower|return|open|close)[a-z ]* slowly/i.test(c)) assert.ok(+dn >= 3, `${id}: ${c}`);
    if (/(up|out|in) slowly/i.test(c)) assert.ok(+up >= 2, `${id}: ${c}`);
    if (/pause at (the )?top|squeeze at the top|1-second squeeze|to the ears, pause/i.test(c)) assert.ok(+hold >= 1, `${id}: ${c}`);
    if (/pause at the bottom|bottom stretch/i.test(c)) assert.ok(+pause >= 1, `${id}: ${c}`);
  }
});

test('a fast lift is only for main lifts in heavy weeks', () => {
  assert.equal(tempoDef('bbSquat', 'main', true), '2-0-x-0');
  assert.equal(tempoDef('bbSquat', 'main', false), '3-0-1-0');
  assert.equal(tempoDef('bbSquat', 'acc', true), '3-0-1-0');
  assert.equal(tempoDef('bbDeadlift', 'main', true), '2-1-x-0');
  for (const id of ids) assert.ok(!tempoDef(id, 'sec', true).includes('x'), id);
});

test('the words fit the movement and leave out counts of zero', () => {
  const say = (id, t) => tpPhases(id, t).map((q) => q.w + ' ' + (q.x ? 'fast' : q.s)).join(', ');
  assert.equal(say('bbSquat', '3-1-1-0'), 'Lower 3, Pause 1, Lift 1');
  assert.equal(say('ngPulldown', '3-0-1-0'), 'Return 3, Pull 1');
  assert.equal(say('bbBench', '2-0-x-0'), 'Lower 2, Press fast');
  assert.equal(say('bbBench', '31x0'), '');
});
