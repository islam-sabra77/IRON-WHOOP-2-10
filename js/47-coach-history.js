"use strict";
/* =====================================================================
   A CLIENT'S HISTORY, FOR THEIR COACH
   The client picks a period (S.coachLink.span): the last 6 weeks, 3 or 6 months, a year, everything, or dates of their own.
   Only days inside it leave the phone, in the hourly update as well as in the history box ("hist"), which is
   encrypted like the rest and replaces the one before it. A client who joined before periods existed has no span:
   their coach gets exactly what they got until then, about 6 weeks, until the client picks.
   The coach's phone keeps no history: it is fetched when the client is opened and lives in memory (CH), so when a
   client shortens the period the older days are gone from the server at once, and from the coach's IRON the next
   time it looks. The analysis below runs on the coach's phone.
   ===================================================================== */
const CH_SPANS = [['w6', ['6 weeks', '6 أسابيع'], 42], ['m3', ['3 months', '3 أشهر'], 91], ['m6', ['6 months', '6 أشهر'], 182], ['y1', ['1 year', 'سنة'], 365], ['all', ['Full history', 'كل السجل'], 0], ['dates', ['My dates', 'تواريخ أختارها'], 0]];
/* the days a span covers today: { a, b }, where '' means no limit on that side; null when no period was ever picked */
function chDays(sp) {
  if (!sp || !sp.k) return null; const x = CH_SPANS.find((q) => q[0] === sp.k), ok = (d) => (/^\d{4}-\d\d-\d\d$/.test(d || '') ? d : '');
  if (sp.k === 'dates') return { a: ok(sp.a), b: ok(sp.b) }; return { a: x && x[2] ? addD(todayS(), 1 - x[2]) : '', b: '' };
}
const chIn = (r, d) => !r || ((!r.a || d >= r.a) && (!r.b || d <= r.b));
const chDate = (d) => trText(short(d)) + (d.slice(0, 4) === todayS().slice(0, 4) ? '' : ' ' + d.slice(0, 4));
function chLabel(sp) {
  if (!sp) return LA('About 6 weeks', 'نحو 6 أسابيع'); if (sp.k !== 'dates') return LA(...(CH_SPANS.find((q) => q[0] === sp.k) || CH_SPANS[0])[1]);
  const r = chDays(sp); return r.b ? `${r.a ? chDate(r.a) : LA('Start', 'البداية')} – ${chDate(r.b)}` : r.a ? LA(`Since ${chDate(r.a)}`, `منذ ${chDate(r.a)}`) : LA('Full history', 'كل السجل');
}

/* =========================== CLIENT: WHAT LEAVES THE PHONE =========================== */
const chLogged = (d) => { const l = S.logs[d]; return !!l && Object.keys(l).some((k) => k[0] !== '_' && l[k] && l[k].ex && (l[k].sets || []).some((s) => s.d)); };
/* every day with anything on it, oldest first */
const chAllDays = () => { const t = todayS(); return [...new Set([S.logs, S.done, S.wdata, S.body, S.food].flatMap((o) => Object.keys(o || {})))].filter((d) => /^\d{4}-\d\d-\d\d$/.test(d) && d <= t).sort(); };
function chCount(sp) { const r = chDays(sp); return chAllDays().filter((d) => chIn(r, d) && ((S.done || {})[d] || chLogged(d))).length; }
/* s: [day, name, finished, minutes, cardio minutes, [[exercise, [[weight, reps or seconds, effort]…]]…]]; p: the days that had a session planned */
function chBuild(L) {
  const r = chDays(L.span), sh = L.share || {}, t = todayS(), days = [...new Set([...chAllDays(), ...(sh.health && hkOn() ? Object.keys(HK_D) : [])])].sort().filter((d) => chIn(r, d) && d <= t), h = { v: 1, at: Date.now(), span: L.span, a: r.a, b: r.b, nm: {} }, num = (v) => (v == null || isNaN(v) ? null : Math.round(v * 10) / 10);
  if (sh.train) {
    h.s = []; h.p = [];
    days.forEach((d) => { const l = S.logs[d] || {}, dn = (S.done || {})[d], ex = [];
      Object.keys(l).forEach((k) => { const o = l[k]; if (k[0] === '_' || !o || !o.ex || !E[o.ex]) return; const sets = (o.sets || []).filter((q) => q.d).map((q) => { const y = [q.w === '' || q.w == null ? 0 : +q.w, +q.r || 0]; if (q.e) y.push(+q.e); return y; }); if (sets.length) { ex.push([o.ex, sets]); h.nm[o.ex] = E[o.ex].n; } });
      const cm = isChk(d, 'cardio') ? +l._cm || (cardioFor(d) || {}).mins || 0 : 0; if (!ex.length && !dn && !cm) return;
      const k = tplOf(d), mins = l._t0 && dn && dn.t > l._t0 && dn.t - l._t0 < 4 * 36e5 ? Math.round((dn.t - l._t0) / 6e4) : 0;
      h.s.push([d, k && T[k] ? T[k].n : LA('Workout', 'تمرين'), dn ? 1 : 0, mins, cm, ex]); });
    for (let d = r.a && r.a > S.start ? r.a : S.start; d < t && d <= S.end && (!r.b || d <= r.b); d = addD(d, 1)) { const k = tplOf(d); if (isTraining(k) && T[k].k !== 'long') h.p.push(d); }
  }
  if (sh.whoop || sh.health && hkOn()) h.rec = days.map((d) => { const w = recShared(d, sh); return w && (w.rec != null || w.hrv != null || (w.sleep && w.sleep.dur != null)) ? [d, num(w.rec), num(w.hrv), num(w.rhr), num(w.sleep && w.sleep.dur)] : null; }).filter(Boolean);
  if (sh.body) h.wt = days.map((d) => { const w = mval('weight', d), f = mval('fat', d), m = mval('smm', d); return w != null || f != null || m != null ? [d, num(w), num(f), num(m)] : null; }).filter(Boolean);
  if (sh.food) h.food = days.map((d) => { const n = nutTot(d); if (!n.list.length) return null; const g = nutMacros(d); return [d, n.kcal, Math.round(n.p), g.kcal, g.prot]; }).filter(Boolean);
  return h;
}
async function chPush(force) {
  const L = S.coachLink; if (!L || !L.tok || L.ended || !L.span || UI.wdemo) return; const wait = L.histDue ? 60e3 : 3 * 3600e3;
  if (!force && Date.now() - (L.histTry || 0) < wait) return; L.histTry = Date.now();
  const key = await cmKey(L.key), h = chBuild(L); let enc = await sealState(h, key);
  /* years of training: the oldest sessions keep their best set only, so it always fits */
  if (enc.ct.length > 850000 && h.s) { const old = addD(todayS(), -365); h.s.forEach((s) => { if (s[0] < old) s[5].forEach((x) => { x[1] = [x[1].reduce((a, q) => (e1rm(q[0], q[1]) > e1rm(a[0], a[1]) ? q : a))]; }); }); h.cut = old; enc = await sealState(h, key); }
  await cmApi('PUT', 'id=' + L.id + '&box=hist', L.tok, { enc }); delete L.histDue; save();
}
/* a changed period or switch reaches the server right away; if that fails it is sent as soon as there is a connection */
let CH_T = null;
function chChanged() { const L = S.coachLink; if (!L) return; L.lastPush = 0; if (L.span) L.histDue = 1; save(); clearTimeout(CH_T); CH_T = setTimeout(() => { chSendAll().catch(() => {}); }, 1200); }
async function chSendAll() { clearTimeout(CH_T); await cmPush(true); await chPush(true); }

