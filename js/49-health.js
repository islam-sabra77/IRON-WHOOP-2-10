"use strict";
/* ---------- APPLE HEALTH (iPhone app only) ----------
   IRON's own recovery for people with an Apple Watch and no WHOOP or Oura. The phone hands over sleep, HRV and heart
   rate; everything is worked out here, on the phone:
   - each night: HRV while asleep, average heart rate while asleep and time asleep;
   - compared with the person's own last 30 nights, once 7 nights are there. A normal night is green.
   It is IRON's estimate, never Apple's or WHOOP's score. The watch's HRV (SDNN) is another measure than WHOOP's (RMSSD),
   so these numbers never go into S.wdata and never share an average with another source.
   What leaves this file: S.hlv, one letter per day for the session it led to (g, y, r), so other phones and the website
   show the same workout. The measurements stay in a file on this iPhone that no backup copies, and never go to AI, the
   website or a shared page. A coach sees them only if the person switches that on. Rules and sources: mobile/README.md. */
const HK_LS = 'iron-health', HK_DAYS = 90, HK_BASE = 30, HK_NEED = 7, HK_MIN = 3; // days kept, nights compared with, nights needed, shortest night (hours)
let HK = (() => { try { return JSON.parse(localStorage.getItem(HK_LS) || '{}') || {}; } catch (e) { return {}; } })();
let HK_N = {}, HK_D = {}, HK_HAS = false, HK_BUSY = false, HK_AT = 0; // nights as measured, the same nights scored, the phone has Apple Health, reading now, last read
const hkSave = () => { try { localStorage.setItem(HK_LS, JSON.stringify(HK)); } catch (e) { /* storage blocked */ } };
/* connected on this phone, and the source in use: WHOOP comes first, then Oura */
const hkOn = () => NATIVE && !!HK.on && !(S.whoop && S.whoop.connected) && !(S.oura && S.oura.connected);
const hkMean = (a) => a.reduce((p, q) => p + q, 0) / a.length;

/* sleep pieces [start, end, stage, minutes from UTC or null], times in ms, stage 0 awake, 1 core or unknown, 2 deep, 3 REM.
   Pieces less than 90 minutes apart are one night. It counts for the day of waking up; the longest one of a day wins, so naps don't count. */
function hkNights(list, dayOf) {
  const day = dayOf || ((ms, tz) => (tz == null ? ds(new Date(ms)) : new Date(ms + tz * 6e4).toISOString().slice(0, 10))), L = [], K = ['', 'light', 'deep', 'rem'];
  let c = null;
  list.filter((x) => x[2] > 0 && x[1] > x[0]).sort((a, b) => a[0] - b[0]).forEach(([s, e, st, tz]) => {
    if (!c || s - c.e > 90 * 6e4) L.push(c = { s, e: s, dur: 0, light: 0, deep: 0, rem: 0, tz: null });
    const from = Math.max(s, c.e); if (e <= from) return; // two devices can report the same hours
    c.dur += e - from; c[K[st] || 'light'] += e - from; c.e = e; if (tz != null) c.tz = tz;
  });
  const out = {}, h = (ms) => Math.round(ms / 36e3) / 100;
  L.forEach((x) => { const d = day(x.e, x.tz); if (x.dur < HK_MIN * 36e5 || (out[d] && out[d].dur >= h(x.dur))) return;
    out[d] = { s: x.s, e: x.e, dur: h(x.dur), light: h(x.light), deep: h(x.deep), rem: h(x.rem), awake: h(x.e - x.s - x.dur) }; });
  return out;
}
/* one night against the 30 before it. HRV 50%, heart rate 30%, sleep 20%; with one of the first two missing the other takes its share.
   Someone whose nights hardly differ isn't called red over what the watch itself can be off by: 12% for a night's HRV, 2 bpm */
