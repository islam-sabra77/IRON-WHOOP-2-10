"use strict";
/* ---------- FOCUS MODE ----------
   The workout takes over the whole screen: no menus, one thing at a time. It walks through the session in order
   (mobility, warm-up, strength, skills, core, cardio, stretch), and rest and work timers fill the same screen.
   UI.fx = { d: day, sec: section picked, k: step on screen, w, r: its numbers }; UI.fxSkip[day] = steps skipped today. */
const FX_SEC = { mob: ['Mobility', 'المرونة'], wu: ['Warm-up', 'الإحماء'], str: ['Strength', 'القوة'], sk: ['Skills', 'المهارات'], core: ['Core', 'الجذع'], cardio: ['Cardio', 'الكارديو'], st: ['Stretch', 'التمدد'] };
function fxSteps(d) {
  const out = [], t = T[tplOf(d)]; if (!t) return out;
  const moves = (l, sec, c) => l.forEach((m) => out.push({ sec, c, t: 'mv', k: m.slot, m, ex: m.ex, done: isChk(d, m.slot) }));
  const sets = (items, sec, c, lab) => {
    const n = (it) => { const o = S.logs[d] && S.logs[d][it.slot]; return it.rx.sets + (o && o.ex === it.ex && o.x || 0); };
    for (let r = 0, max = Math.max(0, ...items.map(n)); r < max; r++) items.forEach((it) => { if (r >= n(it)) return; const o = S.logs[d] && S.logs[d][it.slot], s = o && o.ex === it.ex && o.sets[r]; out.push({ sec, c, t: 'set', k: it.slot + '|' + r, it, r, n: n(it), ex: it.ex, lab, done: !!(s && s.d) }); });
  };
  moves(mobFor(d), 'mob', COLORS.mob); moves(warmFor(d), 'wu', COLORS.warm);
  blocksFor(d).forEach((b) => sets(b.items, 'str', KCOLOR(t.k), b.items.length > 1 ? b.label : ''));
  if (typeof skillFor === 'function') skillFor(d).forEach((it) => sets([it], 'sk', COLORS.sk, ''));
  sets(coreFor(d), 'core', COLORS.core, '');
  const cd = cardioFor(d); if (cd) out.push({ sec: 'cardio', c: cd.long ? COLORS.long : COLORS.cardio, t: 'cardio', k: 'cardio', cd, done: isChk(d, 'cardio') });
  if (typeof stretchFor === 'function') moves(stretchFor(d), 'st', COLORS.st);
  return out;
}
const fxSkip = (d) => { UI.fxSkip = UI.fxSkip || {}; return UI.fxSkip[d] = UI.fxSkip[d] || {}; };
/* the next open step, from the section you are in onwards, then whatever was left before it */
function fxNext(steps, q) {
  const open = steps.filter((s) => !s.done && !fxSkip(q.d)[s.k]); if (!open.length) return null;
  const at = q.sec ? steps.findIndex((s) => s.sec === q.sec) : 0;
  return open.find((s) => steps.indexOf(s) >= at) || open[0];
}
function focusOpen() {
  const d = UI.date, steps = fxSteps(d); if (!steps.length) return;
  closeSheet(); if (UI.fx) focusClose();
  UI.fx = { d, sec: steps.some((s) => s.sec === 'str' && s.done) ? 'str' : '' }; // already lifting: carry on there
  const el = document.createElement('div'); el.id = 'focus'; el.className = 'fxpage'; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', LA('Workout', 'التمرين'));
  document.body.append(el); document.body.classList.add('infocus');
  wakeOn(); askAlerts(); drawFocus(); el.focus({ preventScroll: true });
}
function focusClose() { UI.fx = null; const el = document.getElementById('focus'); if (el) el.remove(); document.body.classList.remove('infocus'); }
const fxTyping = () => { const a = document.activeElement; return !!(a && a.tagName === 'INPUT' && a.closest('#focus')); };
/* which picture is up: a rest, a running clock, a step, or the end */
const fxSig = () => (TM ? TM.id + '|' + TM.i + '|' + (TM.paused ? 1 : 0) : '');
const fxRest = () => !!TM && (TM.title === 'Rest' || TM.title === 'Transition');

