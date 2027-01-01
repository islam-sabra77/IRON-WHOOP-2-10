"use strict";
/* =====================================================================
   TEMPO: how fast each repetition goes
   A tempo is four counts in seconds, always in the same order: lower, pause, lift, hold ("3-1-1-0"); x means as fast
   as you can. Every lift gets one: the coach's own if there is one (rx.co.t), otherwise IRON's.
   Research finds little difference between tempos as long as the weight stays under control (Enes 2025, ACSM 2026),
   so IRON keeps to one steady rhythm: about 3 seconds down and 1 up, a hold where the squeeze or stretch is the point,
   and a fast lift only for main lifts in heavy weeks (deliberately slow lifting builds less strength: Hermes 2023).
   Holds, carries, cardio, jumps, throws, swings, stretches and warm-ups have no tempo.
   blocksFor, coreFor and skillFor put the day's tempo on each item as rx.t; the Train page, the full-screen workout,
   the coach's plan builder and the time estimate all read it from there.
   ===================================================================== */
const TP_PAT = { squat: '3-0-1-0', hinge: '3-0-1-0', lunge: '3-0-1-0', glute: '2-0-1-1', quad: '3-0-1-0', ham: '3-0-1-0', calf: '2-1-1-1', tib: '3-0-1-1', abd: '2-0-1-1', add: '2-0-1-1',
  hpush: '3-0-1-0', vpush: '3-0-1-0', fly: '3-0-1-0', hpull: '2-0-1-1', vpull: '3-0-1-0', lat: '2-0-1-0', rear: '2-0-1-1', cuff: '3-0-2-0', shrug: '3-0-1-1', bi: '3-0-1-0', tri: '3-0-1-0', fore: '3-0-1-0', neck: '3-0-1-0', hipf: '2-0-1-1' };
/* moves whose own instructions ask for something else; '' = no tempo (its cue already says how, or it has no lowering) */
const TP_EX = { bbDeadlift: '2-1-1-0', sumoDL: '2-1-1-0', trapDL: '2-1-1-0', rackPull: '2-1-1-0', kbDeadlift: '2-1-1-0', pendlayRow: '2-1-1-0', gobletBox: '3-1-1-0', kbSwing: '', pullThrough: '2-0-1-0', backExt45: '2-0-1-1',
  sealRow: '3-0-1-1', pecDeck: '3-0-1-1', lowCableFly: '3-0-1-1', frontRaise: '3-0-1-0', yRaise: '2-0-2-0', proneY: '2-0-2-1', proneYTW: '2-0-2-0', bandPA: '2-0-1-1',
  ropePush: '2-0-1-0', bbCurl: '2-0-1-0', ropeHammer: '3-0-1-1', concCurl: '3-0-1-1', doorCurl: '3-0-2-0', revCurl: '3-0-2-0',
  legExt: '2-0-1-1', tke: '2-0-1-1', nordic: '', dbBridge: '2-0-1-1', bedThrust: '2-0-1-2', bridgeMarch: '', lungeKnee: '2-0-1-1', cableAdd: '2-0-1-0', cableAbd: '2-0-1-0', standCalf: '2-2-1-0',
  cableCrunch: '3-0-1-0', hangLegRaise: '3-0-1-0', legRaise: '3-0-1-0', revCrunch: '3-0-1-0', vUp: '3-0-1-0', hangKnee: '3-0-1-0',
  dbSwing: '', kbSaSwing: '', kbAltSwing: '', kbAmSwing: '', kbDblSwing: '', kbDeadSwing: '', jumpPull: '', negDips: '4-0-0-0', muscleUp: '', shrimp: '3-0-1-0', eccCalf: '3-0-1-0',
  pauseSq: '3-2-1-0', pauseFrontSq: '3-2-1-0', pauseDL: '2-1-1-0', gobletPause: '3-3-1-0', snatchDL: '2-1-1-0', cleanDL: '2-1-1-0', pauseBench: '3-1-1-0', boardPress: '3-1-1-0', bbFloorPress: '3-1-1-0', pausePU: '3-2-1-0', bandBench: '2-0-1-0', gripMach: '2-0-1-1', neckSide: '2-0-1-1',
  gripper: '3-0-1-1', wristCurl: '3-0-1-0', revWrist: '3-0-1-0', fingerExt: '3-0-1-0', scapPull: '3-0-1-0', bandPullup: '3-0-1-0', archerPull: '3-0-1-0', pseudoPlanche: '3-0-1-0' };