function hkScore(N, d) {
  const x = N[d]; if (!x) return null;
  const v = [], r = []; let seen = x.hrv || x.hr ? 1 : 0;
  for (let i = 1; i <= HK_BASE; i++) { const y = N[addD(d, -i)]; if (!y) continue; if (y.hrv) v.push(Math.log(y.hrv)); if (y.hr) r.push(y.hr); if (y.hrv || y.hr) seen++; }
  const clip = (z) => Math.max(-3, Math.min(3, z)), sd = (a, least) => { const m = hkMean(a); return Math.max(least, Math.sqrt(hkMean(a.map((q) => (q - m) ** 2)))); }, ok = (a) => a.length >= HK_NEED - 1;
  const out = { rec: null, hrv: x.hrv || null, rhr: x.hr || null, sleep: { dur: x.dur, light: x.light, deep: x.deep, rem: x.rem, awake: x.awake, bed: x.s, wake: x.e }, src: 'apple', hrvD: null, rhrD: null, n: Math.min(HK_NEED, seen) };
  let zv = null, zr = null;
  if (x.hrv && ok(v)) { const m = hkMean(v); zv = clip((Math.log(x.hrv) - m) / sd(v, 0.12)); out.hrvD = x.hrv / Math.exp(m) - 1; }
  if (x.hr && ok(r)) { const m = hkMean(r); zr = clip((m - x.hr) / sd(r, 2)); out.rhrD = x.hr - m; }
  if (zv == null && zr == null) { out.learn = seen < HK_NEED || !!(x.hrv || x.hr); if (out.learn) out.n = Math.min(HK_NEED - 1, seen); return out; }
  const body = zv == null ? 0.8 * zr : zr == null ? 0.8 * zv : 0.5 * zv + 0.3 * zr, c = body + 0.2 * Math.max(-3, Math.min(1, x.dur - 7));
  out.rec = Math.min(99, Math.round(c < -1.4 ? 33 + (c + 1.4) * 14 : 75 + c * (c < 0 ? 30 : 20))); // red from 33 down to about 10: a bad night, not a 1%
  out.lvl = recBand(out.rec);
  out.low = { hrv: zv != null && zv <= -0.5 && out.hrvD <= -0.05, hr: zr != null && zr <= -0.5 && out.rhrD >= 1.5, sleep: x.dur < 6.5, noHrv: !x.hrv };
  return out;
}
/* the reasons in words, in the language of the moment */
function hkWhy(x) {
  const w = [LA(`IRON recovery ${x.rec}%`, `تعافي IRON ${x.rec}%`)], l = x.low, n = Math.round(x.rhrD || 0), h = Math.floor(x.sleep.dur), m = Math.round((x.sleep.dur - h) * 60);
  if (l.hrv) w.push(LA(`HRV ${Math.round(-x.hrvD * 100)}% below your normal`, `تقلب نبض القلب أقل بنسبة ${Math.round(-x.hrvD * 100)}% من معدلك`));
  if (l.hr) w.push(LA(`heart rate asleep ${n} bpm above your normal`, `نبض النوم أعلى بمقدار ${n} ${n <= 10 ? 'نبضات' : 'نبضة'} في الدقيقة من معدلك`));
  if (l.sleep) w.push(LA(`${h}h ${m}m asleep`, `نوم ${h} س ${m} د`));
  if (l.noHrv) w.push(LA('no HRV last night', 'بلا قياس لتقلب النبض الليلة الماضية'));
  return w;
}
const hkBuild = () => { HK_D = {}; Object.keys(HK_N).forEach((d) => { HK_D[d] = hkScore(HK_N, d); }); };
/* what a day shows: the watch's night, or the morning check-in where the night has no score */
function hkDay(d) {
  const a = HK_D[d], c = (S.wdata || {})[d]; if (a && a.rec != null) return a;
  return c && c.src === 'checkin' ? (a ? Object.assign({}, a, { rec: c.rec, src: 'checkin' }) : c) : a || null;
}
const hkFull = (d) => { const a = HK_D[d]; return a && a.rec != null ? Object.assign({}, a, { why: hkWhy(a) }) : null; };
/* the day's session came from Apple Health and not from the person or a wearable: AI and shared pages leave it out */
const hkLed = (d) => !!((S.hlv || {})[d] && !S.ready[d] && readyOf(d) === S.hlv[d] && !(S.whoop && S.whoop.connected && S.whoop.auto) && !(S.oura && S.oura.connected && S.oura.auto !== false));
/* what a coach may see of a day: each source has its own switch */
const recShared = (d, sh) => (sh.health && hkOn() && HK_D[d]) || (sh.whoop ? (S.wdata || {})[d] : null) || null;

