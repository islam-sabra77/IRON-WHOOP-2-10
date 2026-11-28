"use strict";
/* ---------- SKILLS: things you want to get better at ----------
   Pick focus areas (grip, pull-ups, calisthenics, balance, core, power, rotation, carries) in the
   questionnaire or the Plan tab. Each training day then gets a few progression moves for them,
   as their own "Skills" section or inside the strength section, matched to the day, your level,
   your equipment and any injury. Sets are logged like any lift, and every move has a demo video. */

/* new moves: id: [name, cue, seconds if timed (0 = reps), each side, equipment, injuries to avoid, video] */
const SK_NEW = {
  platePinch: ['Plate pinch hold', 'Pinch two plates together, smooth sides out, arms by your sides. Hold tall.', 20, 0, 'gym', 'wr', 'jFTV3DQf3HE'],
  towelHang: ['Towel hang', 'Loop two towels over a pull-up bar, grip one in each hand and hang with active shoulders.', 20, 0, 'bw', 'sh,el,wr', 'tTeAcQdG73s'],
  wristRoller: ['Wrist roller', 'Arms straight in front, roll the weight all the way up, then lower it slowly.', 0, 0, 'gym', 'wr,el', 'gUYXMoBpT8o'],
  gripper: ['Hand gripper squeezes', 'Close the gripper fully, pause a second, open slowly. Use one you can close 10-15 times.', 0, 1, 'band', 'wr', '14BjGShRiMs'],
  dbHold: ['Heavy dumbbell hold', 'The heaviest dumbbells you can hold with straight arms. Shoulders down, stand tall.', 30, 0, 'db', '', 'RJf3s7r6GPU'],
  wristCurl: ['Dumbbell wrist curl', 'Forearms on your thighs, palms up. Curl the wrist up, lower slowly.', 0, 1, 'db', 'wr', 'JtZ_iT8rn70'],
  revWrist: ['Reverse wrist curl', 'Palms down, lift the back of the hand, lower over 3 seconds.', 0, 1, 'db', 'wr', 'krZ6pWGZ8xo'],
  fingerExt: ['Band finger extensions', 'Rubber band around the fingers and thumb. Open the hand wide, close slowly.', 0, 1, 'band', '', 'x0PFZZVOGpk'],
  scapPull: ['Scapular pull-up', 'Hang with straight arms. Pull the shoulder blades down and back to rise an inch, lower slowly.', 0, 0, 'bw', 'sh', 'XIkPI-_80r4'],
  negPullup: ['Negative pull-up', 'Jump or step up to chin over the bar, then lower for 4-5 seconds to a dead hang.', 0, 0, 'bw', 'sh,el', '3w8Pnbl70SQ'],
  bandPullup: ['Band-assisted pull-up', 'Band looped on the bar under a knee or foot. Full range, chest toward the bar.', 0, 0, 'band', 'sh,el', '4yE-XGDWJPg'],
  flexHang: ['Flexed-arm hang', 'Chin above the bar, elbows tight to the ribs. Hold, then lower slowly.', 15, 0, 'bw', 'sh,el', 'QXVQfPFmbSI'],
  archerPull: ['Archer pull-up', 'Wide grip. Pull toward one hand while the other arm straightens out.', 0, 1, 'bw', 'sh,el', '_LGLKUiQH5k'],
  lsitTuck: ['Tuck L-sit', 'Hands on parallettes, blocks or a bench edge. Push down, lift the hips, tuck the knees.', 15, 0, 'bw', 'wr,sh', 'PLffPwepgiY'],
  lsit: ['L-sit', 'Legs straight out in front, push the floor away, shoulders down.', 10, 0, 'bw', 'wr,sh,hm', 'D0omyxhQmbc'],
  wallHS: ['Wall handstand hold', 'Chest facing the wall, walk the feet up, arms locked, push tall through the shoulders.', 30, 0, 'bw', 'wr,sh,nk,el', 'ojAabVC9an8'],
  pseudoPlanche: ['Pseudo planche push-up', 'Hands by the hips, fingers turned out. Lean forward and keep the lean as you lower.', 0, 0, 'bw', 'wr,sh,el', 'VJd_q5w-VeY'],
  dipSupport: ['Dip bar support hold', 'Arms locked on the dip bars, shoulders pushed down, body still.', 20, 0, 'bw', 'sh,el,wr,pc', '_vPttkLHZMw'],
  crow: ['Crow pose', 'Knees high on the backs of the arms, lean forward until the feet lift.', 15, 0, 'bw', 'wr', '2uBjpDLf8bw'],
  starReach: ['Single-leg star reach', 'Stand on one leg. Reach the other foot forward, to the side and back, touch lightly, return.', 0, 1, 'bw', 'an', 'UoMSMdMKfBY'],
  heelToe: ['Heel-to-toe walk', 'Walk a straight line, heel touching toes each step, eyes ahead. Backwards to progress.', 30, 0, 'bw', '', 'eghMLTn8tDc'],
  slHopStick: ['Single-leg hop and stick', 'Small hop forward, land soft on the same leg and hold still for 2 seconds.', 0, 1, 'bw', 'kn,an,ac,ft', '3_QHB0B9JyU'],
  hangKnee: ['Hanging knee raise', 'Hang, curl the pelvis up to bring the knees to the chest, lower slowly. No swinging.', 0, 0, 'bw', 'sh', 'l7OroezzX9k'],
  mbRotThrow: ['Medicine ball rotational throw', 'Side-on to a wall. Rotate from the hips and throw hard, catch and reset.', 0, 1, 'gym', 'lb,sh', 'hO2tKuMMoFU'],
  latBound: ['Lateral bounds', 'Push off one leg sideways, land soft on the other and stick it.', 0, 1, 'bw', 'kn,an,gr,ac', 'Hc9_FQgIeeg'],
  pogo: ['Pogo hops', 'Small, quick hops on the balls of the feet, knees nearly straight.', 0, 0, 'bw', 'ac,an,kn,ft', 'j0nl5dWuqN4'],
  kbRack: ['Kettlebell front-rack carry', 'Kettlebell held at the chest, elbow tucked. Walk tall without leaning.', 30, 1, 'kb', '', 'jumVlXfY1Pc'],
  ohCarry: ['Overhead carry', 'Weight locked out overhead, ribs down, slow steps.', 20, 1, 'db', 'sh,nk,lb', '54POVWkWjEs'],
};
Object.keys(SK_NEW).forEach((id) => { const [n, c, t, u, eq, av, yt] = SK_NEW[id];
  E[id] = Object.assign({ n, c, bw: eq === 'bw' ? 1 : undefined }, t ? { t: 1, s: t } : {}, u ? { u: 1 } : {}); if (eq === 'bw') E[id].bw = 1; else delete E[id].bw;
  if (id === 'wristRoller') E[id].unit = 'rounds';
  YT[id] = yt; });

