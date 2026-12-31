"use strict";
/* ---------- LIVE TIMER AND WIDGETS (iPhone app only) ----------
   IRON's screens sleep while another app is open, so the phone keeps its own copy of the timer: it counts down in the
   Dynamic Island and on the lock screen, and its buttons work there. When IRON is on screen again it takes over what
   happened meanwhile. The widgets show what this file writes; nothing here goes online.
   The other side: mobile/ios/App/Shared (timer) and mobile/ios/App/IronWidgets (what it looks like). */
const livePref = (k) => !(S.prefs && S.prefs[k] === false); // live: the live timer. wrec: recovery on widgets. Both on unless switched off
let LV_T = null, LV_OFF = false, LV_ALARM = false, LV_SEEN; // LV_SEEN: how many buttons were pressed outside IRON, as far as it knows

/* the step that comes after a set (or the one that is open), for "Next: Barbell bench press, set 3 of 4" */
function liveNext(d, k) {
  const steps = fxSteps(d), at = k ? steps.findIndex((s) => s.k === k) : -1;
  if (UI.fx && UI.fx.d === d) return fxNext(steps, UI.fx);
  return steps.slice(at + 1).find((s) => !s.done) || null;
}
/* the words beside the timer */
function liveScene() {
  const out = { ar: isAr(), workout: !!UI.fx, lead: '', name: '', detail: '', count: '', color: COLORS.upper }, d = UI.fx ? UI.fx.d : TM && TM.at ? TM.at[0] : UI.date || todayS();
  const s = liveNext(d, TM && TM.at && TM.at[1]), rest = fxRest();
  if (s && (UI.fx || rest)) {
    out.name = s.ex ? trText(E[s.ex].n) : trText(s.cd.m); out.color = s.c;
    const q = UI.fx || { d }, line = fxLine(q, s);
    out.detail = s.t === 'set' ? LA(`Set ${s.r + 1} of ${s.n}`, `المجموعة ${s.r + 1} من ${s.n}`) + ' · ' + line : line;
    out.count = s.t === 'set' ? `${s.r + 1}/${s.n}` : '';
  }
  if (TM && !rest && !UI.fx) { out.name = trText(TM.title.replace(/, set \d+$/, '')); out.detail = ''; }
  if (rest) out.lead = LA('Next', 'التالي');
  return out;
}
function liveTimer() {
  if (!TM) return null; const rest = fxRest();
  return {
    id: TM.id, rest, i: TM.i, end: TM.end / 1000, paused: !!TM.paused, left: TM.left || 0, adj: TM.adj || 0,
    phases: TM.phases.map((p, i) => { const w = timerWords(TM, i); return { l: String(fxPhase(p.l)), s: p.s, c: p.c || COLORS.cardio, t: w.title, b: w.body }; }),
    raw: JSON.stringify({ title: TM.title, phases: TM.phases, n: TM.n, re: TM.re || null }),
  };
}
/* tell the phone, shortly after the last change. Never while IRON is in the background: there the phone's own copy counts */
function liveSoon() { if (!NATIVE) return; clearTimeout(LV_T); LV_T = setTimeout(liveSend, 80); }
function liveSend() {
  LV_T = null; if (!NATIVE || TM_AWAY || PHONE_OFF) return Promise.resolve();
  const scene = liveScene(), timer = liveTimer();
  return nQuiet('liveSet', { timer: timer ? JSON.stringify(timer) : '', scene: JSON.stringify(scene), live: livePref('live'), alerts: !!prefs().alerts && (N_ALERTS === 'granted' || bellOf() === 'alarm'), bell: bellOf(), seen: LV_SEEN }).then((r) => { if (r) { LV_OFF = r.allowed === false; LV_ALARM = !!r.alarm; } });
}
/* the sound at the end of a rest, outside IRON: iron (an alert with IRON's own sound), alarm (rings in Silent mode too, iOS 26), off */
const bellOf = () => (['alarm', 'off'].includes(prefs().bell) ? prefs().bell : 'iron');
function bellPick() {
  return `<div class="u-mt-8" id="set-bell">${setOpts(LA('Sound', 'الصوت'), [['iron', LA('Alert', 'تنبيه')], ['alarm', LA('Alarm', 'منبّه')], ['off', LA('Silent', 'صامت')]].filter(([v]) => v !== 'alarm' || LV_ALARM || bellOf() === 'alarm').map(([v, l]) => [bellOf() === v, `data-a="bell" data-v="${v}"`, l]))}${LV_ALARM ? `<p class="muted u-fs-14 u-m-8-0-0">${LA('Alarm also rings in Silent mode, until you stop it.', 'يرنّ المنبّه في وضع الصامت أيضًا، حتى توقفه.')}</p>` : ''}</div>`;
}
async function bellSet(v) {
  if (v === 'alarm') { const r = await nQuiet('alarmAsk'); if (!r || r.state !== 'granted') { toast(LA('Allow alarms for IRON in iPhone Settings', 'اسمح بالمنبّهات لتطبيق IRON من إعدادات iPhone')); return; } }
  if (v === 'iron') delete prefs().bell; else prefs().bell = v;
  save(); liveSend(); settingsSheet();
}
/* starts the same timer again after the phone closed IRON in the background, with what it does when it ends */
function liveRestore(t) {
  let raw = null; try { raw = JSON.parse(t.raw); } catch (e) { /* started from the widget */ }
  const [kind, d, k] = (raw && raw.re) || [], make = { cardio: () => cardioTimer(d), set: () => setTimer(d, k), mv: () => moveTimer(d, k) }[kind];
  TM = null; if (make) make(); else startTimer(raw ? raw.title : 'Rest', raw ? raw.phases : t.phases.map((p) => ({ l: 'Rest', s: p.s, c: p.c })));
  if (!TM) return; // the plan changed and that move is gone
  if (raw) TM.phases = raw.phases;
  TM.id = t.id; if (raw && raw.n != null) TM.n = raw.n;
}
async function liveTake() {
  const r = await nQuiet('liveTake'), read = (x) => { try { return JSON.parse(x); } catch (e) { return null; } };
  if (r) LV_SEEN = r.presses;
  const stop = r && read(r.stopped), t = r && read(r.timer), long = 12 * 3600;
  if (stop) {
    if (!TM && stop.raw) liveRestore({ id: stop.id, raw: stop.raw, phases: [] });
    if (TM && TM.id === stop.id) { const old = TM; TM = null; drawTimer(); timerChanged(); if (old.stop) old.stop(stop.ran); }
  }
  if (t && !(t.end < Date.now() / 1000 - long)) {
    const over = !t.paused && t.i >= t.phases.length - 1 && t.end * 1000 <= Date.now();
    if ((!TM || TM.id !== t.id) && !(over && t.rest)) liveRestore(t);
    if (TM && TM.id === t.id) { Object.assign(TM, { i: t.i, end: t.end * 1000, paused: t.paused, left: t.left, adj: t.adj, lastBeep: null }); drawTimer(); }
  }
  TM_AWAY = document.hidden;
  if (!TM_AWAY) liveSoon();
}
/* a tap on a widget or on the live timer */
function liveOpen(url) {
  const to = (/^trainiron:\/\/(\w+)/.exec(url) || [])[1]; if (UI.ob || !S.prof && !S.start) return;
  if (to === 'recovery') { closeSheet(); if (UI.fx) focusClose(); UI.tab = 'whoop'; rerender(); }
  else if ((to === 'today' || to === 'timer') && !UI.fx) { closeSheet(); UI.date = todayS(); UI.tab = 'train'; rerender(); }
}