/* ---------- choosing the period ---------- */
function chPickHTML(sp) {
  const f = chAllDays()[0] || todayS(), box = (k, l, v, ph) => `<div class="bxsel" data-raw><span>${esc(l)}</span><input type="date" data-in="chd" data-f="${k}" value="${esc(v || '')}" min="${f}" max="${todayS()}" aria-label="${esc(l)}">${ph ? `<small class="muted">${esc(ph)}</small>` : ''}</div>`;
  return `<div class="chspan" role="radiogroup" aria-label="${esc(LA('How far back', 'إلى أي مدى'))}" data-raw>${CH_SPANS.map(([k, l]) => `<button role="radio" aria-checked="${sp.k === k}" class="${sp.k === k ? 'on' : ''}" data-a="chspan" data-v="${k}">${esc(LA(...l))}</button>`).join('')}</div>
  ${sp.k === 'dates' ? `<div class="grid2 u-mt-8">${box('a', LA('From', 'من'), sp.a)}${box('b', LA('To', 'إلى'), sp.b, sp.b ? '' : LA('Empty: keeps going', 'فارغ: يستمر'))}</div>` : ''}<p class="muted u-fs-14 u-ta-center u-m-8-0-0" id="chsum" data-raw>${esc(chSum(sp))}</p>`;
}
function chSum(sp) { const n = chCount(sp), r = chDays(sp); if (r.a && r.b && r.a > r.b) return LA('The end is before the start', 'النهاية قبل البداية'); if (!n) return LA('No workouts in this period yet', 'لا تمارين في هذه الفترة بعد'); const w = LA(n === 1 ? '1 workout' : `${n} workouts`, n === 1 ? 'تمرين واحد' : chArN(n, 'تمرينان', 'تمارين', 'تمرينًا')); return sp.k === 'dates' && r.b && r.b < todayS() ? LA(`${w}. New ones aren’t shared`, `${w}. لا تُشارك التمارين الجديدة`) : LA(`${w} so far`, `${w} حتى الآن`); }
/* true when a new period leaves out days the old one had */
function chNarrower(o, n) { const x = chDays(o) || { a: addD(todayS(), -41), b: '' }, y = chDays(n); return (!!y.a && (!x.a || y.a > x.a)) || (!!y.b && (!x.b || y.b < x.b)); }
function chSheet() {
  const L = S.coachLink; if (!L) return; const sp = UI.chs = UI.chs || clone(L.span) || { k: 'w6' };
  openSheet(`<h4 class="disp" data-raw>${esc(LA('How far back can your coach see?', 'إلى أي مدى يرى مدربك؟'))}</h4>${chPickHTML(sp)}${chNarrower(L.span, sp) ? `<div class="note u-mt-12" data-raw>${esc(LA('The rest leaves your coach’s IRON the next time it’s open. What they’ve already seen can’t be taken back.', 'يختفي الباقي من IRON لدى مدربك عند فتحه في المرة القادمة. لا يمكن سحب ما رآه بالفعل.'))}</div>` : ''}
  <button class="cta" data-a="chsave" data-raw>${esc(LA('Save', 'حفظ'))}</button>`);
}
/* one row inside "What your coach sees"; a client from before periods is asked once, in a card of its own */
const chRow = (L) => `<button class="cxrow chrow" style="--c:var(--upper)" data-a="chopen" data-raw><i aria-hidden="true"></i><span><b>${esc(LA('Period', 'الفترة'))}</b><small>${esc(chLabel(L.span))}</small></span><em>${esc(LA('Change', 'غيّر'))}</em></button>`;
const chAskCard = (L) => (L.span ? '' : `<div class="card"><h4 class="disp" data-raw>${esc(LA('Share more of your progress', 'شارك المزيد من تقدمك'))}</h4><p class="muted u-fs-14 u-m-0" data-raw>${esc(LA('Your coach sees about 6 weeks now.', 'يرى مدربك الآن نحو 6 أسابيع.'))}</p><button class="cta" data-a="chopen" data-raw>${esc(LA('Choose a period', 'اختر الفترة'))}</button></div>`);