/* the session each night led to. A day keeps its letter once its workout has started, and days before connecting get none */
function hkLetters() {
  const t = todayS(), L = S.hlv = S.hlv || {}; let ch = false;
  Object.keys(HK_D).forEach((d) => { const x = HK_D[d]; if (x.rec == null || !HK.from || d < HK.from || d > t || (L[d] && d !== t) || msTrained(d) || ((S.logs || {})[d] || {})._t0) return;
    if (L[d] !== x.lvl) { L[d] = x.lvl; ch = true; } });
  return ch;
}
async function hkSync(force) {
  if (!hkOn() || HK_BUSY || PHONE_OFF) return; const t = todayS();
  if (!force && HK_D[t] && HK_D[t].rec != null && Date.now() - HK_AT < 20 * 6e4) return;
  HK_BUSY = true;
  try {
    const st = await nCall('healthStatus'); HK_HAS = !!st.available;
    if (!st.available || st.ask) { HK.on = false; hkSave(); rerender(); return; } // a phone restored from a backup asks again
    const was = JSON.stringify([HK_N, S.hlv || {}]), found = hkNights((await nCall('healthSleep', { days: HK_DAYS + 1 })).sleep || []), cut = addD(t, -HK_DAYS);
    // nights already kept stay as they are; the newest can still be growing while the watch hands them over
    const read = Object.keys(found).filter((d) => d >= cut && (!HK_N[d] || d >= addD(t, -2) || !(HK_N[d].hrv || HK_N[d].hr))).sort();
    const got = read.length ? (await nCall('healthHeart', { windows: read.map((d) => [found[d].s, found[d].e]) })).nights || [] : [];
    if (!HK.on || PHONE_OFF) return; // disconnected meanwhile
    read.forEach((d, i) => { const g = got[i] || {}, v = (g.hrv || []).filter((q) => q > 0); HK_N[d] = Object.assign(found[d], { hrv: v.length ? Math.round(Math.exp(hkMean(v.map(Math.log))) * 10) / 10 : null, hr: g.hr ? Math.round(g.hr * 10) / 10 : null }); });
    Object.keys(HK_N).forEach((d) => { if (d < cut) delete HK_N[d]; });
    hkBuild(); const led = hkLetters(); HK_AT = Date.now();
    if (JSON.stringify([HK_N, S.hlv || {}]) !== was) { await nCall('healthKeep', { text: JSON.stringify(HK_N) }); if (led) save(); rerender(); }
  } catch (e) { logError('Apple Health: ' + (e && e.code || 'failed'), 'health'); if (force) toast(LA('Couldn’t read Apple Health. Try again.', 'تعذّرت قراءة تطبيق صحتي. حاول مجددًا.')); }
  finally { HK_BUSY = false; }
}
async function hkConnect() {
  try { const st = await nCall('healthStatus'); if (st.ask || st.unsure) await nCall('healthAsk'); } catch (e) { logError('Apple Health: ' + (e && e.code || 'didn’t open'), 'health'); toast(LA('Apple Health didn’t open. Try again.', 'لم يُفتح تطبيق صحتي. حاول مجددًا.')); return; }
  HK = { on: true, from: todayS() }; hkSave(); HK_AT = 0; const p = hkSync(true); hkRedraw(); await p; rerender(); hkRedraw();
}
/* IRON forgets everything it read; what is in Apple Health stays there */
async function hkDisconnect() {
  await nQuiet('healthForget'); const t = todayS(), L = S.coachLink, seen = L && L.share && L.share.health;
  HK = {}; hkSave(); HK_N = {}; HK_D = {}; if ((S.hlv || {})[t] && !msTrained(t)) S.hlv[t] = '';
  if (seen) { L.share.health = 0; chChanged(); } save(); rerender(); hkRedraw(); toast(LA('Apple Health disconnected', 'فُصل تطبيق صحتي'));
}
const hkRedraw = () => { if (document.getElementById('set-rec')) settingsSheet('recovery'); };