/* ---------- widgets ---------- */
function wdDay(d, t0) {
  const k = tplOf(d), t = k && T[k], out = { d, n: '', f: '', m: '', c: COLORS.rest, k: 'none', p: 0, x: !!S.done[d] };
  if (!t) { out.n = LA('No plan', 'لا توجد خطة'); return out; }
  out.n = trText(t.n); out.c = KCOLOR(t.k); out.k = t.k === 'rest' ? 'rest' : '';
  if (t.k === 'rest') { out.f = LA('Walk, stretch, sleep', 'مشي وتمدد ونوم'); return out; }
  out.f = trText(t.f); const n = Math.round(estimate(d).total), mv = t.k === 'long' ? 0 : hMoves(d).length;
  out.m = (mv ? LA(`${mv} moves · `, `${mv} تمارين · `) : '') + LA(`${n} min`, `${n} د`);
  if (d === t0 && !out.x) out.p = Math.min(1, Math.round(pctOf(units(d)) * 100) / 100);
  return out;
}
function wdRecovery(t) {
  const live = (typeof recLive === 'function' ? recLive() : S.whoop.connected) || !!((S.wdata || {})[t] && S.wdata[t].src === 'checkin'), x = live && (S.wdata || {})[t];
  if (!x || x.rec == null) return null;
  const l = { g: LA('Full session', 'جلسة كاملة'), y: LA('Lighter session', 'جلسة أخف'), r: LA('Recovery only', 'تعافٍ فقط') }[readyOf(t) || recBand(x.rec)];
  return { d: t, v: Math.round(x.rec), c: recCol(x.rec), l };
}
/* two weeks from this week's Sunday, so the widgets stay right when IRON isn't opened for some days */
function wdBoard() {
  const t = todayS(), from = sunOf(t);
  return { ar: isAr(), on: livePref('wrec'), days: Array.from({ length: 14 }, (_, i) => wdDay(addD(from, i), t)), rec: livePref('wrec') ? wdRecovery(t) : null, dow: isAr() ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'] };
}
let WD_LAST = '';
function wdSend() {
  if (!NATIVE || PHONE_OFF || !S || !S.start || UI.ob) return;
  let b; try { b = JSON.stringify(wdBoard()); } catch (e) { logError('widgets: ' + (e && e.message), 'widgets'); return; }
  if (b !== WD_LAST) { WD_LAST = b; nQuiet('widgetsSet', { board: b }); }
}

/* ---------- settings ---------- */
function liveCard() {
  return `<div class="card u-mt-12" id="set-live"><h4 class="disp">${LA('Live timer and widgets', 'المؤقت المباشر والأدوات')}</h4>${tgl(LA('Live timer', 'المؤقت المباشر'), livePref('live'), 'data-a="livetog" data-f="live"')}${tgl(LA('Recovery on widgets', 'التعافي على الأدوات'), livePref('wrec'), 'data-a="livetog" data-f="wrec"')}
  ${LV_OFF ? `<p class="muted u-fs-14 u-m-8-0-0">${LA('Live Activities are off for IRON in iPhone Settings.', 'الأنشطة المباشرة متوقفة لتطبيق IRON في إعدادات iPhone.')}</p>` : ''}</div>`;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-a="bell"]'); if (b) { bellSet(b.dataset.v); return; }
  const el = ev.target.closest('[data-a="livetog"]'); if (!el) return; const p = prefs(), f = el.dataset.f;
  if (livePref(f)) p[f] = false; else delete p[f]; // only the choice to switch off is kept
  save(); liveSoon(); wdSend(); settingsSheet();
});

if (NATIVE) {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (LV_T) { clearTimeout(LV_T); liveSend(); } TM_AWAY = true; wdSend(); } else { liveTake(); wdSend(); }
  });
  window.addEventListener('ironlive', () => liveTake());
  window.addEventListener('load', () => { liveTake(); setTimeout(wdSend, 1500); });
  setInterval(() => { if (!document.hidden) wdSend(); }, 15000); // whatever changed on screen reaches the widgets, also if IRON is closed abruptly
}