/* =========================== COACH: GETTING IT =========================== */
const CH = {};
async function chLoad(c) {
  const m = CH[c.id]; if (!c.joined || c.gone || !c.histAt) { delete CH[c.id]; return; } if (m && (m.busy || m.at === c.histAt)) return;
  const n = CH[c.id] = { busy: 1, h: m && m.h, at: m && m.at };
  try { const j = await cmApi('GET', 'id=' + c.id + '&box=hist', c.tok); n.h = chClean(await openState(j.enc, await cmKey(c.key))); n.at = c.histAt; n.err = 0; } catch (e) { n.err = 1; if (e.status === 404) delete CH[c.id]; }
  n.busy = 0; if (UI.tab === 'coaching' && ['client', 'prog'].includes(cpAt().v) && cpAt().id === c.id && !cpTyping()) cpDraw();
}
/* what arrives is another phone's data: only numbers, days and plain words get through */
function chClean(h) {
  const D = (d) => /^\d{4}-\d\d-\d\d$/.test(d), N = (v) => (v == null || !isFinite(+v) ? null : +v), rows = (l, n) => (Array.isArray(l) ? l.filter((x) => Array.isArray(x) && D(x[0])).slice(-4000).map((x) => [x[0], ...Array.from({ length: n }, (_, i) => N(x[i + 1]))]) : null), nm = {};
  Object.keys((h && h.nm) || {}).slice(0, 600).forEach((k) => { nm[k] = String(h.nm[k]).slice(0, 80); });
  return { a: D(h.a) ? h.a : '', b: D(h.b) ? h.b : '', span: h.span, nm, p: Array.isArray(h.p) ? h.p.filter(D) : null, rec: rows(h.rec, 4), wt: rows(h.wt, 3), food: rows(h.food, 4), cut: D(h.cut) ? h.cut : '',
    s: Array.isArray(h.s) ? h.s.filter((x) => Array.isArray(x) && D(x[0])).slice(-3000).map((x) => ({ d: x[0], n: String(x[1] || '').slice(0, 60), done: x[2] ? 1 : 0, min: N(x[3]) || 0, cm: N(x[4]) || 0, ex: (Array.isArray(x[5]) ? x[5] : []).slice(0, 40).filter((e) => Array.isArray(e) && Array.isArray(e[1])).map((e) => ({ id: String(e[0]), sets: e[1].slice(0, 20).map((q) => [N(q[0]) || 0, N(q[1]) || 0, N(q[2])]) })) })) : null };
}
/* clients who haven't picked a period: the same page from the update their coach already has */
let CH_BY = null;
function chLite(c) {
  const d = c.data, sn = d && d.snap; if (!sn) return null; if (!CH_BY) { CH_BY = {}; Object.keys(E).forEach((k) => { CH_BY[E[k].n] = CH_BY[E[k].n] || k; }); }
  const nm = {}, id = (n) => { const k = CH_BY[n] || 'x:' + n; nm[k] = n; return k; };
  return { lite: 1, a: '', b: '', nm, p: null, s: (sn.sessions || []).length ? sn.sessions.map((s) => ({ d: s.d, n: s.title, done: 1, min: 0, cm: 0, ex: s.ex.map((x) => ({ id: id(x.n), sets: x.sets.map((q) => [+q[0] || 0, +q[1] || 0, q[2]]) })) })).reverse() : null,
    rec: (sn.rec || []).length ? sn.rec.map((r) => [r[0], r[1], r[2], null, r[3]]) : null, wt: (sn.wt || []).length ? sn.wt.map((w) => [w[0], w[1], null, null]) : null, food: d.food && d.food.length ? d.food : null };
}
const chOf = (c) => (CH[c.id] && CH[c.id].h) || chLite(c);