const tpParse = (t) => { const m = String(t || '').match(/^([0-9x])-([0-9x])-([0-9x])-([0-9x])$/); return m ? m.slice(1) : null; };
const tpSec = (c) => (c === 'x' ? 1 : +c);
/* IRON's tempo for a move in this job. strong: a main lift in a heavy week, for someone past the beginner stage */
function tempoDef(ex, role, strong) {
  const e = E[ex], m = META[ex]; if (!e || e.t) return '';
  const t = ex in TP_EX ? TP_EX[ex] : (m && TP_PAT[m.pat]) || ''; if (!t) return '';
  if (!strong || role !== 'main') return t;
  const p = t.split('-'); return ['2', p[1], 'x', p[3]].join('-');
}
/* heavy weeks: IRON's strength phase, or a strength goal on a coach's plan. Never in an easy week, after a break or around an injury */
function tempoStrong(ex, d) {
  const P = S.prof; if (!(P && P.sc && P.sc.lvl >= 2)) return false;
  const co = coPlan(); if (co ? coEasy(d) || !(P.ans && P.ans.goal === 'strength') : phaseOf(d).deload || phaseOf(d).s !== 'S') return false;
  return !comebackOf(d) && !injHit(ex, injOn(d)) && !injRampHit(ex, d);
}
/* the day's tempo, written on the item's own numbers */
function tempoSet(it, d) { const own = it.rx.co && tpParse(it.rx.co.t) && !(E[it.ex].t && it.ex !== it.base) ? it.rx.co.t : ''; it.rx.t = own || tempoDef(it.ex, it.role, tempoStrong(it.ex, d)); return it; }
/* seconds one repetition takes, for the time estimate; never quicker than a normal one */
function tempoRep(t) { const p = tpParse(t); return p ? Math.max(3.2, p.reduce((a, c) => a + tpSec(c), 0)) : 3.2; }
/* the seconds a day's tempos add over that normal pace */
function tempoExtra(d) {
  const add = (l) => Math.max(0, ...l.map((x) => x.rx.sets)) * l.reduce((a, x) => a + (E[x.ex].t ? 0 : rangeOf(x.rx.reps)[1] * (tempoRep(x.rx.t) - 3.2) * (E[x.ex].u ? 2 : 1)), 0);
  return blocksFor(d).reduce((a, b) => a + add(b.items), 0) + add(coreFor(d)) + skillFor(d).reduce((a, x) => a + add([x]), 0);
}

/* ---------- the words: a pulldown is pulled and returned, a squat is lowered and lifted ---------- */
const TP_W = { low: ['Lower', 'أنزل'], ret: ['Return', 'أرجع'], lift: ['Lift', 'ارفع'], press: ['Press', 'ادفع'], pull: ['Pull', 'اسحب'], sq: ['Squeeze', 'اضغط'], open: ['Open', 'افتح'], turn: ['Turn', 'دوّر'], ext: ['Extend', 'افرد'], stop: ['Pause', 'توقف'], hold: ['Hold', 'اثبت'], fast: ['fast', 'بسرعة'] };
const TP_UP = { hpush: 'press', vpush: 'press', tri: 'press', hpull: 'pull', vpull: 'pull', ham: 'pull', fly: 'sq', add: 'sq', abd: 'open', cuff: 'turn' };
const TP_BACK = { hpull: 1, vpull: 1, fly: 1, tri: 1, ham: 1, quad: 1, abd: 1, add: 1, rear: 1, cuff: 1 };
const TP_OWN = { legExt: ['ret', 'ext'], tke: ['ret', 'ext'], legPress: ['low', 'press'], hackSq: ['low', 'press'], singleLegPress: ['low', 'press'], machChest: ['ret', 'press'], incMach: ['ret', 'press'], bandPress: ['ret', 'press'], gluteKick: ['ret', 'lift'], cableCrunch: ['ret', 'sq'],
  assistPull: ['low', 'pull'], ghr: ['low', 'pull'], ballCurl: ['ret', 'pull'], ropePush: ['ret', 'press'], cableOHExt: ['ret', 'ext'], crossExt: ['ret', 'ext'], kickback: ['ret', 'ext'], skull: ['low', 'ext'], dbSkull: ['low', 'ext'], ohDbExt: ['low', 'ext'], facePull: ['ret', 'pull'], revPec: ['ret', 'open'], cRearFly: ['ret', 'open'], bandFacePull: ['ret', 'pull'], yRaise: ['low', 'lift'], proneY: ['low', 'lift'],
  spanishSq: ['low', 'lift'], sideLyingAbd: ['low', 'lift'], sideER: ['low', 'turn'], dbPullover: ['low', 'pull'], scapPull: ['low', 'pull'], bandPullup: ['low', 'pull'], archerPull: ['low', 'pull'], pseudoPlanche: ['low', 'press'], gripper: ['ret', 'sq'], fingerExt: ['ret', 'open'], bandPA: ['ret', 'pull'] };
