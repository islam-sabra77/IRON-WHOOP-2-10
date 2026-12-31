"use strict";
/* ---------- ACTUAL TIME ----------
   Everything with a clock takes the time you really did, the way sets take weight and reps:
   cardio (S.logs[day]._cm, minutes), timed warm-up, mobility and stretch moves (S.logs[day]._xt, seconds),
   activities (their own minutes; one day of a weekly activity in S.actMins) and timed sets (the set's r, seconds).
   Nothing entered means the planned time. A timer fills the field with what it really ran. */

/* seconds a timer has asked for up to the phase it is on, with every −15 and +15, and what it has really run */
const timerSum = (tm) => tm.phases.slice(0, tm.i + 1).reduce((a, p) => a + p.s, 0) + (tm.adj || 0);
const timerRan = (tm) => Math.max(0, Math.round(timerSum(tm) - Math.max(0, tm.paused ? tm.left : (tm.end - Date.now()) / 1000)));

/* "25", "12,5" or "1:30"; empty, zero or anything else means "as planned" */
function timeParse(v, unit) {
  const s = String(v == null ? '' : v).trim().replace(',', '.').replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660), m = s.match(/^(\d{1,3}):(\d{1,2})$/);
  const n = m ? (unit === 's' ? +m[1] * 60 + +m[2] : +m[1] + +m[2] / 60) : /^\d+(\.\d+)?$/.test(s) ? +s : NaN;
  if (!(n > 0)) return null;
  return unit === 's' ? Math.max(1, Math.min(3600, Math.round(n))) : Math.max(0.5, Math.min(600, Math.round(n * 10) / 10));
}
/* k: 'cardio', 'mv|slot' or 'act|id'. plan = the planned time, own = the time entered (null when none) */
function timeOf(d, k) {
  const l = (S.logs || {})[d] || {}, [t, id] = k.split('|');
  if (t === 'cardio') { const c = cardioFor(d); return { plan: c ? c.mins : 0, own: l._cm != null ? +l._cm : null, unit: 'min', step: 1 }; }
  if (t === 'mv') { const m = mobFor(d).concat(warmFor(d), typeof stretchFor === 'function' ? stretchFor(d) : []).find((x) => x.slot === id); return { plan: m ? m.dose : 0, own: l._xt && l._xt[id] != null ? +l._xt[id] : null, unit: 's', step: 5 }; }
  const x = actsFor(d).find((q) => q.id === id) || {}; return { plan: x.plan || x.mins || 0, own: x.mins != null && (!x.rep || x.mins !== x.plan) ? x.mins : null, unit: 'min', step: 5 };
}
/* a timer stopped early leaves its time in the box, but starting it again runs the full time, not the short one */
const stopped = (d, k, v) => { UI.tmStop = UI.tmStop || {}; UI.tmStop[d + k] = v; };
const timeAim = (d, k) => { const q = timeOf(d, k); return q.own != null && (UI.tmStop || {})[d + k] !== q.own ? q.own : q.plan; };
const timeDone = (d, k) => { const q = timeOf(d, k); return q.own != null ? q.own : q.plan; };
const cardioMins = (d) => timeDone(d, 'cardio');
function timePut(d, k, v) {
  const [t, id] = k.split('|');
  if (t === 'cardio') { if (v == null) { if (S.logs[d]) delete S.logs[d]._cm; } else L(d)._cm = v; }
  else if (t === 'mv') { if (v == null) { if (S.logs[d] && S.logs[d]._xt) delete S.logs[d]._xt[id]; } else { const l = L(d); (l._xt = l._xt || {})[id] = v; } }
  else {
    const one = ((S.acts || {})[d] || []).find((x) => x.id === id);
    if (one) { if (v != null) one.mins = v; }
    else { S.actMins = S.actMins || {}; const m = S.actMins[d] = S.actMins[d] || {}; if (v == null) delete m[id]; else m[id] = v; if (!Object.keys(m).length) delete S.actMins[d]; }
  }
}
/* the same row everywhere: less, the number, more */
function timeRow(d, k) {
  const q = timeOf(d, k), u = q.unit === 's' ? LA('s', 'ث') : LA('min', 'د');
  return `<div class="tmrow" role="group" aria-label="${esc(LA('Time done', 'الوقت المنجز'))}" data-raw><span>${esc(LA('Time done', 'الوقت المنجز'))}</span><button class="mini" data-a="tmadj" data-k="${esc(k)}" data-d="${d}" data-v="-${q.step}" aria-label="${esc(LA('Less time', 'وقت أقل'))}">−</button><label class="fld"><input inputmode="decimal" autocomplete="off" data-in="tm" data-k="${esc(k)}" data-d="${d}" value="${q.own != null ? q.own : ''}" placeholder="${q.plan}" aria-label="${esc(LA('Time done', 'الوقت المنجز'))}"><em>${u}</em></label><button class="mini" data-a="tmadj" data-k="${esc(k)}" data-d="${d}" data-v="${q.step}" aria-label="${esc(LA('More time', 'وقت أكثر'))}">＋</button></div>`;
}
/* ticking cardio keeps the minutes with the day, so a later change of plan never rewrites what you did */
function cardioTick(d, on) {
  const c = cardioFor(d), l = L(d);
  if (on) { if (l._cm == null && c) l._cm = c.mins; } else if (c && l._cm === c.mins) delete l._cm;
  setChk(d, 'cardio', on);
}
function cardioTimer(d) {
  const cd = cardioFor(d); if (!cd) return;
  const min = (s) => Math.max(1, Math.round(s / 60));
  const ph = cardioPhases(cd); if (ph.length === 1) ph[0].s = Math.round(timeAim(d, 'cardio') * 60);
  startTimer(cd.long ? 'Long cardio' : 'Cardio', ph.map((p) => ({ ...p, c: /Hard/.test(p.l) ? COLORS.cardio : COLORS.long })), (ran) => { timePut(d, 'cardio', min(ran)); cardioTick(d, true); markStart(d); save(); if (!checkComplete(d)) rerender(); });
  TM.re = ['cardio', d]; // how to start it again (js/48-live.js)
  TM.stop = (ran) => { if (ran < 30 || isChk(d, 'cardio')) return; timePut(d, 'cardio', min(ran)); stopped(d, 'cardio', min(ran)); save(); if (UI.fx) UI.fx.k = null; rerender(); if (!UI.fx) toast(LA(`${min(ran)} min filled in`, `سُجّلت ${min(ran)} د`)); };
}
/* timed sets: the timer runs for the time in the box, and the box ends up with the time it ran (each side, for two-sided moves) */
function setTimer(d, k) {
  const [slot, i] = k.split('|'), f = findItem(d, slot); if (!f) return;
  const it = f.it, e = E[it.ex], own = () => slotLog(d, slot, it.ex, Math.max(it.rx.sets, +i + 1)).sets[+i], r0 = timeParse(own().r, 's'), sec = r0 && (UI.tmStop || {})[d + k] !== r0 ? r0 : secsOf(it), col = slot[0] === 'c' ? COLORS.core : COLORS.upper;
  startTimer(e.n + ', set ' + (+i + 1), e.u ? [{ l: 'Left side', s: sec, c: col }, { l: 'Right side', s: sec, c: col }] : [{ l: 'Hold', s: sec, c: col }], (ran) => { const s = own(); s.r = String(Math.max(1, Math.round(ran / (e.u ? 2 : 1)))); if (!s.d) toggleSet(d, k, true); else { save(); rerender(); } });
  TM.re = ['set', d, k];
  TM.stop = (ran) => { const s = own(); if (e.u || ran < 3 || s.d) return; s.r = String(ran); stopped(d, k, ran); save(); if (UI.fx) UI.fx.k = null; rerender(); };
}
function moveTimer(d, slot) {
  const m = mobFor(d).concat(warmFor(d), typeof stretchFor === 'function' ? stretchFor(d) : []).find((x) => x.slot === slot); if (!m) return;
  const e = E[m.ex], c = m.kind === 'wu' ? COLORS.warm : m.kind === 'st' ? COLORS.st : COLORS.mob, s = timeAim(d, 'mv|' + slot);
  const keep = (v) => timePut(d, 'mv|' + slot, v === m.dose ? null : v);
  startTimer(e.n, e.u ? [{ l: 'Left side', s, c }, { l: 'Right side', s, c }] : [{ l: e.n, s, c }], (ran) => { keep(Math.max(1, Math.round(ran / (e.u ? 2 : 1)))); setChk(d, slot, 1); markStart(d); save(); if (!checkComplete(d)) rerender(); });
  TM.re = ['mv', d, slot];
  TM.stop = (ran) => { if (e.u || ran < 3 || isChk(d, slot)) return; keep(ran); stopped(d, 'mv|' + slot, ran); save(); if (UI.fx) UI.fx.k = null; rerender(); };
}