/* =========================== THE ANALYSIS =========================== */
const chMean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), chMed = (l) => { const s = l.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
/* Arabic: counted nouns change with the number, and an English name or a percent keeps its place in the sentence */
const chArN = (n, two, few, many) => (n === 1 ? many : n === 2 ? two : (n % 100 >= 3 && n % 100 <= 10) ? `${n} ${few}` : `${n} ${many}`), chArW = (n) => chArN(n, 'أسبوعين', 'أسابيع', 'أسبوعًا'), chIso = (t) => (prefs().lang === 'ar' ? `\u2068${t}\u2069` : t);
const chName = (h, id) => trText((E[id] && E[id].n) || h.nm[id] || id.replace(/^x:/, ''));
/* one point per session: the best estimated single, from sets of 12 or fewer where there are any (longer sets guess too high) */
function chLifts(h, a, b) {
  const by = {}; (h.s || []).forEach((s) => { if (s.d < a || s.d > b) return; s.ex.forEach((x) => { const e = E[x.id]; if (e && (e.bw || e.t)) return; const w = x.sets.filter((q) => q[0] > 0 && q[1] > 0), few = w.filter((q) => q[1] <= 12), l = few.length ? few : w; if (!l.length) return; const top = l.reduce((p, q) => (e1rm(q[0], q[1]) > e1rm(p[0], p[1]) ? q : p)); (by[x.id] = by[x.id] || []).push({ d: s.d, v: e1rm(top[0], top[1]), top, sets: x.sets }); }); });
  return Object.keys(by).map((id) => {
    const p = by[id], n = p.length, days = diffD(p[0].d, p[n - 1].d), o = { id, p, n, best: p.reduce((x, q) => (q.v > x.v ? q : x)) };
    /* start and now are the average of two sessions each, so one good or bad day doesn't decide it */
    if (n >= 4 && days >= 21) { o.from = (p[0].v + p[1].v) / 2; o.to = (p[n - 1].v + p[n - 2].v) / 2; o.pc = (o.to / o.from - 1) * 100; }
    const last = p.slice(-3), prior = p.slice(0, -3); if (n >= 5) { const bp = Math.max(...prior.map((q) => q.v)), first = prior.find((q) => q.v === bp); if (Math.max(...last.map((q) => q.v)) <= bp * 1.005 && diffD(first.d, last[2].d) >= 21 && diffD(last[2].d, b) <= 28) o.stall = Math.round(diffD(first.d, last[2].d) / 7); }
    return o;
  }).sort((x, y) => y.n - x.n || (x.id < y.id ? -1 : 1));
}
function chStats(h, a, b) {
  const inR = (d) => d >= a && d <= b, o = { a, b, days: diffD(a, b) + 1 }, S0 = (h.s || []).filter((s) => inR(s.d)), dn = new Set(S0.filter((s) => s.done).map((s) => s.d));
  o.s = S0; o.n = S0.length; o.wk = o.days / 7; if (h.p) { o.pl = h.p.filter(inR); o.dn = o.pl.filter((d) => dn.has(d)).length; }
  o.lifts = chLifts(h, a, b); const pc = o.lifts.filter((x) => x.pc != null).map((x) => x.pc); o.str = pc.length >= 2 ? chMed(pc) : null;
  o.rec = (h.rec || []).filter((r) => inR(r[0])); o.food = (h.food || []).filter((r) => inR(r[0])); o.wt = (h.wt || []).filter((r) => inR(r[0]) && r[1] != null);
  /* weight: the average of the first and last week of weigh-ins, and the pace between them */
  if (o.wt.length >= 4 && diffD(o.wt[0][0], o.wt[o.wt.length - 1][0]) >= 14) { const f = o.wt[0][0], l = o.wt[o.wt.length - 1][0], x = o.wt.filter((r) => diffD(f, r[0]) < 7), y = o.wt.filter((r) => diffD(r[0], l) < 7), m = (q) => chMean(q.map((r) => r[1])), mid = (q) => chMean(q.map((r) => diffD(f, r[0]))); o.w0 = m(x); o.w1 = m(y); o.dw = o.w1 - o.w0; o.pace = o.dw / ((mid(y) - mid(x)) / 7); o.pcw = o.pace / o.w0 * 100; }
  o.weeks = []; for (let w = sunOf(a); w <= b; w = addD(w, 7)) { const e = addD(w, 6), I = (d) => d >= w && d <= e, ss = S0.filter((s) => I(s.d)), av = (l, i) => chMean(l.filter((r) => I(r[0]) && r[i] != null).map((r) => r[i]));
    o.weeks.push({ w, n: ss.length, dn: ss.filter((s) => s.done).length, pl: o.pl ? o.pl.filter(I).length : null, sets: ss.reduce((q, s) => q + s.ex.reduce((z, x) => z + x.sets.length, 0), 0), cm: ss.reduce((q, s) => q + s.cm, 0), rec: av(o.rec, 1), hrv: av(o.rec, 2), slp: av(o.rec, 4), whole: w >= a && e <= b }); }
  /* sets per muscle in an average week that had training */
  const on = o.weeks.filter((w) => w.sets).length; if (on >= 2) { o.mus = {}; MV_MUSC.forEach((m) => { o.mus[m] = 0; }); S0.forEach((s) => s.ex.forEach((x) => { const M = musclesOf(x.id); if (!M) return; M.p.forEach((m) => { if (m in o.mus) o.mus[m] += x.sets.length; }); M.s.forEach((m) => { if (m in o.mus) o.mus[m] += x.sets.length / 2; }); })); MV_MUSC.forEach((m) => { o.mus[m] /= on; }); o.on = on; }
  return o;
}
const chSets = (g) => [g === 'muscle' ? 10 : g === 'strength' ? 8 : 6, 20];
const chMus = (m) => LA(MUSC_NAME[m], BX_MUSC_AR[m]), chPc = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)) + '%', chAnd = (l) => (l.length > 1 ? l.slice(0, -1).join(LA(', ', '، ')) + LA(' and ', ' و') + l[l.length - 1] : l[0] || '');
/* what a coach would act on, worst first. Every line needs enough data behind it; with too little it isn't said */
function chFind(h, o, goal) {
  const out = [], add = (p, t, s) => out.push({ p, t, s }), L = o.lifts;
  if (o.pl && o.pl.length >= 6) {
    const r = o.dn / o.pl.length, dn = new Set(o.s.filter((s) => s.done).map((s) => s.d)), cut = addD(o.b, -27), A = o.pl.filter((d) => d >= cut), B0 = o.pl.filter((d) => d < cut), q = (l) => l.filter((d) => dn.has(d)).length / l.length;
    if (r < 0.7) add(90, LA(`Does ${Math.round(r * 100)}% of planned sessions`, `يؤدي ${Math.round(r * 100)}% من الجلسات المخططة`), 'bad'); else if (r >= 0.9) add(20, LA(`Does ${Math.round(r * 100)}% of planned sessions`, `يؤدي ${Math.round(r * 100)}% من الجلسات المخططة`), 'ok');
    if (A.length >= 5 && B0.length >= 5 && q(A) < q(B0) - 0.15) add(85, LA(`Attendance fell from ${Math.round(q(B0) * 100)}% to ${Math.round(q(A) * 100)}% in the last 4 weeks`, `انخفض الحضور من ${Math.round(q(B0) * 100)}% إلى ${Math.round(q(A) * 100)}% في آخر 4 أسابيع`), 'bad');
    const by = {}; o.pl.forEach((d) => { const k = dow(d), x = by[k] = by[k] || [0, 0]; x[0]++; if (!dn.has(d)) x[1]++; }); const wd = Object.keys(by).filter((k) => by[k][1] >= 3 && by[k][1] / by[k][0] >= 0.5).sort((x, y) => by[y][1] - by[x][1])[0]; if (wd != null) add(80, LA(`Misses most ${DN[wd]}s: ${by[wd][1]} of ${by[wd][0]}`, `يفوته معظم أيام ${AR_DAY[wd]}: ${by[wd][1]} من ${by[wd][0]}`), 'warn');
  }
  L.filter((x) => x.stall).slice(0, 2).forEach((x) => add(70, LA(`${chName(h, x.id)}: no new best in ${x.stall} weeks`, `${chIso(chName(h, x.id))}: لا رقم جديد منذ ${chArW(x.stall)}`), 'warn'));
  const dr = L.filter((x) => x.pc != null && x.pc <= -5 && !x.stall)[0]; if (dr) add(72, LA(`${chName(h, dr.id)} is down ${Math.abs(Math.round(dr.pc))}%`, `${chIso(chName(h, dr.id))}: انخفض ${Math.abs(Math.round(dr.pc))}%`), 'warn');
  const up = L.filter((x) => x.pc != null && x.pc >= 3 && !x.stall).sort((x, y) => y.pc - x.pc)[0]; if (up) add(30, LA(`${chName(h, up.id)} is up ${Math.round(up.pc)}%`, `${chIso(chName(h, up.id))}: ارتفع ${Math.round(up.pc)}%`), 'ok');
  if (o.mus && o.on >= 3) { const [lo] = chSets(goal), low = MV_MUSC.filter((m) => o.mus[m] < lo * 0.7).sort((x, y) => o.mus[x] - o.mus[y]).slice(0, 3); if (low.length && low.length < 3 + MV_MUSC.length) add(50, LA(`${chAnd(low.map(chMus))}: well under ${lo} sets a week`, `${chAnd(low.map(chMus))}: أقل بكثير من ${lo} مجموعات أسبوعيًا`), 'warn'); }
  const wh = o.weeks.filter((w) => w.whole), lw = wh[wh.length - 1], bf = wh.slice(-5, -1).filter((w) => w.sets); if (lw && bf.length >= 3) { const m = chMean(bf.map((w) => w.sets)); if (lw.sets > m * 1.4 && lw.sets - m >= 12) add(60, LA(`Last full week had ${Math.round((lw.sets / m - 1) * 100)}% more sets than usual`, `في آخر أسبوع كامل مجموعات أكثر من المعتاد بنسبة ${Math.round((lw.sets / m - 1) * 100)}%`), 'warn'); }
  const cut = addD(o.b, -13), av = (l, i) => { const x = l.filter((r) => r[i] != null).map((r) => r[i]); return x.length >= 7 ? chMean(x) : null; }, now = o.rec.filter((r) => r[0] >= cut), was = o.rec.filter((r) => r[0] < cut), hv = [av(was, 2), av(now, 2)], rh = [av(was, 3), av(now, 3)], sl = av(now, 4);
  if (hv[0] && hv[1] && hv[1] <= hv[0] * 0.9) add(76, LA(`HRV is ${Math.round((1 - hv[1] / hv[0]) * 100)}% below normal for 2 weeks`, `تغيّر معدل النبض أقل من المعتاد بنسبة ${Math.round((1 - hv[1] / hv[0]) * 100)}% منذ أسبوعين`), 'bad'); else if (rh[0] && rh[1] && rh[1] >= rh[0] + 5) add(76, LA(`Resting heart rate is ${Math.round(rh[1] - rh[0])} above normal for 2 weeks`, `نبض الراحة أعلى من المعتاد بمقدار ${Math.round(rh[1] - rh[0])} منذ أسبوعين`), 'bad');
  if (sl != null && sl < 6.5) add(55, LA(`Sleeps ${hm(sl)} a night lately`, `ينام ${hm(sl)} في الليلة مؤخرًا`), 'warn');
  if (o.pcw != null) { const w = `${Math.abs(o.pcw).toFixed(1)}%`; if (o.pcw < -1) add(78, LA(`Losing ${w} of body weight a week, which is fast`, `يفقد ${w} من وزنه أسبوعيًا، وهذا سريع`), 'bad'); else if (goal === 'fat' && o.pcw > -0.1 && diffD(o.wt[0][0], o.wt[o.wt.length - 1][0]) >= 21) add(65, o.pcw > 0.1 ? LA('Weight is going up, and the goal is losing fat', 'الوزن يرتفع والهدف خسارة الدهون') : LA('Weight is steady, and the goal is losing fat', 'الوزن ثابت والهدف خسارة الدهون'), 'warn'); else if (goal === 'muscle' && o.pcw < -0.25) add(65, LA('Losing weight, and the goal is building muscle', 'يفقد الوزن والهدف بناء العضلات'), 'warn'); else if (goal === 'fat' && o.pcw <= -0.3) add(25, LA(`Losing ${w} of body weight a week`, `يفقد ${w} من وزنه أسبوعيًا`), 'ok'); }
  if (o.food.length >= 7) { const x = o.food.filter((r) => r[4]).map((r) => r[2] / r[4]), m = chMean(x); if (m != null && m < 0.85) add(58, LA(`Eats ${Math.round(m * 100)}% of the protein target on logged days`, `يأكل ${Math.round(m * 100)}% من هدف البروتين في الأيام المسجلة`), 'warn'); }
  return out.sort((x, y) => y.p - x.p);
}