function tpWords(ex) {
  const m = META[ex] || {}, o = TP_OWN[ex], back = TP_BACK[m.pat] && (m.eq === 'gym' || m.eq === 'band');
  return [o ? o[0] : back ? 'ret' : 'low', 'stop', o ? o[1] : TP_UP[m.pat] || 'lift', 'hold'];
}
/* the counts that are not zero, in order: { i: place in the tempo, w: word, s: seconds, x: fast } */
function tpPhases(ex, t) { const p = tpParse(t), w = tpWords(ex); return p ? p.map((c, i) => ({ i, w: LA(...TP_W[w[i]]), s: tpSec(c), x: c === 'x' })).filter((q) => q.s) : []; }
const tpCount = (q) => (q.x ? LA(...TP_W.fast) : `${q.s}${LA(' s', ' ث')}`);
const tpSay = (ph) => ph.map((q) => q.w + ' ' + (q.x ? LA(...TP_W.fast) : LA(`${q.s} second${q.s > 1 ? 's' : ''}`, `${q.s} ث`))).join(LA(', ', '، '));
/* the picture used everywhere: one bar per count, as long as it lasts, with its word under it */
const tpBars = (ph) => `<span class="tpbars">${ph.map((q) => `<span class="tp${q.i}" style="--w:${q.s}" data-p="${q.i}"><i><u></u></i><b>${esc(q.w)} <em>${esc(tpCount(q))}</em></b></span>`).join('')}</span>`;
/* on Train and in the full-screen workout, a tap counts the set for you */
function tempoHTML(it, where) {
  const ph = tpPhases(it.ex, it.rx.t); if (!ph.length) return '';
  return `<button class="tempo ${where || ''}" data-a="tempo" data-k="${it.slot}" data-raw aria-label="${esc(LA('Tempo: ', 'الإيقاع: ') + tpSay(ph) + LA('. Count it for me', '. عُدّ معي'))}">${tpBars(ph)}<span class="tpgo num" aria-hidden="true">${IC.play}</span></button>`;
}

