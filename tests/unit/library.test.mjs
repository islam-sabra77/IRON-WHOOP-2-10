// The whole exercise library, read the way the app reads it: every move is complete, can be found and added in every
// picker, works in a coach's plan, and the automatic plans keep to the moves meant for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// every script in its order, with a page that answers anything: nothing here draws
const noop = () => {}, page = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : page()), set: () => true, apply: () => page(), construct: () => page() });
const store = { getItem: () => null, setItem: noop, removeItem: noop }, watcher = class { observe() {} };
const ctx = vm.createContext({ console, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, localStorage: store, sessionStorage: store, document: page(), navigator: { userAgent: '', language: 'en' }, location: { href: 'https://iron.test/', search: '', hash: '', hostname: 'iron.test' }, matchMedia: () => ({ matches: false, addEventListener: noop }), addEventListener: noop, fetch: async () => ({ ok: false }), URL, URLSearchParams, TextEncoder, TextDecoder, crypto: globalThis.crypto, history: { replaceState: noop }, performance, requestAnimationFrame: noop, MutationObserver: watcher, IntersectionObserver: watcher, ResizeObserver: watcher });
ctx.window = ctx; ctx.self = ctx;
for (const f of fs.readdirSync(path.join(root, 'js')).filter((x) => x.endsWith('.js') && x !== '99-boot.js').sort()) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8').replace(/^"use strict";?\s*$/m, ''), ctx, { filename: f });
const run = (s) => JSON.parse(vm.runInContext(`JSON.stringify(${s})`, ctx));
const { E, META, XM, YT, kit, ar, part, mus, eq, rank } = run(`(() => { const ids = Object.keys(E), by = (f) => Object.fromEntries(ids.map((id) => [id, f(id)])); return { E, META, XM, YT, kit: MV_KIT, ar: by((id) => AR[E[id].n] || ''), part: by((id) => libPart(id)[0]), mus: by(libMus), eq: by(libEq), rank: by(libRank) }; })()`);
const ids = Object.keys(E).filter((id) => id !== 'rampUp');
const find = (q, p, k) => run(`libFind(${JSON.stringify(q)}, ${JSON.stringify(p || 'all')}, ${JSON.stringify(k || '')})`);
const say = (l) => l.slice(0, 20).join(', ');
const none = (l, what) => assert.equal(l.length, 0, `${l.length} ${what}: ${say(l)}`);

test('every move has a name, an instruction, an Arabic name, a video, equipment, a part of the body and muscles', () => {
  const joints = new Set(run('Object.keys(INJ)')), muscles = new Set(run('Object.keys(MUSC_NAME)')), pats = new Set(run('Object.keys(PAT_MUSC)')), kits = new Set(run('Object.keys(LIB_KIT)'));
  assert.ok(ids.length >= 1230, ids.length + ' moves');
  none(ids.filter((id) => !E[id].n || E[id].n.length > 60 || id.length > 24), 'names missing or too long');
  none(ids.filter((id) => !E[id].c), 'without an instruction');
  none(ids.filter((id) => !/[\u0600-\u06FF]/.test(ar[id])), 'without an Arabic name');
  none(ids.filter((id) => !/^[\w-]{11}$/.test(YT[id] || '')), 'without a video');
  none(ids.filter((id) => !kits.has(kit[id])), 'without equipment');
  none(ids.filter((id) => part[id] === 'all'), 'without a part of the body');
  none(ids.filter((id) => !mus[id].p.length || [...mus[id].p, ...mus[id].s].some((m) => !muscles.has(m))), 'without muscles');
  none(ids.filter((id) => !eq[id]), 'without a kind of place to train');
  none(Object.keys(META).filter((id) => !E[id] || !pats.has(META[id].pat) || ![1, 2, 3].includes(META[id].lvl) || META[id].av.some((j) => !joints.has(j))), 'with an unknown movement, level or joint');
  none(Object.keys(XM).filter((id) => !/^[wms]+$/.test(XM[id].k) || !(XM[id].dose > 0) || XM[id].av.some((j) => !joints.has(j))), 'drills with an unknown kind, dose or joint');
  none(ids.filter((id) => E[id].t && !(E[id].s > 0) && !META[id]), 'timed drills without seconds');
  const own = run('Object.entries(MV_MUSC_OWN).filter(([, m]) => !m.p.length).map((x) => x[0])'); none(own, 'with empty muscles');
});

test('no move is there twice', () => {
  const twins = new Set(['glBridgeW', 'tkeMob']); // warm-up versions of a move that is also an exercise: lists show the move once
  const seen = {}; ids.filter((id) => !twins.has(id)).forEach((id) => { const k = E[id].n.toLowerCase().replace(/[^a-z0-9]/g, '') + kit[id]; (seen[k] = seen[k] || []).push(id); });
  none(Object.values(seen).filter((l) => l.length > 1), 'names used twice');
  const vids = {}; ids.forEach((id) => { (vids[YT[id]] = vids[YT[id]] || []).push(id); });
  const shared = Object.values(vids).filter((l) => l.length > 1); assert.ok(shared.length <= 8 && shared.every((l) => l.length === 2), 'videos shared by different moves: ' + JSON.stringify(shared));
});