/* focus areas: moves from easiest (1) to hardest (3) with [move, level, sets, reps or seconds] */
const SKF = {
  grip: { n: 'Grip strength', e: '✊', fit: ['upper', 'full', 'travel', 'lower'], d: 'Hangs, holds, carries and forearm work', m: [['deadHang', 1, 3, 30], ['farmer', 1, 3, 40], ['dbHold', 1, 3, 30], ['platePinch', 1, 3, 20], ['gripper', 1, 3, 12], ['wristCurl', 1, 2, 15], ['revWrist', 1, 2, 15], ['fingerExt', 1, 2, 20], ['towelHang', 2, 3, 20], ['wristRoller', 2, 3, 2], ['revCurl', 2, 3, 12], ['suitcase', 1, 3, 30]] },
  pullup: { n: 'Pull-ups', e: '🧗', fit: ['upper', 'full', 'travel'], d: 'From your first pull-up to more reps and harder versions', m: [['scapPull', 1, 3, 8], ['flexHang', 1, 3, 15], ['negPullup', 1, 3, 4], ['bandPullup', 1, 3, 6], ['invRow', 1, 3, 10], ['assistPull', 1, 3, 8], ['deadHang', 1, 3, 30], ['pullup', 2, 4, 5], ['chinup', 2, 3, 6], ['archerPull', 3, 3, 3]] },
  calis: { n: 'Calisthenics', e: '🤸', fit: ['upper', 'full', 'travel'], d: 'L-sits, handstands, dips and harder push-ups', m: [['hollow', 1, 3, 25], ['lsitTuck', 1, 3, 15], ['dipSupport', 1, 3, 20], ['pikePU', 1, 3, 8], ['crow', 1, 3, 15], ['declinePU', 1, 3, 10], ['diamondPU', 2, 3, 10], ['lsit', 2, 3, 10], ['wallHS', 2, 3, 30], ['pseudoPlanche', 2, 3, 8], ['dips', 2, 3, 8], ['archerPU', 3, 3, 5], ['boxPistol', 2, 3, 5]] },
  balance: { n: 'Balance and stability', e: '⚖️', fit: ['lower', 'full', 'travel'], d: 'Single-leg control for knees, ankles and sport', m: [['slBalance', 1, 3, 30], ['heelToe', 1, 2, 30], ['starReach', 1, 2, 6], ['slRDL', 1, 3, 8], ['skater', 2, 3, 6], ['slHopStick', 2, 3, 5], ['tgu', 2, 2, 2]] },
  core: { n: 'Core strength', e: '🧱', fit: ['upper', 'lower', 'full', 'travel'], d: 'Bracing, anti-rotation and hanging core work', m: [['deadBug', 1, 3, 8], ['plank', 1, 3, 30], ['sidePlank', 1, 3, 30], ['pallof', 1, 3, 10], ['birdDog', 1, 3, 6], ['hangKnee', 1, 3, 10], ['copen', 2, 3, 20], ['abWheel', 2, 3, 8], ['hangLegRaise', 3, 3, 8]] },
  power: { n: 'Explosive power', e: '⚡', fit: ['lower', 'full'], d: 'Jumps, throws and swings for speed and athleticism', m: [['kbSwing', 1, 3, 12], ['pogo', 1, 3, 20], ['broadJump', 1, 3, 4], ['boxJump', 1, 3, 5], ['latBound', 1, 3, 5], ['medBallSlam', 1, 3, 8], ['jumpSquat', 2, 3, 6], ['slHopStick', 2, 3, 5]] },
  rotation: { n: 'Rotation for sport', e: '🎾', fit: ['upper', 'lower', 'full'], d: 'Padel, tennis, golf: rotate hard and resist rotation', m: [['pallof', 1, 3, 10], ['woodchop', 1, 3, 10], ['mbRotThrow', 1, 3, 6], ['latLunge', 1, 3, 8], ['bandER', 1, 2, 12], ['landmineRot', 2, 3, 8]] },
  carry: { n: 'Loaded carries', e: '🏋️', fit: ['lower', 'full', 'upper'], d: 'Real-world strength: carry heavy things well', m: [['farmer', 1, 3, 40], ['suitcase', 1, 3, 30], ['kbRack', 1, 3, 30], ['ohCarry', 2, 3, 20], ['sledPush', 2, 4, 20], ['tgu', 2, 2, 2]] },
};
const SK_OF = {}; Object.keys(SKF).forEach((f) => SKF[f].m.forEach(([id]) => { (SK_OF[id] = SK_OF[id] || []).push(f); }));
const SK_MODES = [['section', 'Own section', 'A Skills part after strength, like mobility and stretching'], ['blend', 'Inside strength', 'Skill moves added at the end of your strength work'], ['off', 'Off', 'Keep the focus areas but no skill work for now']];