/* =========================== THE PAGE =========================== */
const CH_RANGE = [['w6', ['6 wk', '6 أسابيع'], 42], ['m3', ['3 mo', '3 أشهر'], 91], ['m6', ['6 mo', '6 أشهر'], 182], ['y1', ['1 yr', 'سنة'], 365], ['all', ['All', 'الكل'], 0]];
const chFirst = (h) => [h.s && h.s[0] && h.s[0].d, h.rec && h.rec[0] && h.rec[0][0], h.wt && h.wt[0] && h.wt[0][0], h.food && h.food[0] && h.food[0][0]].filter(Boolean).sort()[0] || '';
function chRange(h) { const first = chFirst(h) || todayS(), b = h.b && h.b < todayS() ? h.b : todayS(), len = diffD(first, b) + 1, l = CH_RANGE.filter((r) => !r[2] || r[2] < len), pick = l.find((r) => r[0] === UI.chr) || l.find((r) => r[0] === 'm3') || l[l.length - 1]; return { l, k: pick[0], a: pick[2] ? addD(b, 1 - pick[2]) : first, b, len, n: pick[2] }; }
const chNeed = (t) => `<p class="muted u-fs-14 u-m-0" data-raw>${esc(t)}</p>`;
const chCard = (t, body, tag) => `<div class="card"><div class="cxtop" data-raw><h4 class="disp">${esc(t)}</h4>${tag ? `<span class="cxpill">${esc(tag)}</span>` : ''}</div>${body}</div>`;
const chIns = (l) => l.map((x) => `<div class="chins ${x.s}" data-raw><i aria-hidden="true"></i><span>${prefs().lang === 'ar' ? '\u200F' : ''}${esc(prefs().lang === 'ar' ? x.t.replace(/[\d.]+%/g, chIso) : x.t)}</span></div>`).join('');
/* bars by week, or by month once there are more than 27 weeks. back: what was planned behind what was done */
function chBars(o, val, col, tip, back) {
  let g = o.weeks.map((w) => ({ d: w.w, l: [w] })); if (g.length > 27) { const m = {}; o.weeks.forEach((w) => { const k = addD(w.w, 3).slice(0, 7); (m[k] = m[k] || { d: k + '-01', m: 1, l: [] }).l.push(w); }); g = Object.values(m); }
  const sum = (x, f) => x.l.reduce((a, w) => a + (f(w) || 0), 0); if (g.length > 2 && !g[0].l[0].whole && !sum(g[0], val) && !(back && sum(g[0], back))) g.shift(); /* a cut-off first week with nothing in it */
  if (g.length < 2) return ''; const id = 'cb' + (++CHART_N), W0 = 340, H = 128, X0 = 26, Y0 = 10, Y1 = 104, bw = (W0 - X0) / g.length, mx = Math.max(1, ...g.map((x) => Math.max(sum(x, val), back ? sum(x, back) : 0))); let q = '';
  [0, mx / 2, mx].forEach((v) => { const y = Y1 - v / mx * (Y1 - Y0); if (v % 1 && mx < 4) return; q += `<line x1="${X0}" x2="${W0}" y1="${y}" y2="${y}" stroke="var(--ln)"/><text x="${X0 - 5}" y="${y + 3.5}" text-anchor="end" font-size="10" font-weight="700" fill="var(--mu)">${Math.round(v)}</text>`; });
  const lab = (x) => (x.m ? trText(MN[+x.d.slice(5, 7) - 1].slice(0, 3)) + ' ' + x.d.slice(0, 4) : trText(short(x.d)));
  g.forEach((x, i) => { const v = sum(x, val), p = back ? sum(x, back) : 0, xx = X0 + i * bw + bw * 0.16, ww = bw * 0.68, r = Math.min(3, ww / 3), bar = (n, c, z) => (n ? `<rect x="${xx.toFixed(1)}" y="${(Y1 - n / mx * (Y1 - Y0)).toFixed(1)}" width="${ww.toFixed(1)}" height="${(n / mx * (Y1 - Y0)).toFixed(1)}" rx="${r}" fill="${c}" ${z || ''}/>` : ''); q += bar(p, 'var(--sf2)', 'stroke="var(--ln)"') + bar(v, col) + `<rect x="${(X0 + i * bw).toFixed(1)}" y="${Y0}" width="${bw.toFixed(1)}" height="${Y1 - Y0}" fill="transparent" data-a="chartpt" data-c="${id}" data-x="${((X0 + (i + 0.5) * bw) / W0 * 100).toFixed(1)}" data-y="${Math.max(30, Y1 - v / mx * (Y1 - Y0)).toFixed(1)}" data-t="${esc(lab(x) + ' · ' + tip(v, p))}"/>`; });
  [0, g.length - 1].forEach((i) => { q += `<text x="${i ? W0 : X0}" y="${H - 6}" text-anchor="${i ? 'end' : 'start'}" font-size="10" font-weight="700" fill="var(--mu)">${esc(lab(g[i]))}</text>`; });
  return `<div class="achart" id="${id}" dir="ltr" data-raw><svg viewBox="0 0 ${W0} ${H}" width="100%" role="img" aria-label="${esc(g.map((x) => lab(x) + ': ' + tip(sum(x, val), back ? sum(x, back) : 0)).slice(-12).join('; '))}">${q}</svg><span class="ctip"></span></div>`;
}
/* a line of at most 40 points: single days when they fit, otherwise averages of equal stretches */
function chLine(l, c, u) { l = l.filter((p) => p.v != null); const n = Math.ceil(l.length / 40); if (n > 1) l = Array.from({ length: Math.ceil(l.length / n) }, (_, i) => { const s = l.slice(i * n, i * n + n); return { d: s[s.length - 1].d, v: chMean(s.map((p) => p.v)) }; }); return `<div dir="ltr">${axisChart(l, c, u)}</div>`; }