function fxNum(f, label, val, step, unit) {
  const b = (v, t, l) => `<button data-a="fxadj" data-f="${f}" data-v="${v}" aria-label="${esc(l)}">${t}</button>`;
  return `<div class="fxnum"><span>${esc(label)}</span><div>${b(-step, '−', LA('Less', 'أقل'))}<label><input inputmode="decimal" autocomplete="off" data-in="fxv" data-f="${f}" value="${esc(val)}" placeholder="–" aria-label="${esc(label)}"><em>${esc(unit)}</em></label>${b(step, '＋', LA('More', 'أكثر'))}</div></div>`;
}
/* the numbers a step starts with: what is already in the log, else today's target */
function fxLoad(q, s) {
  if (q.k === s.k) return;
  q.k = s.k; q.w = ''; q.r = '';
  if (s.t === 'mv') q.r = timeDone(q.d, 'mv|' + s.k);
  else if (s.t === 'cardio') q.r = timeDone(q.d, 'cardio');
  else {
    const e = E[s.ex], o = slotLog(q.d, s.it.slot, s.ex, s.n), x = o.sets[s.r], sg = e.bw || e.t ? null : suggest(s.it, q.d);
    const before = o.sets.slice(0, s.r).reverse().find((y) => y.w !== '');
    q.w = x.w !== '' ? +x.w : before ? +before.w : sg ? sg.w : ''; q.r = +x.r > 0 ? +x.r : e.t ? secsOf(s.it) : rangeOf(s.it.rx.reps)[1]; q.sg = sg;
  }
}
const fxStepW = (it) => (imperial() ? (isBarbell(it.ex) ? 5 : 2.5) / LB : isBarbell(it.ex) ? 2.5 : ['acc', 'arm', 'pre'].includes(it.role) ? 1 : 2);
/* "60 kg × 8", "45 s" or "20 min": one line about a step that comes next */
function fxLine(q, s) {
  if (s.t === 'cardio') return `${timeDone(q.d, 'cardio')} ${LA('min', 'د')}`;
  if (s.t === 'mv') return fxDose(s.m, timeDone(q.d, 'mv|' + s.k));
  const e = E[s.ex], o = S.logs[q.d] && S.logs[q.d][s.it.slot], x = o && o.ex === s.ex && o.sets[s.r] || { w: '', r: '' };
  if (e.t) return secTxt(+x.r || secsOf(s.it));
  const sg = e.bw ? null : suggest(s.it, q.d), w = x.w !== '' ? x.w : (o && o.ex === s.ex && (o.sets.slice(0, s.r).reverse().find((y) => y.w !== '') || {}).w) || (sg && sg.w);
  return (w ? toDisp(w) + ' ' + unitW() + ' × ' : '') + (x.r || s.it.rx.reps) + (w ? '' : ' ' + LA('reps', 'تكرار'));
}
/* what a mobility, warm-up or stretch move asks for: "40 s each side" or "12 reps" */
const fxSide = (e) => (e.u ? LA(' each side', ' لكل جانب') : '');
function fxDose(m, v) { const e = E[m.ex]; return (e.t ? secTxt(v || m.dose) : m.dose + ' ' + (e.unit ? trText(e.unit) : LA('reps', 'تكرار'))) + fxSide(e); }
function fxRing(c) {
  const p = TM.phases[TM.i], C = 2 * Math.PI * 104;
  return `<div class="fxring"><svg viewBox="0 0 232 232" aria-hidden="true"><circle cx="116" cy="116" r="104" fill="none" stroke="var(--sf2)" stroke-width="12"/><circle class="fxarc" cx="116" cy="116" r="104" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" transform="rotate(-90 116 116)"/></svg><div><b class="disp num" role="timer" aria-live="off"></b><span>${esc(fxPhase(p.l))}</span></div></div>`;
}
const fxPhase = (l) => (fxRest() ? LA('Rest', 'راحة') : { Hold: LA('Hold', 'اثبت'), 'Left side': LA('Left side', 'الجانب الأيسر'), 'Right side': LA('Right side', 'الجانب الأيمن') }[l] || trText(l));
function drawFocus() {
  const q = UI.fx, el = document.getElementById('focus'); if (!q || !el) return;
  if (tplOf(q.d) == null) { focusClose(); return; }
  const steps = fxSteps(q.d), s = fxNext(steps, q), sig = fxSig(), all = steps.length, done = steps.filter((x) => x.done).length;
  const secs = Object.keys(FX_SEC).map((k) => { const l = steps.filter((x) => x.sec === k); return { k, l, n: l.filter((x) => x.done).length }; }).filter((x) => x.l.length);
  const cur = s && s.sec, sec = cur && secs.find((x) => x.k === cur), ex = s && s.ex && ytId(s.ex) ? s.ex : '';
  let body, foot;
  const pair = (a) => `<div class="fxpair">${a.filter(Boolean).join('')}</div>`, b2 = (a, l, x) => `<button data-a="${a}" ${x || ''}>${l}</button>`;
  const clock = () => pair([b2('tadj', '−15', `data-v="-15" aria-label="${esc(LA('15 seconds less', 'أقل بـ 15 ثانية'))}"`), b2('tpause', TM.paused ? esc(LA('Resume', 'استئناف')) : esc(LA('Pause', 'إيقاف مؤقت'))), b2('tadj', '+15', `data-v="15" aria-label="${esc(LA('15 seconds more', 'أكثر بـ 15 ثانية'))}"`)]);
  if (s && TM) {
    const rest = fxRest(), e = s.ex && E[s.ex], ask = rest && UI.rpeAsk && prefs().rpe ? UI.rpeAsk : '';
    body = fxRing(rest ? 'var(--upper)' : s.c)
      + (ask ? `<div class="fxrpe" role="group" aria-label="${esc(LA('How hard was that set?', 'ما مدى صعوبة المجموعة؟'))}"><span>${esc(LA('How hard was that set?', 'ما مدى صعوبة المجموعة؟'))}</span><div>${[6, 7, 8, 9, 10].map((v) => `<button data-a="fxrpe" data-k="${ask}" data-v="${v}">${v}</button>`).join('')}</div></div>` : '')
      + `<div class="fxnext"><small>${esc(rest ? LA('Next', 'التالي') : LA(...FX_SEC[s.sec]))}</small><b>${esc(e ? trText(e.n) : trText(s.cd.m))}</b><span class="num">${esc(fxLine(q, s))}</span></div>`;
    foot = clock() + `<button class="fxgo" style="--c:${rest ? 'var(--upper)' : s.c}" data-a="tstop">${esc(rest ? LA('Skip rest', 'تخطَّ الراحة') : LA('Stop', 'إيقاف'))}</button>`;
  } else if (s) {
    fxLoad(q, s);
    const e = s.ex && E[s.ex], timed = s.t === 'cardio' || !!e.t; let sub, nums = '', dots = '';
    if (s.t === 'set') {
      const it = s.it, last = e.t ? lastHold(s.ex, q.d) : lastPerf(s.ex, q.d), ls = last && last.sets[Math.min(s.r, last.sets.length - 1)];
      sub = [`${LA('Set', 'المجموعة')} ${s.r + 1}/${s.n}`, (e.t ? secTxt(secsOf(it)) : it.rx.reps + ' ' + LA('reps', 'تكرار')) + fxSide(e), /^core/.test(it.role) ? '' : 'RIR ' + it.rx.rir, it.rx.co && it.rx.co.t ? LA('tempo ', 'الإيقاع ') + it.rx.co.t : '', ls ? LA('last ', 'آخر مرة ') + (e.t ? secTxt(ls) : (ls.w !== '' ? toDisp(ls.w) + '×' : '') + ls.r) : ''];
      if (!e.bw && !e.t) nums += fxNum('w', LA('Weight', 'الوزن'), q.w === '' ? '' : toDisp(q.w), fxStepW(it), unitW());
      nums += e.t ? fxNum('r', LA('Time', 'الوقت'), q.r, 5, LA('s', 'ث')) : fxNum('r', LA('Reps', 'التكرارات'), q.r, 1, '');
      dots = `<div class="fxdots" aria-hidden="true">${Array.from({ length: s.n }, (_, i) => `<i class="${i < s.r ? 'on' : i === s.r ? 'now' : ''}"></i>`).join('')}</div>` + (it.rx.co ? coCue(it) : '');
    } else if (s.t === 'mv') {
      sub = [fxDose(s.m)]; if (e.t) nums = fxNum('r', LA('Time', 'الوقت'), q.r, s.m.dose >= 90 ? 15 : 5, LA('s', 'ث'));
      nums = `<p class="fxcue">${esc(trText(cueOf(e)))}</p>` + nums;
    } else { sub = [s.cd.mins + ' ' + LA('min planned', 'د مخطط لها')]; nums = fxNum('r', LA('Time', 'الوقت'), q.r, 1, LA('min', 'د')); }
    body = `<div class="fxname">${s.lab ? `<small>${esc(LA('Superset ', 'مجموعة مزدوجة ') + s.lab)}</small>` : ''}<h2 class="disp">${esc(e ? trText(e.n) : trText(s.cd.m))}</h2><p class="num">${esc(sub.filter(Boolean).join(' · '))}</p>${dots}</div><div class="fxnums">${nums}</div>`;
    const bar = s.t === 'set' && isBarbell(s.ex), play = timed ? b2('fxtimer', `${IC.play}<span>${esc(LA('Start timer', 'ابدأ المؤقت'))}</span>`) : '';
    foot = pair([b2('fxskip', esc(LA('Skip', 'تخطَّ'))), play, bar ? b2('plates', esc(LA('Plates', 'الأقراص')), `data-e="${s.ex}" data-w="${q.w}"`) : '', s.t === 'set' && cvAsked(s.it) ? (cvToday(s.ex) ? b2('cvq', `${IC.check}<span>${esc(LA('Video', 'فيديو'))}</span>`, 'disabled') : b2('cvnew', `${IC.cam}<span>${esc(LA('Video', 'فيديو'))}</span>`, `data-v="${s.ex}"`)) : '', s.sec === 'mob' || s.sec === 'wu' || s.sec === 'st' ? b2('fxskipsec', esc(LA('Skip all', 'تخطَّ الكل'))) : ''])
      + `<button class="fxgo" style="--c:${s.c}" data-a="fxdone">${IC.check}<span>${esc(s.t === 'set' ? LA('Set done', 'انتهت المجموعة') : LA('Done', 'تم'))}</span></button>`;
  } else {
    const left = all - done;
    body = `<div class="fxname fxend"><div class="fxbig">${ring(all ? done / all : 1, 'var(--ok)', 168, 14, Math.round(all ? done / all * 100 : 100) + '%')}</div><h2 class="disp">${esc(left ? LA('End of the session', 'نهاية الجلسة') : LA('Strong work.', 'عمل قوي.'))}</h2></div>`;
    foot = (left ? pair([b2('fxback', esc(LA(`Back to what I skipped (${left})`, `العودة إلى ما تخطيته (${left})`)))]) : '') + `<button class="fxgo" style="--c:var(--ok)" data-a="fxfinish">${IC.check}<span>${esc(S.done[q.d] ? LA('Close', 'إغلاق') : LA('Finish session', 'إنهاء الجلسة'))}</span></button>`;
  }
  el.innerHTML = `<header class="fxhead" data-raw><button class="icbtn" data-a="fxexit" aria-label="${esc(LA('Exit focus mode', 'الخروج من وضع التركيز'))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div><b class="disp">${esc(sec ? LA(...FX_SEC[cur]) : trText(T[tplOf(q.d)].n))}</b><small class="num">${sec ? `${sec.n}/${sec.l.length}` : `${done}/${all}`}</small></div>${ex ? `<button class="icbtn" data-a="demo" data-e="${ex}" aria-label="${esc(LA('Demo', 'فيديو'))}">${IC.play}</button>` : '<span class="fxgap"></span>'}</header>
  <nav class="fxseg" aria-label="${esc(LA('Parts of the workout', 'أجزاء التمرين'))}">${secs.map((x) => `<button data-a="fxsec" data-v="${x.k}" class="${x.k === cur ? 'on' : ''}" ${x.k === cur ? 'aria-current="step"' : ''} aria-label="${esc(LA(...FX_SEC[x.k]))} ${x.n}/${x.l.length}"><i><u style="width:${x.n / x.l.length * 100}%;background:${x.l[0].c}"></u></i></button>`).join('')}</nav>
  <main class="fxbody" data-raw>${body}</main><footer class="fxfoot" data-raw>${foot}</footer>`;
  el.dataset.sig = sig; el.dataset.mode = s && TM ? (fxRest() ? 'rest' : 'clock') : s ? 'step' : 'end';
  fxTimer();
}
/* called by the timer several times a second: a new phase draws a new screen, otherwise only the clock moves */
function fxTimer() {
  const el = document.getElementById('focus'); if (!UI.fx || !el) return;
  if ((el.dataset.sig || '') !== fxSig()) { if (!fxTyping()) drawFocus(); return; }
  const b = el.querySelector('.fxring b'); if (!TM || !b) return;
  const p = TM.phases[TM.i], rem = Math.max(0, TM.paused ? TM.left : (TM.end - Date.now()) / 1000), t = fmtT(rem);
  if (b.textContent !== t) { b.textContent = t; const a = el.querySelector('.fxarc'); a.setAttribute('stroke-dashoffset', String(+a.getAttribute('stroke-dasharray') * (1 - Math.min(1, rem / p.s)))); }
}
/* whatever redraws the app also refreshes focus mode, but never under someone's typing */
const fxRefresh = () => { if (UI.fx && !fxTyping()) drawFocus(); };
function fxDone() {
  const q = UI.fx, d = q.d, s = fxNext(fxSteps(d), q); if (!s) return; fxLoad(q, s); if (!q.sec || q.sec !== s.sec) q.sec = s.sec;
  if (s.t === 'set') {
    const x = slotLog(d, s.it.slot, s.ex, s.n).sets[s.r]; if (q.w !== '' && q.w != null) x.w = String(q.w); if (+q.r > 0) x.r = String(q.r);
    UI.fx.k = null; toggleSet(d, s.k, true); return;
  }
  if (s.t === 'mv') { if (E[s.ex].t) timePut(d, 'mv|' + s.k, +q.r > 0 && +q.r !== s.m.dose ? +q.r : null); setChk(d, s.k, 1); }
  else { if (+q.r > 0) timePut(d, 'cardio', +q.r); cardioTick(d, true); }
  q.k = null; markStart(d); save(); if (!checkComplete(d)) rerender();
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, q = UI.fx;
  if (a === 'focus') { focusOpen(); return; }
  if (!q) return;
  const steps = () => fxSteps(q.d), now = () => fxNext(steps(), q);
  if (a === 'fxexit') { focusClose(); rerender(); }
  else if (a === 'fxdone') fxDone();
  else if (a === 'fxadj') { const f = el.dataset.f, v = Math.max(0, Math.round(((+q[f] || 0) + +el.dataset.v) * 100) / 100); q[f] = f === 'r' ? Math.max(1, v) : v; const i = document.querySelector(`#focus input[data-f="${f}"]`); if (i) i.value = f === 'w' ? toDisp(q.w) : q.r; }
  else if (a === 'fxskip') { const s = now(); if (s) { q.sec = s.sec; fxSkip(q.d)[s.k] = 1; q.k = null; drawFocus(); } }
  else if (a === 'fxskipsec') { const s = now(); if (s) { steps().forEach((x) => { if (x.sec === s.sec && !x.done) fxSkip(q.d)[x.k] = 1; }); q.sec = s.sec; q.k = null; drawFocus(); } }
  else if (a === 'fxback') { UI.fxSkip[q.d] = {}; q.sec = ''; q.k = null; drawFocus(); }
  else if (a === 'fxsec') { const v = el.dataset.v, l = steps().filter((x) => x.sec === v); l.forEach((x) => { delete fxSkip(q.d)[x.k]; }); q.sec = v; q.k = null; drawFocus(); }
  else if (a === 'fxtimer') {
    const s = now(); if (!s) return; const v = +q.r > 0 ? +q.r : null; q.sec = s.sec;
    if (s.t === 'cardio') { if (v && v !== timeDone(q.d, 'cardio')) timePut(q.d, 'cardio', v); cardioTimer(q.d); return; }
    if (s.t === 'mv') { if (v !== timeDone(q.d, 'mv|' + s.k)) timePut(q.d, 'mv|' + s.k, v !== s.m.dose ? v : null); moveTimer(q.d, s.k); } else { if (v && v !== secsOf(s.it)) slotLog(q.d, s.it.slot, s.ex, s.n).sets[s.r].r = String(v); setTimer(q.d, s.k); }
    save();
  }
  else if (a === 'fxrpe') { const [slot, i] = el.dataset.k.split('|'), f = findItem(q.d, slot); if (f) { slotLog(q.d, slot, f.it.ex, f.it.rx.sets).sets[+i].e = +el.dataset.v || 0; save(); } UI.rpeAsk = null; const r = document.querySelector('.fxrpe'); if (r) r.remove(); }
  else if (a === 'fxfinish') { const d = q.d; focusClose(); if (S.done[d]) { rerender(); return; } S.done[d] = { t: Date.now(), partial: pctOf(units(d)) < 1 }; save(); wakeOff(); rerender(); finishSheet(d); }
});
document.addEventListener('input', (ev) => {
  const el = ev.target, q = UI.fx; if (!q || !el.dataset || el.dataset.in !== 'fxv') return;
  const f = el.dataset.f, v = el.value.replace(',', '.').trim();
  if (f === 'w') q.w = v === '' || isNaN(+v) ? '' : fromDisp(v);
  else { const cur = fxNext(fxSteps(q.d), q), unit = cur && cur.t === 'cardio' ? 'min' : 's', timed = cur && (cur.t !== 'set' || E[cur.ex].t); q.r = timed ? timeParse(v, unit) || '' : v === '' || isNaN(+v) ? '' : +v; }
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && UI.fx && document.getElementById('sheet').classList.contains('hide')) { focusClose(); rerender(); } }, true); // before the sheet's own Escape, so one press closes one thing