/* ---------- history of timed moves: like lifts, with seconds in place of weight ---------- */
function holdHist(ex) {
  const out = [];
  Object.keys(S.logs).sort().forEach((d) => { const l = S.logs[d]; Object.keys(l).forEach((k) => { const o = l[k]; if (k[0] === '_' || !o || o.ex !== ex) return; const sets = (o.sets || []).filter((s) => s.d && +s.r > 0).map((s) => +s.r); if (sets.length) out.push({ d, sets }); }); });
  return out;
}
function lastHold(ex, d) { const a = holdHist(ex).filter((x) => x.d < d); return a.length ? a[a.length - 1] : null; }
const unitW = () => (isAr() ? (imperial() ? 'رطل' : 'كجم') : uW());
const secTxt = (s) => (s >= 90 ? fmtT(s) : s + ' ' + LA('s', 'ث'));
function holdSheet(ex) {
  const e = E[ex], all = holdHist(ex), best = Math.max(0, ...all.flatMap((x) => x.sets)), tot = all.reduce((a, x) => a + x.sets.reduce((p, q) => p + q, 0), 0) * (e.u ? 2 : 1);
  if (!all.length) { openSheet(`<h4 class="disp">${esc(e.n)}</h4><p class="muted u-fs-14">${LA('No times logged yet.', 'لا أوقات مسجّلة بعد.')}</p><button class="cta ghost" data-a="close">${LA('Close', 'إغلاق')}</button>`); return; }
  const tile = (v, l) => `<div class="stat"><b class="disp num" data-raw>${v}</b><span>${l}</span></div>`;
  openSheet(`<h4 class="disp">${esc(e.n)}</h4><div class="stats3">${tile(secTxt(best), LA('Longest', 'الأطول'))}${tile(all.length, LA('Sessions', 'الجلسات'))}${tile(tot >= 60 ? Math.round(tot / 60) + ' ' + LA('min', 'د') : secTxt(tot), LA('Total', 'المجموع'))}</div>
  ${all.length > 1 ? `<div class="card"><b class="u-fs-14">${LA('Longest set by session', 'أطول مجموعة في كل جلسة')}</b>${axisChart(all.map((x) => Math.max(...x.sets)), COLORS.core, 's', all.map((x) => x.d))}</div>` : ''}
  <div class="card">${all.slice(-30).reverse().map((x) => `<div class="hrow" style="grid-template-columns:1fr auto"><span>${nice(x.d)}</span><b class="num" data-raw>${x.sets.map(secTxt).join(', ')}</b></div>`).join('')}</div>
  <button class="cta ghost" data-a="close">${LA('Close', 'إغلاق')}</button>`);
}
/* cardio minutes ticked off between two days */
function cardioTotal(from, to) { return Object.keys(S.logs || {}).reduce((a, d) => a + (d >= from && d <= to && isChk(d, 'cardio') ? cardioMins(d) : 0), 0); }