function chProgHTML(c) {
  const h = chOf(c), m = CH[c.id], tab = cpAt().tab || 'sum', head = `<div class="phead cxhead" data-raw>${cpAva(c)}<h2 class="pagetitle disp">${esc(LA('Progress', 'التقدّم'))}</h2>@@</div>`;
  if (!h || !chFirst(h)) return head.replace('@@', '') + `<div class="card">${chNeed(m && m.busy ? LA('Loading', 'جارٍ التحميل') : LA('Nothing shared for this period yet.', 'لا شيء مشارك في هذه الفترة بعد.'))}</div>`;
  const r = chRange(h), o = chStats(h, r.a, r.b), shared = h.lite ? LA('6 weeks', '6 أسابيع') : chLabel(h.span);
  return head.replace('@@', () => `<span class="cxpill chshared">${esc(shared)}${m && m.err ? ' · ' + esc(LA('offline', 'بلا اتصال')) : ''}</span>`)
    + bxSeg([['sum', LA('Summary', 'ملخص')], ['lifts', LA('Lifts', 'الرفعات')], ['body', LA('Body', 'الجسم')], ['log', LA('Log', 'السجل')]], tab, 'chtab')
    + (r.l.length > 1 && tab !== 'log' ? `<div class="chspan chr" data-raw>${r.l.map(([k, l]) => `<button class="${k === r.k ? 'on' : ''}" aria-pressed="${k === r.k}" data-a="chr" data-v="${k}">${esc(LA(...l))}</button>`).join('')}</div>` : '')
    + (tab === 'lifts' ? chLiftsHTML(h, o) : tab === 'body' ? chBodyHTML(h, o) : tab === 'log' ? chLogHTML(h) : chSumHTML(c, h, o, r));
}
function chSumHTML(c, h, o, r) {
  const goal = cmAns(c).goal, f = chFind(h, o, goal), adh = o.pl && o.pl.length >= 3 ? o.dn / o.pl.length : null, a14 = c.data && c.data.adh14, first = h.s && h.s[0] ? h.s[0].d : o.b, wk = Math.max(1, (diffD(first > o.a ? first : o.a, o.b) + 1) / 7);
  /* the stretch of the same length before this one, when all of it was shared */
  const pa = r.n ? addD(o.a, -r.n) : '', pv = pa && chFirst(h) <= pa ? chStats(h, pa, addD(o.a, -1)) : null, dl = (now, was, u) => (now == null || was == null || Math.abs(now - was) < (u ? 1 : 0.1) ? '' : `<em class="${now > was ? 'up' : 'dn'}">${now > was ? '↑' : '↓'} ${u ? Math.round(Math.abs(now - was)) + u : Math.abs(now - was).toFixed(1)}</em>`), pAdh = pv && pv.pl && pv.pl.length >= 3 ? pv.dn / pv.pl.length : null;
  const box = (v, l, d, col) => `<div class="stat" data-raw><b class="num" ${col ? `style="color:${col}"` : ''}>${v}</b><span>${esc(l)}</span>${d || ''}</div>`;
  let x = h.s ? `<div class="grid2 cxgrid">${adh != null ? box(Math.round(adh * 100) + '%', LA('Sessions done', 'الجلسات المنجزة'), dl(adh * 100, pAdh == null ? null : pAdh * 100, '%'), adh >= 0.7 ? '' : 'var(--warn)') : box(a14 && a14.of ? `${a14.done}/${a14.of}` : '–', LA('Sessions, 2 weeks', 'الجلسات، أسبوعان'))}${box((o.n / wk).toFixed(1), LA('Workouts a week', 'التمارين أسبوعيًا'), dl(o.n / wk, pv ? pv.n / pv.wk : null))}${box(o.str == null ? '–' : chPc(o.str), LA('Strength', 'القوة'), '', o.str == null ? '' : o.str >= 1 ? 'var(--ok)' : o.str <= -1 ? 'var(--bad)' : '')}${box(o.dw == null ? '–' : (o.dw > 0 ? '+' : o.dw < 0 ? '−' : '') + Math.abs(toDisp(+Math.abs(o.dw).toFixed(1))) + ' ' + unitW(), LA('Body weight', 'وزن الجسم'))}</div>` : '';
  x += chCard(LA('What stands out', 'أبرز ما يظهر'), f.length ? chIns(f.slice(0, 5)) : chNeed(o.n < 6 ? LA('Too early to say. It takes about 6 workouts.', 'الوقت مبكر. يلزم نحو 6 تمارين.') : LA('Nothing needs attention.', 'لا شيء يحتاج انتباهًا.')));
  if (o.s.length) { x += chCard(LA('Workouts', 'التمارين'), chBars(o, (w) => (w.pl != null && o.pl.length ? w.dn : w.n), 'var(--upper)', (v, p) => (p ? LA(`${v} of ${p}`, `${v} من ${p}`) : String(v)), o.pl && o.pl.length ? (w) => w.pl : null) || chNeed(LA('Needs 2 weeks of training.', 'يلزم أسبوعان من التدريب.')), o.pl && o.pl.length ? LA('done of planned', 'المنجز من المخطط') : '');
    x += chCard(LA('Working sets', 'المجموعات'), chBars(o, (w) => w.sets, 'var(--lower)', (v) => LA(`${v} sets`, `${v} مجموعة`)) || chNeed(LA('Needs 2 weeks of training.', 'يلزم أسبوعان من التدريب.')));
    x += chCard(LA('Sets per muscle', 'المجموعات لكل عضلة'), o.mus ? chMusHTML(o, goal) : chNeed(LA('Needs 2 weeks of training.', 'يلزم أسبوعان من التدريب.')), LA('a week', 'أسبوعيًا')); }
  return x + `<button class="cta" data-a="bxopenb" data-v="${c.id}" data-raw>${esc(c.lastPlan ? LA('Adjust the plan', 'عدّل الخطة') : LA('Build a plan', 'ابنِ خطة'))}</button>`;
}
function chMusHTML(o, goal) {
  const [lo, hi] = chSets(goal), top = 26; return MV_MUSC.map((m) => { const n = Math.round(o.mus[m] * 2) / 2, c = n < lo ? 'var(--warn)' : n > hi ? 'var(--upper)' : 'var(--ok)'; return `<div class="mvrow2" data-raw><span>${esc(chMus(m))}</span><div class="mvbar chm"><i class="band" style="inset-inline-start:${lo / top * 100}%;width:${(hi - lo) / top * 100}%"></i><i class="fill" style="width:${Math.min(100, n / top * 100)}%;background:${c}"></i></div><b class="num">${n}</b></div>`; }).join('') + `<p class="muted u-fs-12 u-m-8-0-0" data-raw><span class="mvkey"></span> ${LA(`${lo} to ${hi} sets a week`, `من ${lo} إلى ${hi} مجموعة أسبوعيًا`)}</p>`;
}
const chKg = (v) => `${Math.round(toDisp(v))} ${unitW()}`;
function chLiftsHTML(h, o) {
  if (!h.s) return `<div class="card">${chNeed(LA('Workouts aren’t shared.', 'التمارين غير مشارَكة.'))}</div>`; const l = o.lifts, all = UI.chall ? l : l.slice(0, 8);
  if (!l.length) return `<div class="card">${chNeed(LA('No weights logged in this period.', 'لا أوزان مسجلة في هذه الفترة.'))}</div>`;
  return `<div class="card cxlist">${all.map((x) => { const on = UI.chl === x.id, tag = x.stall ? `<span class="chtag warn">${esc(LA(`${x.stall} wk flat`, `ثابت ${chArW(x.stall)}`))}</span>` : x.pc != null ? `<span class="chtag ${x.pc >= 1 ? 'ok' : x.pc <= -1 ? 'bad' : ''}">${chPc(x.pc)}</span>` : `<span class="chtag">${x.n}×</span>`;
    return `<div class="chlift ${on ? 'open' : ''}"><button data-a="chlift" data-v="${esc(x.id)}" aria-expanded="${on}" data-raw><span><b>${esc(chName(h, x.id))}</b><small class="num">${esc(LA('Best', 'الأفضل'))} ${toDisp(x.best.top[0])}×${x.best.top[1]} · ${x.n === 1 ? esc(LA('1 session', 'جلسة واحدة')) : esc(LA(`${x.n} sessions`, chArN(x.n, 'جلستان', 'جلسات', 'جلسة')))}</small></span>${x.n > 1 ? `<i dir="ltr">${spark(x.p.slice(-20).map((q) => q.v))}</i>` : '<i></i>'}${tag}</button>
    ${on ? `<div data-raw>${x.n > 1 ? chLine(x.p.map((q) => ({ d: q.d, v: toDisp(q.v) })), 'var(--upper)', unitW()) : ''}${x.pc != null ? `<div class="cxstats"><div><b class="num">${chKg(x.from)}</b><span>${esc(LA('Start', 'البداية'))}</span></div><div><b class="num">${chKg(x.to)}</b><span>${esc(LA('Now', 'الآن'))}</span></div><div><b class="num">${chKg(x.best.v)}</b><span>${esc(LA('Best', 'الأفضل'))}</span></div></div>` : chNeed(LA('A trend needs 4 sessions over 3 weeks.', 'يلزم 4 جلسات على مدى 3 أسابيع لمعرفة الاتجاه.'))}<ul class="chsets">${x.p.slice(-6).reverse().map((q) => `<li><span>${esc(chDate(q.d))}</span><b class="num"><bdi>${esc(cpSets({ sets: q.sets }))}</bdi></b></li>`).join('')}</ul></div>` : ''}</div>`; }).join('')}</div>
  ${l.length > 8 && !UI.chall ? `<button class="cta ghost" data-a="challift" data-raw>${esc(LA(`All ${l.length} lifts`, `كل الرفعات: ${l.length}`))}</button>` : ''}<p class="muted u-fs-13 u-ta-center" data-raw>${esc(LA('Estimated best single from logged sets.', 'أفضل رفعة تقديرية من المجموعات المسجلة.'))}</p>`;
}
function chBodyHTML(h, o) {
  let x = ''; const at = (l, i) => l.filter((r) => r[i] != null).map((r) => ({ d: r[0], v: r[i] })), av = (l, i) => chMean(at(l, i).map((p) => p.v)), st = (l) => `<div class="cxstats" data-raw>${l.map(([v, t]) => `<div><b class="num">${v}</b><span>${esc(t)}</span></div>`).join('')}</div>`;
  if (h.wt) { x += chCard(LA('Body weight', 'وزن الجسم'), o.wt.length > 1 ? chLine(o.wt.map((r) => ({ d: r[0], v: toDisp(r[1]) })), 'var(--upper)', unitW()) + (o.pace != null ? st([[toDisp(+o.w0.toFixed(1)), LA('Start', 'البداية')], [toDisp(+o.w1.toFixed(1)), LA('Now', 'الآن')], [(o.pace > 0 ? '+' : o.pace < 0 ? '−' : '') + Math.abs(toDisp(+Math.abs(o.pace).toFixed(2))), LA('A week', 'أسبوعيًا')]]) : chNeed(LA('A pace needs 4 weigh-ins over 2 weeks.', 'يلزم 4 قياسات خلال أسبوعين لمعرفة المعدل.'))) : chNeed(LA('Not enough weigh-ins.', 'قياسات الوزن غير كافية.')));
    [[2, LA('Body fat', 'دهون الجسم'), '%', '#7B4DFF'], [3, LA('Muscle', 'العضلات'), 'kg', 'var(--mob)']].forEach(([i, t, u, c]) => { const p = at((h.wt || []).filter((r) => r[0] >= o.a && r[0] <= o.b), i); if (p.length > 1) x += chCard(t, chLine(u === 'kg' ? p.map((q) => ({ d: q.d, v: toDisp(q.v) })) : p, c, u === 'kg' ? unitW() : u)); }); }
  if (h.rec) { x += o.rec.length > 1 ? chCard(LA('Recovery', 'الاستشفاء'), chLine(at(o.rec, 1), 'var(--ok)', '%') + st([[av(o.rec, 1) == null ? '–' : Math.round(av(o.rec, 1)) + '%', LA('Recovery', 'الاستشفاء')], [av(o.rec, 2) == null ? '–' : Math.round(av(o.rec, 2)), 'HRV'], [av(o.rec, 3) == null ? '–' : Math.round(av(o.rec, 3)), LA('Resting HR', 'نبض الراحة')]]), LA('average', 'المتوسط')) + (at(o.rec, 4).length > 1 ? chCard(LA('Sleep', 'النوم'), chLine(at(o.rec, 4), '#7B4DFF', LA('h', 'س')), hm(av(o.rec, 4))) : '') : chCard(LA('Recovery', 'الاستشفاء'), chNeed(LA('No WHOOP days in this period.', 'لا أيام WHOOP في هذه الفترة.'))); }
  if (h.food) { const f = o.food, hit = f.filter((r) => r[4] && r[2] >= r[4] * 0.9).length; x += chCard(LA('Food', 'الأكل'), f.length >= 3 ? st([[Math.round(chMean(f.map((r) => r[1]))), LA('kcal a day', 'سعرة يوميًا')], [Math.round(chMean(f.map((r) => r[2]))) + ' ' + LA('g', 'غ'), LA('Protein a day', 'البروتين يوميًا')], [`${hit}/${f.length}`, LA('Protein hit', 'بلغ البروتين')]]) : chNeed(LA('Needs 3 logged days.', 'يلزم 3 أيام مسجلة.')), LA(`${f.length} of ${o.days} days logged`, `${f.length} من ${o.days} يومًا`)); }
  return x || `<div class="card">${chNeed(LA('Body, recovery and food aren’t shared.', 'الجسم والاستشفاء والأكل غير مشارَكة.'))}</div>`;
}
/* every workout, newest first, with the planned ones that didn't happen */
function chLogHTML(h) {
  if (!h.s) return `<div class="card">${chNeed(LA('Workouts aren’t shared.', 'التمارين غير مشارَكة.'))}</div>`; const has = new Set(h.s.map((s) => s.d)), l = h.s.concat((h.p || []).filter((d) => !has.has(d)).map((d) => ({ d, miss: 1 }))).sort((a, b) => (a.d < b.d ? 1 : -1)), n = UI.chn || 24; let m = '', x = '';
  l.slice(0, n).forEach((s) => { const k = s.d.slice(0, 7); if (k !== m) { x += `${m ? '</div>' : ''}<div class="card"><h4 class="disp" data-raw>${esc(LA(MN[+k.slice(5) - 1], AR_MON[+k.slice(5) - 1]) + ' ' + k.slice(0, 4))}</h4>`; m = k; }
    x += s.miss ? `<div class="chmiss" data-raw><i aria-hidden="true"></i><span>${esc(LA('Missed', 'فائتة'))}</span><small>${esc(chDate(s.d))}</small></div>` : `<details class="cxsess" style="--c:${s.done ? 'var(--ok)' : 'var(--warn)'}" data-raw><summary><i aria-hidden="true"></i><span><b>${esc(trText(s.n))}</b><small>${esc([chDate(s.d), s.ex.length ? LA(`${s.ex.reduce((a, q) => a + q.sets.length, 0)} sets`, `${s.ex.reduce((a, q) => a + q.sets.length, 0)} مجموعة`) : '', s.min ? LA(`${s.min} min`, `${s.min} د`) : '', s.cm ? LA(`cardio ${s.cm} min`, `كارديو ${s.cm} د`) : ''].filter(Boolean).join(' · '))}</small></span><span class="chev">${CHEV}</span></summary><ul>${s.ex.map((q) => `<li><span>${esc(chName(h, q.id))}</span><b class="num"><bdi>${esc(cpSets({ sets: q.sets, t: E[q.id] && E[q.id].t }))}</bdi></b></li>`).join('')}</ul></details>`; });
  return l.length ? x + '</div>' + (l.length > n ? `<button class="cta ghost" data-a="chmore" data-raw>${esc(LA('Show older', 'اعرض الأقدم'))}</button>` : '') : `<div class="card">${chNeed(LA('No workouts in this period.', 'لا تمارين في هذه الفترة.'))}</div>`;
}
/* the short version on the client's page */
function chClientCard(c) {
  const h = chOf(c); if (!h || !chFirst(h)) return ''; const r = chRange(h), o = chStats(h, r.a, r.b), f = chFind(h, o, cmAns(c).goal).slice(0, 3);
  return chCard(LA('Progress', 'التقدّم'), (f.length ? chIns(f) : chNeed(LA('Nothing needs attention.', 'لا شيء يحتاج انتباهًا.'))) + `<button class="cta ghost" data-a="chprog" data-v="${c.id}" data-raw>${esc(LA('Full progress', 'التقدّم الكامل'))}</button>`, h.lite ? LA('6 weeks', '6 أسابيع') : LA(...CH_RANGE.find((q) => q[0] === r.k)[1]));
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v; if (!/^ch/.test(a) || a === 'chartpt') return;
  if (a === 'chspan') { const cur = UI.chs || { k: 'w6' }; UI.chs = v === 'dates' ? { k: v, a: cur.a || addD(todayS(), -90), b: cur.b || '' } : { k: v }; const p = document.getElementById('panel'), y = p.scrollTop; if (UI.chj) cmJoinSheet(); else chSheet(); p.scrollTop = y; }
  else if (a === 'chopen') { UI.chj = 0; UI.chs = null; chSheet(); }
  else if (a === 'chsave') { const L = S.coachLink, r = chDays(UI.chs); if (!L) return; if (UI.chs.k === 'dates' && ((!r.a && !r.b) || (r.a && r.b && r.a > r.b))) { toast(LA('Check the dates', 'تحقق من التواريخ')); return; }
    L.span = clone(UI.chs); UI.chs = null; closeSheet(); chChanged(); cpDraw(); chSendAll().then(() => { toast(LA('Your coach’s view is updated', 'تم تحديث ما يراه مدربك')); cpDraw(); }).catch(() => toast(LA('Saved. It’s sent when you’re back online', 'حُفظ، ويُرسل عند عودة الاتصال'))); }
  else if (a === 'chprog') { UI.chr = UI.chr || ''; UI.chl = null; UI.chn = 0; UI.chall = 0; cpGo({ v: 'prog', id: v }); }
  else if (a === 'chtab') cpSwap(Object.assign({}, cpAt(), { tab: v }));
  else if (a === 'chr') { UI.chr = v; cpDraw(); } else if (a === 'chlift') { UI.chl = UI.chl === v ? null : v; cpDraw(); } else if (a === 'challift') { UI.chall = 1; cpDraw(); } else if (a === 'chmore') { UI.chn = (UI.chn || 24) + 40; cpDraw(); }
});
document.addEventListener('change', (ev) => { const el = ev.target; if (!el.dataset || el.dataset.in !== 'chd' || !UI.chs) return; UI.chs[el.dataset.f] = el.value; const s = document.getElementById('chsum'); if (s) s.textContent = chSum(UI.chs); if (!UI.chj) setTimeout(() => { if (document.querySelector('[data-a="chsave"]') && document.activeElement !== el) chSheet(); }, 350); });