/* ---------- the optional count: a tone and a buzz at each change, until the reps are done ---------- */
let TC = null, TC_T = null;
/* moves that begin by lowering; everything else starts with the lift */
const TP_DOWN = { squat: 1, hpush: 1, lunge: 1, fly: 1 }, TP_DOWN_EX = { bbRDL: 1, dbRDL: 1, slRDL: 1, bwSLRDL: 1, goodMorning: 1, backExt45: 1, dips: 1, closePU: 1, diamondPU: 1, benchDip: 1, cgBench: 1, skull: 1, dbSkull: 1, ohDbExt: 1, dbPullover: 1, spanishSq: 1, sissySq: 1, latStepDown: 1, ghr: 1, pikePU: 1, pseudoPlanche: 1, legRaise: 1 }, TP_UP_EX = { stepUp: 1, chairStep: 1 };
const tpDown = (ex) => !!(TP_DOWN_EX[ex] || (TP_DOWN[(META[ex] || {}).pat] && !TP_UP_EX[ex]));
function tempoGo(d, slot) {
  if (TC) { const same = TC.k === slot; tempoStop(); if (same) return; }
  const it = [...blocksFor(d).flatMap((b) => b.items), ...coreFor(d), ...skillFor(d)].find((x) => x.slot === slot); if (!it) return;
  let ph = tpPhases(it.ex, it.rx.t); if (!ph.length) return;
  if (!tpDown(it.ex)) { const n = ph.findIndex((q) => q.i >= 2); if (n > 0) ph = ph.slice(n).concat(ph.slice(0, n)); }
  TC = { k: slot, d, ph, i: -1, rep: 0, reps: E[it.ex].t ? Math.max(1, Math.round(secsOf(it) / ph.reduce((a, q) => a + q.s, 0))) : rangeOf(it.rx.reps)[1], tm: TM && TM.id, from: Date.now(), end: Date.now() + 3000 };
  beep(520, 0.07, 1); TC_T = setInterval(tempoTick, 80); tempoTick();
}
function tempoStop() { clearInterval(TC_T); TC = null; TC_T = null; document.querySelectorAll('.tempo.live').forEach((el) => { el.classList.remove('live', 'ready'); el.querySelectorAll('[data-p]').forEach((x) => { x.classList.remove('now'); x.style.removeProperty('--f'); }); el.querySelector('.tpgo').innerHTML = IC.play; }); }
function tempoTick() {
  const q = TC; if (!q) return;
  const el = [...document.querySelectorAll(`.tempo[data-k="${q.k}"]`)].filter((x) => !UI.fx || x.closest('#focus')).pop();
  if (!el || UI.date !== q.d || document.hidden || (TM && TM.id !== q.tm)) { tempoStop(); return; } // the set is over, or the page is gone
  let now = Date.now();
  while (now >= q.end) {
    if (q.i === q.ph.length - 1 && q.rep >= q.reps) { beep(990, 0.25, 2); tempoStop(); return; }
    q.i = (q.i + 1) % q.ph.length; if (!q.i) q.rep++;
    const p = q.ph[q.i]; q.from = q.end; q.end += p.s * 1000; beep(p.i === 0 ? 392 : p.i === 2 ? 784 : 588, 0.12, 1); now = Date.now();
  }
  const p = q.ph[q.i], f = Math.min(1, (now - q.from) / (q.end - q.from));
  el.classList.add('live'); el.classList.toggle('ready', q.i < 0);
  el.querySelectorAll('[data-p]').forEach((x) => { const on = !!p && +x.dataset.p === p.i; x.classList.toggle('now', on); if (on) x.style.setProperty('--f', f.toFixed(3)); else x.style.removeProperty('--f'); });
  const g = el.querySelector('.tpgo'), txt = q.i < 0 ? String(Math.ceil((q.end - now) / 1000)) : `${q.rep}/${q.reps}`; if (g.textContent !== txt) g.textContent = txt;
}
document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a="tempo"]'); if (el) tempoGo(UI.date, el.dataset.k); });