function skillCfg() { const a = (S.prof && S.prof.ans) || {}, s = S.skills || {};
  return { focus: (s.focus || a.skills || []).filter((f) => SKF[f]), mode: s.mode || a.skillMode || 'section', mins: +(s.mins || a.skillMins || 10) }; }
function skillSet(k, v) { const a = S.prof && S.prof.ans; if (a) { a[{ focus: 'skills', mode: 'skillMode', mins: 'skillMins' }[k]] = v; if (S.skills) delete S.skills[k]; } else { S.skills = S.skills || {}; S.skills[k] = v; } save(); }
const skAvoid = (id, inj) => { const x = SK_NEW[id]; if (x && x[5] && x[5].split(',').some((j) => inj.has(j))) return true; const m = META[id]; return !!(m && m.av.some((j) => inj.has(j))); };
const skEq = (id) => (SK_NEW[id] ? SK_NEW[id][4] : META[id] ? META[id].eq : 'bw');

/* the day's skill moves */
function skillFor(d) {
  const cfg = skillCfg(), t = T[tplOf(d)];
  if (!t || cfg.mode === 'off' || !cfg.focus.length || !t.blocks || readyOf(d) === 'r') return [];
  const a = (S.prof && S.prof.ans) || {}, L = Math.max(1, Math.min(3, +a.exp || 1)), eqs = a.equip ? eqList(a.equip) : eqList('gym'), inj = injOn(d), ph = phaseOf(d);
  const n = Math.max(1, Math.min(4, Math.round(cfg.mins / 5)));
  const ws = sunOf(d), trainDays = [...Array(7)].map((_, i) => addD(ws, i)).filter((x) => { const k = tplOf(x); return k && T[k] && T[k].blocks; }), di = Math.max(0, trainDays.indexOf(d)), wk = weekNo(d);
  let fits = cfg.focus.filter((f) => SKF[f].fit.includes(t.k)); if (!fits.length) fits = cfg.focus.slice();
  const out = [], used = new Set();
  for (let i = 0; i < n; i++) {
    const f = fits[(di + i) % fits.length], ok = SKF[f].m.filter(([id, lvl]) => E[id] && lvl <= L && eqs.includes(skEq(id)) && !skAvoid(id, inj) && !used.has(id));
    if (!ok.length) continue;
    // rotate through the list week by week, harder moves showing up more as you progress
    const pick = ok[(wk + di + i * 3) % ok.length], [id, , sets0, reps0] = pick; used.add(id);
    const e = E[id], slot = 'k' + out.length;
    let sets = sets0; if (ph.deload) sets = 2; if (readyOf(d) === 'y') sets = Math.max(1, sets - 1);
    const reps = e.t ? reps0 + (ph.deload ? 0 : ph.off * 5) : String(reps0 + (ph.deload || e.unit ? 0 : ph.off));
    out.push({ slot, base: id, ex: exAt(d, slot, id), role: e.t ? 'coreT' : 'coreR', focus: f, rx: { sets, reps, rir: '2', rest: f === 'power' ? 75 : 60 } });
  }
  return out;
}
const skillSecs = (d) => skillFor(d).reduce((s, it) => s + blockSecs({ items: [it] }), 0);
function skillHTML(d, u, est) {
  const cfg = skillCfg(), items = skillFor(d); if (!items.length) return '';
  const c = COLORS.sk, tags = [...new Set(items.map((it) => SKF[it.focus].e + ' ' + SKF[it.focus].n))].join(' · ');
  const cards = items.map((it, i) => `<div class="block" style="--c:${c}">${exCard(d, it, { label: 'K' + (i + 1), block: { items: [it], key: 'sk' }, c, idx: 0 })}</div>`).join('');
  if (cfg.mode === 'blend') return isCol('str') ? '' : `<div class="skblend" style="--c:${c}"><span>Skill work · ${esc(tags)}</span></div>${cards}`;
  return secHead('K', 'Skills', c, u.sk || [0, 0], mins(est.sk || 0), '', 'sk') + (isCol('sk') ? csum(items.map((it, i) => ({ l: 'K' + (i + 1), n: E[it.ex].n, a: setsDone(d, it), b: it.rx.sets })), c, 'sk') : `<p class="sktags">${esc(tags)}</p>${cards}`);
}