/* ---------- what the pages show ---------- */
const HK_ABOUT = () => LA('IRON’s own estimate, not Apple’s or WHOOP’s score. It compares last night’s HRV, heart rate while asleep and sleep time with your own last 30 nights. A normal night for you is green. Not medical advice.', 'تقدير من IRON، وليس درجة Apple أو WHOOP. يقارن تقلب نبض القلب ونبض القلب أثناء النوم ومدة النوم في الليلة الماضية بآخر 30 ليلة لك. الليلة المعتادة لك خضراء. ليس نصيحة طبية.');
/* no score yet: how far along, or nothing measured last night */
const hkLearn = (d) => { const x = HK_D[d]; return x && x.learn ? [LA('Learning your normal', 'نتعرّف على معدلك'), LA(`${x.n} of ${HK_NEED} nights`, `${x.n} من ${HK_NEED} ليالٍ`)] : null; };
/* the recovery part of a workout page */
function hkCard(d) {
  const x = hkFull(d), t = todayS(), L = hkLearn(d);
  if (!x) return d !== t ? '' : `<div class="whoop"><div class="wtop"><b>${L ? L[0] : LA('Recovery', 'التعافي')}</b><span class="muted u-fs-14">${L ? L[1] : HK_D[d] ? LA('No heart data last night', 'لا بيانات للقلب الليلة الماضية') : LA('No sleep from last night', 'لا نوم من الليلة الماضية')}</span></div></div>`;
  const pct = (v) => (v > 0 ? '+' : '') + Math.round(v * 100) + '%', n = Math.round(x.rhrD || 0), lv = { g: LA('a full session', 'جلسة كاملة'), y: LA('a lighter session', 'جلسة أخف'), r: LA('recovery only', 'تعافٍ فقط') }[S.ready[d]];
  return `<div class="whoop" style="--c:${recCol(x.rec)}"><div class="wstats"><div><b class="disp num recnum">${x.rec}%</b><span>${LA('Recovery', 'التعافي')}</span></div><div><b class="disp num">${x.hrv ? Math.round(x.hrv) : '–'}</b><span>${LA('HRV ms', 'HRV')}${x.hrvD != null ? `${LA(',', '،')} <bdi dir="ltr">${pct(x.hrvD)}</bdi>` : ''}</span></div><div><b class="disp num">${x.rhr ? Math.round(x.rhr) : '–'}</b><span>${LA('HR asleep', 'نبض النوم')}${x.rhrD != null ? `${LA(',', '،')} <bdi dir="ltr">${n > 0 ? '+' : ''}${n}</bdi>` : ''}</span></div></div>
  ${lv ? `<div class="wwhy">${LA(`You chose ${lv}.`, `اخترت ${lv}.`)} <button class="linkbtn" data-a="useWhoop">${LA('Use recovery instead', 'استخدم التعافي بدلًا من ذلك')}</button></div>` : ''}
  ${lowStreak(d) >= 3 && d === t ? `<div class="wwhy u-mt-6">${LA('<b>Three low days in a row.</b> Keep the rest of this week lighter.', '<b>ثلاثة أيام منخفضة متتالية.</b> خفّف بقية هذا الأسبوع.')}</div>` : ''}</div>`;
}
/* its line in Settings, Recovery source. Apple never says whether reading was allowed, so an empty answer names both reasons */
function hkRow() {
  if (!NATIVE || !HK_HAS) return '';
  const t = todayS(), days = Object.keys(HK_D), x = HK_D[t], L = hkLearn(t) || hkLearn(days.sort().pop()), none = hkOn() && !HK_BUSY && !days.some((d) => HK_N[d].hrv || HK_N[d].hr);
  const line = !HK.on ? LA('Not connected', 'غير متصل') : !hkOn() ? LA(`${recName()} comes first`, `الأولوية لـ ${recName()}`) : HK_BUSY ? LA('Reading…', 'تجري القراءة…') : none ? LA('Nothing found yet', 'لا بيانات بعد') : x && x.rec != null ? LA(`Connected · last night ${hm(x.sleep.dur)}`, `متصل · الليلة الماضية ${Math.floor(x.sleep.dur)} س ${Math.round(x.sleep.dur % 1 * 60)} د`) : L ? `${L[0]} · ${L[1]}` : x ? LA('Connected · no heart data last night', 'متصل · لا بيانات للقلب الليلة الماضية') : LA('Connected · no sleep last night', 'متصل · لا نوم الليلة الماضية');
  return `<div class="srcrow ${hkOn() ? 'on' : ''}"><span><b>${LA('Apple Health', 'تطبيق صحتي')}</b><small>${line}</small></span>${HK.on ? `${hkOn() ? `<button class="mini" data-a="hksync">${LA('Sync', 'مزامنة')}</button>` : ''}<button class="mini u-tc-bad" data-a="hkoff">Disconnect</button>` : '<button class="mini p" data-a="hkon">Connect</button>'}</div>
  ${none ? `<p class="muted u-fs-14 u-m-8-0-0">${LA('Wear your Apple Watch to sleep. If access is off, turn it on in the Health app: your picture, Apps, IRON.', 'ارتدِ Apple Watch أثناء النوم. إذا كان الإذن متوقفًا، ففعّله في تطبيق صحتي: صورتك، ثم التطبيقات، ثم IRON.')}</p>` : ''}${HK.on ? infoTap(LA('What this score is', 'ما هذه الدرجة'), HK_ABOUT()) : ''}`;
}

document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a]'), a = el && el.dataset.a;
  if (a === 'hkon') { el.disabled = true; hkConnect().finally(() => { el.disabled = false; }); }
  if (a === 'hksync') hkSync(true).then(() => { hkRedraw(); toast(LA('Apple Health synced', 'تمت مزامنة تطبيق صحتي')); });
  if (a === 'hkoff') hkDisconnect(); });
if (NATIVE) {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') hkSync(false); });
  window.addEventListener('load', async () => {
    const st = await nQuiet('healthStatus'); HK_HAS = !!(st && st.available); if (!HK.on) return;
    try { HK_N = JSON.parse(((await nQuiet('healthKept')) || {}).text || '{}') || {}; } catch (e) { HK_N = {}; }
    hkBuild(); if (hkOn() && Object.keys(HK_D).length) rerender(); hkSync(false);
  });
}