/* ---------- the coach's side: the same picture, and four counts behind it ---------- */
/* what the client will see: the coach's own tempo, or IRON's */
function bxTempo(x) { const n = bxNums(x), a = cmAns(cmById(UI.cm.cid)), own = tpParse(n.t) ? n.t : ''; return { own, iron: tempoDef(x[0], x[1], a.goal === 'strength' && assess(a).lvl >= 2 && !injHit(x[0], new Set(a.inj || []))) }; }
function bxTempoRow(x) {
  const q = bxTempo(x), ph = tpPhases(x[0], q.own || q.iron); if (E[x[0]].t && !q.own) return '';
  return `<div class="bxtempo" data-raw><span>${esc(LA('Tempo', 'الإيقاع'))}${!q.own && q.iron ? ` <i class="cxpill">${esc(LA('Auto', 'تلقائي'))}</i>` : ''}</span><button class="tempo" data-a="bxtempo" aria-label="${esc(LA('Tempo: ', 'الإيقاع: ') + (ph.length ? tpSay(ph) : LA('none', 'بدون')))}">${ph.length ? tpBars(ph) : `<span class="tpnone">${esc(LA('None', 'بدون'))}</span>`}<span class="tpgo" aria-hidden="true">${IC.pen}</span></button></div>`;
}
function bxTempoSheet() {
  const c = bxCur(); if (!c || !c.l[c.i]) return; const x = c.l[c.i];
  openSheet(`<h4 class="disp" data-raw>${esc(LA('Tempo', 'الإيقاع'))}</h4><p class="muted u-m-0-0-6">${esc(E[x[0]].n)}</p><div id="bxtp">${bxTempoBody(x)}</div><button class="cta" data-a="close"><span data-raw>${esc(LA('Done', 'تم'))}</span></button>`);
}
function bxTempoBody(x) {
  const q = bxTempo(x), t = q.own || q.iron, p = tpParse(t), w = tpWords(x[0]);
  const step = (i) => { const v = p ? p[i] : null, l = LA(...TP_W[w[i]]);
    return `<div class="bxnum" data-raw><span>${esc(l)}</span><div><button data-a="bxtp" data-f="${i}" data-v="-1" aria-label="${esc(l)}: ${esc(LA('less', 'أقل'))}">−</button><label><b class="num">${v == null ? '–' : v === 'x' ? esc(LA('Fast', 'بسرعة')) : v + ' ' + LA('s', 'ث')}</b></label><button data-a="bxtp" data-f="${i}" data-v="1" aria-label="${esc(l)}: ${esc(LA('more', 'أكثر'))}">＋</button></div></div>`; };
  return `<div class="tempo big" data-raw>${p ? tpBars(tpPhases(x[0], t)) : `<span class="tpnone">${esc(LA('None', 'بدون'))}</span>`}</div>
  <div class="grid2">${[0, 1, 2, 3].map(step).join('')}</div>
  <div class="bxnum one u-mt-12" data-raw><div><label><input inputmode="text" autocomplete="off" autocapitalize="off" data-in="bx" data-f="p.t" dir="ltr" maxlength="9" value="${esc(t)}" placeholder="3-1-1-0" aria-label="${esc(LA('Tempo as four numbers', 'الإيقاع بأربعة أرقام'))}"></label></div></div>
  ${q.own ? `<button class="cta ghost" data-a="bxtpauto"><span data-raw>${esc(q.iron ? LA('Use IRON’s tempo', 'استخدم إيقاع IRON') : LA('No tempo', 'بدون إيقاع'))}</span></button>` : ''}`;
}
/* one count up or down: lowering and lifting last at least a second, and below one second the lift is "fast" */
function bxTempoStep(i, dv) {
  const c = bxCur(); if (!c || !c.l[c.i]) return; const q = bxTempo(c.l[c.i]), p = tpParse(q.own || q.iron) || ['2', '0', '1', '0'], up = i === 2, v = p[i] === 'x' ? 0 : +p[i];
  const n = q.own || q.iron ? Math.min(9, Math.max(i % 2 || up ? 0 : 1, v + dv)) : v; p[i] = up && n === 0 ? 'x' : String(n);
  bxWrite('p.t', p.join('-')); bxTempoShow();
}
function bxTempoShow() { const c = bxCur(), el = document.getElementById('bxtp'); bxDone(); if (el && c) el.innerHTML = bxTempoBody(c.l[c.i]); }
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el || !UI.cm || !UI.cm.pkg) return; const a = el.dataset.a;
  if (a === 'bxtempo') bxTempoSheet(); else if (a === 'bxtp') bxTempoStep(+el.dataset.f, +el.dataset.v); else if (a === 'bxtpauto') { bxWrite('p.t', ''); bxTempoShow(); }
});
/* typed numbers are tidied by the builder; the picture follows once no finger is down, so a tap that ends the typing still lands */
function bxTempoSoon() { setTimeout(() => { if (BX_DOWN) bxTempoSoon(); else if (document.getElementById('bxtp')) bxTempoShow(); }, 60); }
document.addEventListener('change', (ev) => { if (ev.target.dataset && ev.target.dataset.f === 'p.t' && UI.cm && UI.cm.pkg) bxTempoSoon(); });