/* ---------- choosing focus areas: Plan tab card and the questionnaire step ---------- */
function skillCard() {
  const cfg = skillCfg();
  return `<div class="card" id="skillcard"><h4 class="disp" style="font-size:22px;margin:0 0 4px">Skills to improve</h4>
  <p class="muted" style="font-size:14px;margin:0 0 8px">Pick what you want to get better at. Training days get a few progression moves for it, matched to your level, equipment and injuries.</p>
  <div class="skgrid">${Object.keys(SKF).map((f) => `<button class="skopt ${cfg.focus.includes(f) ? 'on' : ''}" data-a="sktog" data-v="${f}" aria-pressed="${cfg.focus.includes(f)}"><span>${SKF[f].e}</span><b>${SKF[f].n}</b><small>${SKF[f].d}</small></button>`).join('')}</div>
  <label class="fl2">How to fit it in</label><div class="obrow wrap">${SK_MODES.map(([k, l, s]) => `<button class="obopt ${cfg.mode === k ? 'on' : ''}" data-a="skmode" data-v="${k}"><b>${l}</b><span>${s}</span></button>`).join('')}</div>
  <label class="fl2">Time per session</label><div class="chipsrow">${[5, 10, 15, 20].map((m) => `<button class="mini ${cfg.mins === m ? 'on' : ''}" data-a="skmins" data-v="${m}">${m} min</button>`).join('')}</div></div>`;
}
function skillObHTML(head, ch) {
  const a = UI.ob.a; a.skillMode = a.skillMode || 'section'; a.skillMins = a.skillMins || 10;
  return head('Skills to improve', 'Optional. Pick anything you want to get better at, like grip or your first pull-up. You can change this any time in the Plan tab.')
    + `<div class="obrow wrap">${Object.keys(SKF).map((f) => ch('skills', f, SKF[f].e + ' ' + SKF[f].n, SKF[f].d, true)).join('')}</div>`
    + ((a.skills || []).length ? `<label class="fl2">How to fit it in</label>${SK_MODES.slice(0, 2).map(([k, l, s]) => ch('skillMode', k, l, s)).join('')}<label class="fl2">Time per session</label><div class="obrow">${[5, 10, 15].map((m) => ch('skillMins', m, m + ' min')).join('')}</div>` : '');
}
/* swaps: other moves from the same focus areas */
function skillAlts(base, cur) { const fs = SK_OF[base] || SK_OF[cur] || [], inj = injOn(UI.date || todayS()), out = [];
  fs.forEach((f) => SKF[f].m.forEach(([id]) => { if (id !== cur && E[id] && !out.includes(id) && !skAvoid(id, inj)) out.push(id); })); return out.slice(0, 8); }

document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v;
  if (a === 'sktog') { const f = skillCfg().focus.slice(), i = f.indexOf(v); if (i >= 0) f.splice(i, 1); else f.push(v); skillSet('focus', f); rerender(); toast(i >= 0 ? SKF[v].n + ' removed' : SKF[v].n + ' added to your training days'); }
  if (a === 'skmode') { skillSet('mode', v); rerender(); }
  if (a === 'skmins') { skillSet('mins', +v); rerender(); } });