/* Progress: cardio minutes per week and the timed moves, shown once there is something to show */
function timeCard() {
  const s0 = sunOf(todayS()), W = [...Array(8).keys()].map((i) => addD(s0, (i - 7) * 7)), M = W.map((w) => cardioTotal(w, addD(w, 6))), holds = {};
  Object.values(S.logs || {}).forEach((l) => Object.keys(l).forEach((k) => { const o = l[k]; if (k[0] !== '_' && o && E[o.ex] && E[o.ex].t && (o.sets || []).some((x) => x.d && +x.r > 0)) holds[o.ex] = (holds[o.ex] || 0) + 1; }));
  const ex = Object.keys(holds).sort((a, b) => holds[b] - holds[a]).slice(0, 8), any = M.some((m) => m > 0); if (!any && !ex.length) return '';
  const mx = Math.max(...M, 1), bar = (m, i) => { const x = i * 42, hh = m / mx * 80; return `<rect x="${x}" y="14" width="32" height="80" rx="6" fill="var(--sf2)"/><rect x="${x}" y="${(94 - hh).toFixed(1)}" width="32" height="${hh.toFixed(1)}" rx="6" fill="${COLORS.cardio}"/>${m ? `<text x="${x + 16}" y="10" font-size="10" text-anchor="middle" fill="var(--ink)" font-weight="800">${Math.round(m)}</text>` : ''}<text x="${x + 16}" y="108" font-size="9" text-anchor="middle" fill="var(--mu)" font-weight="700">${pd(W[i]).getDate()}/${pd(W[i]).getMonth() + 1}</text>`; };
  return (any ? `<div class="card" id="cardio-weeks"><h4 class="disp">${LA('Cardio minutes', 'دقائق الكارديو')}</h4><svg viewBox="0 0 326 112" width="100%" role="img" aria-label="${esc(LA('Cardio minutes per week', 'دقائق الكارديو كل أسبوع'))}" data-raw>${M.map(bar).join('')}</svg></div>` : '')
    + (ex.length ? `<div class="card" id="timed-moves"><h4 class="disp">${LA('Timed moves', 'التمارين الموقوتة')}</h4>${ex.map((k) => { const h = holdHist(k); return `<button class="lh" data-a="holdhist" data-e="${k}"><div class="lhr"><div style="flex:1;min-width:0"><b class="u-fs-15">${esc(E[k].n)}</b><div class="muted num u-fs-13" data-raw>${LA('Longest', 'الأطول')} ${secTxt(Math.max(...h.flatMap((x) => x.sets)))}</div></div>${h.length > 1 ? spark(h.map((x) => Math.max(...x.sets))) : ''}<span class="lhgo">›</span></div></button>`; }).join('')}</div>` : '');
}

document.addEventListener('click', (ev) => {
  const hh = ev.target.closest('[data-a="holdhist"]'); if (hh) { holdSheet(hh.dataset.e); return; }
  const el = ev.target.closest('[data-a="tmadj"]'); if (!el) return;
  const { k, d } = el.dataset, q = timeOf(d, k), v = Math.max(q.step, (q.own != null ? q.own : q.plan) + +el.dataset.v);
  timePut(d, k, timeParse(v, q.unit)); save(); rerender();
});
document.addEventListener('change', (ev) => {
  const el = ev.target; if (!el.dataset || el.dataset.in !== 'tm') return;
  const { k, d } = el.dataset, q = timeOf(d, k), v = timeParse(el.value, q.unit);
  timePut(d, k, v); save(); el.value = v != null ? v : ''; // no redraw here: the tap that left the box must still land
});