test('every move is in the lists: with no words, in its part, with its equipment, and by its name in both languages', () => {
  const all = new Set(find('')); none(ids.filter((id) => !all.has(id) && !['glBridgeW', 'tkeMob'].includes(id)), 'not in the full list');
  const groups = run('LIB_EQG.map((g) => g[0]).filter(Boolean)'), inKit = new Set(groups.flatMap((g) => find('', 'all', g))); none([...all].filter((id) => !inKit.has(id)), 'under no equipment filter');
  const parts = run('LIB_PARTS.map((g) => g[0]).slice(1)'), inPart = new Set(parts.flatMap((g) => find('', g))); none([...all].filter((id) => !inPart.has(id)), 'under no part of the body');
  const miss = run(`Object.keys(E).filter((id) => id !== 'rampUp' && ![E[id].n, AR[E[id].n]].every((q) => libFind(q, 'all', '').slice(0, 12).some((x) => E[x].n === E[id].n)))`); none(miss, 'not among the first 12 for their own name');
});

test('the search finds moves by equipment, muscle, movement and the other names people use', () => {
  const has = (q, n, ...want) => { const l = find(q); assert.ok(l.length >= n, `${q}: ${l.length}`); want.forEach((id) => assert.ok(l.slice(0, 12).includes(id), `${q}: ${id} is not near the top (${say(l)})`)); };
  has('Barbell', 150, 'bbSquat', 'bbBench', 'bbRow'); has('بار', 150, 'bbSquat'); has('kettlebell', 60); has('kb swing', 3, 'kbSwing'); has('landmine', 20); has('trx', 15); has('medicine ball', 10); has('dumbell', 100);
  has('squat', 50, 'bbSquat'); has('bench press', 8, 'bbBench'); has('deadlift', 30, 'bbDeadlift'); has('rdl', 15, 'bbRDL'); has('push up', 20, 'pushup'); has('pushup', 20, 'pushup'); has('push-ups', 20, 'pushup'); has('pull down', 5, 'ngPulldown'); has('military press', 1, 'ohp');
  has('biceps', 30, 'bbCurl'); has('calves', 10, 'standCalf'); has('stretch', 40); has('warm up', 30); has('سكوات', 50, 'bbSquat'); has('ضغط الصدر', 20); has('إطالة', 40); has('اطاله', 40);
  assert.deepEqual(find('zzzz'), []); assert.ok(find('').length > 1200);
  const top = find('chest').slice(0, 10); assert.ok(top.every((id) => mus[id].p.includes('chest')), say(top));
  const top2 = find('barbell').slice(0, 20); assert.ok(top2.every((id) => rank[id] === 0), 'well-known barbell lifts come first');
});

test('a coach can send any move: the client’s app keeps each one with its numbers', () => {
  const lost = run(`(() => { const all = Object.keys(E).filter((id) => id !== 'rampUp'), lost = [];
    S.coachClients = [{ id: 'c1', n: 'Omar', data: { ans: { equip: 'gym', goal: 'muscle' } } }]; UI.cm = { cid: 'c1' };
    for (let i = 0; i < all.length; i += 12) { const ids = all.slice(i, i + 12), t = { n: 'A', f: '', k: 'full', mob: 'p_full', wu: 'p_full', blocks: [], core: [], cardio: { none: 1 } };
      ids.forEach((id) => { const r = bxRole(id, t, 's'); t.blocks.push({ i: [[id, r, 0, bxDef(id, r)]] }); });
      const got = cmCheckPlan({ plan: { tpls: { s1: t }, map: { 0: 's1' }, mob: {}, wu: {} } }), b = got ? got.plan.tpls.s1.blocks : [];
      ids.forEach((id, j) => { const x = b[j] && b[j].i[0]; if (!x || x[0] !== id || !x[3] || !(x[3].s > 0) || !x[3].r || (E[id].t && !(+x[3].r >= 5))) lost.push(id); }); } return lost; })()`);
  none(lost, 'lost or without numbers');
});

test('automatic plans, drills and swaps only use the moves meant for them', () => {
  const bad = run(`(() => { const bad = new Set(), note = (id) => { if (!E[id] || (META[id] && META[id].x) || (!META[id] && XM[id] && XM[id].x)) bad.add(id); };
    for (const equip of ['gym', 'home', 'none']) for (const exp of [1, 2, 3]) for (const goal of ['muscle', 'strength', 'fat', 'health']) for (const inj of [[], ['lb'], ['sh', 'kn'], ['wr', 'el']]) for (const days of [[0, 2], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4, 5]]) {
      const a = { equip, exp, goal, inj, days, len: 75, pushups: 20, squats: 30, plank: 60 }, P = buildPlan(a);
      Object.values(P.tpls).forEach((t) => { t.blocks.forEach((b) => b.i.forEach((x) => { note(x[0]); if (META[x[0]] && META[x[0]].av.some((j) => inj.includes(j))) bad.add('injury ' + x[0]); })); t.core.forEach((x) => note(x[0])); }); Object.values(P.rot).forEach(note);
      const al = inAllowed(a, P.sc); al.lift.concat(al.core).forEach(note); }
    Object.keys(META).forEach((id) => { const s = injSafeFor(id, new Set(['lb'])); if (s) note(s); }); return [...bad]; })()`);
  none(bad, 'picked automatically');
});

test('a move that is swapped gets others like it', () => {
  const few = run(`(() => { UI.date = todayS(); return Object.keys(META).filter((id) => { const l = altsFor('s0-0', id, id); return l.length < 5 || l.some((x) => !E[x] || x === id); }); })()`);
  none(few, 'without five replacements');
});
