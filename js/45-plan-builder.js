"use strict";
/* =====================================================================
   PLAN BUILDER FOR COACHES
   A plan starts blank, from IRON's draft, from a saved plan or with AI, and is then written in five steps:
   training (the week and its sessions), food, supplements, recovery (both in 51-coach-care-builder.js), and send. In a session every exercise can carry the coach's own
   numbers: sets, reps, reps in reserve, rest, tempo, weight, a note and a request for a video. They travel as the
   fourth item of an exercise entry, [id, role, 0, {s,r,i,q,t,w,pc,n,v}], which older versions of IRON leave alone.
   An exercise without them follows IRON's own sets and reps ("Auto").
   UI.cm = { cid: client id, pkg: the plan package, open: the exercise that is unfolded }.
   Drafts stay on this phone (iron-coach-draft) until they are sent.
   ===================================================================== */

/* =========================== THE CLIENT'S SIDE OF A COACH'S NUMBERS =========================== */
const coPlan = () => (S.prof && S.prof.plan && S.prof.plan.co) || null;
/* a day whose lifts all carry the coach's own numbers */
function coOn(d) { const t = T[tplOf(d)]; if (!t || !t.blocks || !t.blocks.length || !coPlan()) return false; return t.blocks.every((b) => b.i.every((x) => x[3])); }
function coWeek(d) { const co = coPlan(); if (!co || !co.from || d < co.from) return 0; return Math.floor(diffD(sunOf(co.from), sunOf(d)) / 7) + 1 - (pausedWks(d) - pausedWks(co.from)); }
const coEasy = (d) => { const co = coPlan(), w = coWeek(d); return !!(co && co.deload && w > 0 && w % co.deload === 0); };
/* weeks since the last easy week, starting at 0 */
function coStep(d) { const co = coPlan(), w = Math.max(1, coWeek(d)); return co && co.deload ? (w - 1) % co.deload : w - 1; }
function coRx(r0, p, d, ex, role) {
  const co = coPlan() || {}, t = !!E[ex].t, adj = [], step = coStep(d);
  let sets = p.s || r0.sets, rir = p.i != null ? String(p.i) : r0.rir0, reps = t ? +p.r || +r0.reps || 30 : String(p.r || r0.reps);
  const s0 = sets, rir0 = rir;
  if (coEasy(d)) { sets = Math.max(1, Math.ceil(sets / 2)); rir = String(Math.min(6, +rir + 2)); adj.push('cdl'); } else {
    if (co.prog === 'sets' && step >= 2) { sets += Math.min(2, Math.floor(step / 2)); adj.push('cst'); }
    if (co.prog === 'reps') { const up = step % 4; if (t) reps += up * 5; else { const [a, b] = rangeOf(reps); reps = a === b ? String(a + up) : `${a + up}-${b + up}`; } }
    /* the plan can ease off by itself on a low recovery day, and always does around an injury */
    if (co.auto && readyOf(d) === 'y') { if (role === 'main') { if (+rir < 2) { rir = '2'; adj.push('yr'); } } else { sets--; adj.push('y-'); } }
    const ir = typeof injRampHit === 'function' ? injRampHit(ex, d) : null;
    if (ir) { sets--; const fl = ir.frac < 0.5 ? 3 : 2; if (+rir < fl) rir = String(fl); adj.push('ir'); }
  }
  return { sets: Math.max(1, Math.min(12, sets)), reps, rir, rest: p.q != null ? p.q : r0.rest, base: s0, rir0, adj, co: p };
}
/* the weight to try: the coach's own number first, then what the last sessions say */
function coLoad(it, d, lp) {
  const p = it.rx.co, easy = coEasy(d), none = { d, sets: [] };
  if (p.w) return { lp: lp || none, w: easy ? roundTo(p.w * 0.85, 0.5) : p.w, why: LA('Set by your coach', 'حدده مدربك'), co: 1 };
  const h = (hist()[it.ex] || []).filter((x) => x.d < d && diffD(x.d, d) <= 120);
  if (p.pc && h.length) { const best = Math.max(...h.flatMap((x) => x.sets.map((s) => e1rm(+s.w, +s.r)))); return { lp, w: roundTo(best * p.pc / 100 * (easy ? 0.85 : 1), 2.5), why: LA(`${p.pc}% of your best`, `${p.pc}% من أفضل ما رفعت`), co: 1 }; }
  if (!lp) return null;
  const tgt = rangeOf(it.rx.reps)[1], top = Math.max(...lp.sets.map((s) => +s.w)), reps = lp.sets.map((s) => +s.r), inc = it.role === 'main' || it.role === 'sec' ? 2.5 : 1;
  if (easy) return { lp, w: roundTo(top * 0.85, inc), why: LA('Easy week: about 15% lighter', 'أسبوع خفيف: أخف بنحو 15%') };
  if (reps.every((r) => r >= tgt)) return { lp, w: top + inc, why: LA('You reached the top of the range, add weight', 'وصلت إلى أعلى النطاق، زد الوزن') };
  if (reps.filter((r) => r < rangeOf(it.rx.reps)[0] - 1).length >= 2) return { lp, w: roundTo(top * 0.95, inc), why: LA('Missed the target twice, trim a little', 'لم تصل إلى الهدف مرتين، خفف قليلًا') };
  return { lp, w: top, why: LA(`Same weight, aim for ${tgt} reps`, `الوزن نفسه، واستهدف ${tgt} تكرارات`) };
}
const coLine = (it) => (it.rx.co.pc ? ` · ${it.rx.co.pc}%` : '');
const coCue = (it) => (it.rx.co.n ? `<div class="cocue" data-raw><b>${esc(LA('Coach', 'المدرب'))}</b><span>${esc(it.rx.co.n)}</span></div>` : '');
function coWeekTag(d) { const co = coPlan(), w = coWeek(d); return co.weeks && w <= co.weeks ? LA(`Week ${w} of ${co.weeks}`, `الأسبوع ${w} من ${co.weeks}`) : LA(`Week ${w}`, `الأسبوع ${w}`); }
function coNote(d) {
  const co = coPlan(), who = LA('Your coach’s plan.', 'خطة مدربك.');
  const line = coEasy(d) ? LA('An easy week: about half the sets.', 'أسبوع خفيف: نحو نصف المجموعات.') : co.prog === 'reps' && coStep(d) % 4 ? LA(`This week: ${coStep(d) % 4} more per set than week 1.`, `هذا الأسبوع: +${coStep(d) % 4} لكل مجموعة عن الأسبوع الأول.`) : '';
  return `<div class="note" data-raw><b>${esc(who)}</b> ${esc(line || co.n || '')}</div>`;
}

/* =========================== THE PACKAGE =========================== */
const BX_KINDS = [['upper', 'Upper', 'علوي'], ['lower', 'Lower', 'سفلي'], ['full', 'Full body', 'كامل الجسم']];
const BX_CARDIO = [['Incline treadmill walk', 'مشي مائل على السير'], ['Brisk walk outside', 'مشي سريع في الخارج'], ['Bike', 'دراجة'], ['Rowing machine', 'جهاز التجديف'], ['Elliptical', 'إليبتكال'], ['Easy run', 'جري خفيف'], ['Swim', 'سباحة'], ['Stair climber', 'جهاز الدرج'], ['Jump rope', 'نط الحبل']];
const BX_DAY = [['Sun', 'أحد'], ['Mon', 'اثنين'], ['Tue', 'ثلاثاء'], ['Wed', 'أربعاء'], ['Thu', 'خميس'], ['Fri', 'جمعة'], ['Sat', 'سبت']];
const BX_DEF = { main: { s: 4, r: '6-8', i: 2, q: 150 }, sec: { s: 3, r: '8-10', i: 2, q: 120 }, acc: { s: 3, r: '10-12', i: 2, q: 75 }, arm: { s: 3, r: '10-12', i: 1, q: 60 }, pre: { s: 2, r: '12-15', i: 3, q: 45 }, coreR: { s: 3, r: '10-12', q: 45 }, coreT: { s: 3, r: 30, q: 45 } };
const bxGoal = () => cmAns(cmById(UI.cm.cid)).goal;
/* the numbers a new exercise starts with, by its job in the session and the person's goal */
function bxDef(id, role) {
  const g = bxGoal(), p = Object.assign({}, BX_DEF[role] || BX_DEF.acc);
  if (E[id].t) { p.r = E[id].s || 30; return p; }
  if (g === 'strength' && role === 'main') Object.assign(p, { s: 5, r: '3-5', q: 180 }); else if (g === 'strength' && role === 'sec') Object.assign(p, { r: '5-8', q: 150 });
  else if ((g === 'fat' || g === 'health') && role === 'main') Object.assign(p, { s: 3, r: '8-10', q: 120 });
  return p;
}
/* what an exercise shows: its own numbers, or the ones IRON starts from */
function bxNums(x) { if (x[3]) return x[3]; const sc = SCH.F[x[1]] || SCH.F.acc; return { s: sc[0], r: E[x[0]].t ? (x[1] === 'coreT' ? sc[1] : E[x[0]].s || 30) : String(sc[1]), i: 3, q: REST[x[1]] || 60, auto: 1 }; }
/* warm-ups and mobility for all three kinds of session, from the person's answers */
function bxLists(a) { const P = buildPlan(Object.assign({}, a, { split: ['gUA', 'gLA', 'gFA'], days: [0, 2, 4] })); return { mob: P.mob, wu: P.wu }; }
const bxMeta = (weeks) => ({ n: '', weeks: weeks || 8, prog: 'reps', deload: 4, auto: 1 });
function bxBlank(c) {
  const b = cmBase(c), a = cmAns(c), l = bxLists(a);
  b.keys = []; b.plan.tpls = {}; b.plan.map = { 0: 'rest', 1: 'rest', 2: 'rest', 3: 'rest', 4: 'rest', 5: 'rest', 6: 'rest' };
  Object.assign(b.plan, l, { co: bxMeta() }); return b;
}
function bxDraft(c) { const b = cmBase(c), a = cmAns(c); Object.assign(b.plan, bxLists(a), { co: Object.assign(bxMeta(Math.min(16, Math.max(4, +a.weeks || 8))), { deload: 0, prog: 'same' }) }); return b; }
/* a plan from an older version of IRON has no settings and may miss a list */
function bxOpenPkg(p, c) {
  p = clone(p); const l = bxLists(cmAns(c));
  p.plan.mob = Object.assign({}, l.mob, p.plan.mob); p.plan.wu = Object.assign({}, l.wu, p.plan.wu);
  if (!p.plan.co) p.plan.co = Object.assign(bxMeta(), { deload: 0, prog: 'same' });
  p.keys = [...new Set([...(p.keys || []), ...Object.keys(p.plan.tpls)])].filter((k) => p.plan.tpls[k]); p.habits = p.habits || []; return ccReady(p);
}
/* before it leaves: no empty blocks, no session that isn't used, lists that match */
function bxTidy(p) {
  ccTidy(p); const used = new Set(Object.values(p.plan.map));
  p.keys = p.keys.filter((k) => used.has(k)); Object.keys(p.plan.tpls).forEach((k) => { if (!used.has(k)) delete p.plan.tpls[k]; });
  Object.values(p.plan.tpls).forEach((t) => { t.blocks = t.blocks.filter((b) => b.i.length); t.mob = t.wu = 'p_' + t.k; });
}
function bxNewKey(p) { let n = 1; while (p.plan.tpls['s' + n]) n++; return 's' + n; }

/* ---------- drafts and saved plans ---------- */
const BX_LS = 'iron-coach-draft';
const bxDrafts = () => { try { return JSON.parse(localStorage.getItem(BX_LS) || '{}') || {}; } catch (e) { return {}; } };
function bxPut(all) { try { if (Object.keys(all).length) localStorage.setItem(BX_LS, JSON.stringify(all)); else localStorage.removeItem(BX_LS); } catch (e) { /* the open draft still works */ } }
function bxKeep() { if (!UI.cm || !UI.cm.pkg) return; const all = bxDrafts(); all[UI.cm.cid] = { at: Date.now(), pkg: UI.cm.pkg }; bxPut(all); }
function bxDrop(id) { const all = bxDrafts(); delete all[id]; bxPut(all); if (UI.cm && UI.cm.cid === id) UI.cm = null; }
const bxSaved = () => (Array.isArray(S.coachTpls) ? S.coachTpls : []);
/* opens the builder: an unfinished draft first, then the plan in use, then the four ways to start */
function bxOpen(id, how) {
  const c = cmById(id); if (!c) return;
  const dr = bxDrafts()[id];
  if (!how && dr && dr.pkg && dr.pkg.plan) { UI.cm = { cid: id, pkg: bxOpenPkg(dr.pkg, c) }; cpGo({ v: 'build', id }); return; }
  if ((!how || how === 'last') && c.lastPlan && c.lastPlan.plan) { UI.cm = { cid: id, pkg: bxOpenPkg(c.lastPlan, c) }; cpGo({ v: 'build', id }); return; }
  UI.cm = { cid: id, pkg: null }; cpGo({ v: 'start', id });
}
function bxBegin(how, tid) {
  const st = UI.cm, c = st && cmById(st.cid); if (!c) return;
  if (how === 'blank') st.pkg = bxBlank(c);
  else if (how === 'draft') st.pkg = bxDraft(c);
  else if (how === 'saved') { const x = bxSaved().find((q) => q.id === tid); if (!x) return; const b = bxBlank(c), p = clone(x.pkg); Object.assign(b.plan, { tpls: p.tpls, map: p.map, co: p.co }); b.keys = Object.keys(p.tpls); b.habits = p.habits || []; b.nplan.tips = p.tips || []; b.supps = clone(p.supps); b.recov = clone(p.recov); if ((p.menu || []).length) { b.nplan.menu = p.menu; b.nplan.mode = 'meals'; } st.pkg = ccReady(b); }
  closeSheet(); bxKeep(); cpGo({ v: 'build', id: st.cid });
}

/* =========================== SCREENS =========================== */
const bxT = () => UI.cm.pkg.plan.tpls[cpAt().k];
const bxTitle = (t, sub) => `<h2 class="pagetitle disp" data-raw>${esc(t)}</h2>${sub ? `<p class="muted sub" data-raw>${esc(sub)}</p>` : ''}`;
/* minutes and sets of one session, by the same rules as the Train page */
function bxStats(t) {
  const it = (x) => { const n = bxNums(x); return { ex: x[0], role: x[1], rx: { sets: n.s, reps: E[x[0]].t ? +n.r : String(n.r), rest: n.q == null ? 60 : n.q, t: tpParse(n.t) ? n.t : tempoDef(x[0], x[1]) } }; };
  let secs = 0, sets = 0, ex = 0; t.blocks.forEach((b) => { if (!b.i.length) return; const l = b.i.map(it); secs += blockSecs({ items: l }); ex += l.length; sets += l.reduce((a, x) => a + x.rx.sets, 0); });
  const c = (t.core || []).map(it); if (c.length) { secs += blockSecs({ items: c }); ex += c.length; }
  return { ex, sets, min: Math.round((secs / 60 + (t.cardio && !t.cardio.none ? t.cardio.min || 12 : 0) + 8) / 5) * 5 };
}
/* hard sets per muscle in one week of the plan */
function bxVolume(p) {
  const v = {}; MV_MUSC.forEach((m) => { v[m] = 0; });
  for (let i = 0; i < 7; i++) { const t = p.plan.tpls[p.plan.map[i]]; if (t) t.blocks.forEach((b) => b.i.forEach((x) => { const M = musclesOf(x[0]), n = bxNums(x).s; if (!M) return; M.p.forEach((m) => { if (m in v) v[m] += n; }); M.s.forEach((m) => { if (m in v) v[m] += n / 2; }); })); }
  return v;
}
const BX_MUSC_AR = { chest: 'الصدر', delts: 'الكتفان', reardelts: 'الكتف الخلفي', upperback: 'أعلى الظهر', lats: 'الظهر العريض', triceps: 'الترايسبس', biceps: 'البايسبس', quads: 'الفخذ الأمامي', glutes: 'الألوية', hams: 'العضلة الخلفية', calves: 'السمانة' };
function bxVolumeHTML(p) {
  const v = bxVolume(p), g = bxGoal(), lo = g === 'muscle' ? 10 : g === 'strength' ? 8 : 6, hi = 20, top = 26;
  return MV_MUSC.map((m) => { const n = Math.round(v[m] * 2) / 2, c = n < lo ? 'var(--warn)' : n > hi ? 'var(--upper)' : 'var(--ok)';
    return `<div class="mvrow2" data-raw><span>${esc(LA(MUSC_NAME[m], BX_MUSC_AR[m]))}</span><div class="mvbar"><i class="band" style="inset-inline-start:${lo / top * 100}%;width:${(hi - lo) / top * 100}%"></i><i class="fill" style="width:${Math.min(100, n / top * 100)}%;background:${c}"></i></div><b class="num">${n}</b></div>`; }).join('')
    + `<p class="muted u-fs-12 u-m-8-0-0" data-raw><span class="mvkey"></span> ${LA(`${lo} to ${hi} sets a week`, `من ${lo} إلى ${hi} مجموعة أسبوعيًا`)}</p>`;
}
/* seven equal days; used by the builder, the client page and My coach */
function bxWeek(p, tap) {
  return `<div class="cxweek" data-raw>${BX_DAY.map((d, i) => { const k = p.map[i], t = p.tpls[k], c = t ? KCOLOR(t.k) : k === 'long' ? COLORS.long : '', n = t ? t.n : k === 'long' ? LA('Cardio', 'كارديو') : LA('Rest', 'راحة');
    const inner = `<small>${esc(LA(d[0], d[1]))}</small><i style="--c:${c || 'var(--ln)'}"></i><b>${esc(trText(n))}</b>`;
    return tap ? `<button class="${c ? 'on' : ''}" data-a="bxday" data-v="${i}" aria-label="${esc(LA(DN[i], AR_DAY[i]))}: ${esc(n)}">${inner}</button>` : `<div class="${c ? 'on' : ''}">${inner}</div>`; }).join('')}</div>`;
}
const bxSeg = (list, cur, a) => `<div class="cxseg" role="tablist" data-raw>${list.map(([v, l, n]) => `<button role="tab" aria-selected="${v === cur}" class="${v === cur ? 'on' : ''}" data-a="${a}" data-v="${v}">${esc(l)}${n ? `<em>${n}</em>` : ''}</button>`).join('')}</div>`;
const bxChips = (f, list, cur) => `<div class="obrow" data-raw>${list.map(([v, l]) => `<button class="obopt ${String(v) === String(cur) ? 'on' : ''}" aria-pressed="${String(v) === String(cur)}" data-a="bxset" data-f="${f}" data-v="${v}"><b>${esc(l)}</b></button>`).join('')}</div>`;
const bxStep = (f, label, val, step, unit, ph) => `<div class="bxnum" data-raw><span>${esc(label)}</span><div><button data-a="bxadj" data-f="${f}" data-v="${-step}" aria-label="${esc(label)}: ${esc(LA('less', 'أقل'))}">−</button><label><input inputmode="decimal" autocomplete="off" data-in="bx" data-f="${f}" value="${esc(val == null ? '' : val)}" placeholder="${esc(ph || '–')}" aria-label="${esc(label)}">${unit ? `<em>${esc(unit)}</em>` : ''}</label><button data-a="bxadj" data-f="${f}" data-v="${step}" aria-label="${esc(label)}: ${esc(LA('more', 'أكثر'))}">＋</button></div></div>`;

/* ---------- how to start ---------- */
function bxStartHTML(c) {
  const sv = bxSaved(), last = c.lastPlan && c.lastPlan.plan, ai = aiHidden() ? 0 : aiOn() ? 2 : 1, st = UI.cm || {};
  const o = (a, x, ic, col, t, s, pill) => `<button class="cxstart" style="--c:${col}" data-a="${a}" ${x || ''}><i aria-hidden="true">${ic}</i><b>${esc(t)}${pill || ''}</b><span>${esc(s)}</span></button>`;
  const l = [o('bxbegin', 'data-v="blank"', IC.pen, 'var(--lower)', LA('Start from scratch', 'ابدأ من الصفر'), LA('An empty week you fill in', 'أسبوع فارغ تملؤه أنت')),
    o('bxbegin', 'data-v="draft"', IC.spark, 'var(--upper)', LA('IRON’s draft', 'مسودة IRON'), LA('Built from their answers', 'مبنية من إجاباته'))];
  if (sv.length) l.push(o('bxsaved', '', IC.book, 'var(--mob)', LA('A saved plan', 'خطة محفوظة'), LA(`${sv.length} saved`, `${sv.length} محفوظة`)));
  if (ai) l.push(ai === 2 ? o('cmai', '', IC.bolt, 'var(--long)', LA('Build with AI', 'ابنِ بالذكاء الاصطناعي'), LA('A full draft to edit', 'مسودة كاملة للتعديل')) : o('aisoon', '', IC.bolt, 'var(--long)', LA('Build with AI', 'ابنِ بالذكاء الاصطناعي'), AI_SOON()));
  return bxTitle(LA(`A plan for ${cmName(c)}`, `خطة ${cmName(c)}`))
    + (st.err ? `<div class="note u-c-bad" data-raw>${esc(st.err)}</div>` : '')
    + (last ? `<button class="cxlast" data-a="bxedit" data-v="last" data-raw><span><b>${esc(LA('Edit the plan in use', 'عدّل الخطة المستخدمة'))}</b><small>${esc(cxPlanName(c.lastPlan))}</small></span>${IC.pen}</button>` : '')
    + `<div class="cxstarts" data-raw>${l.join('')}</div>`;
}
const cxPlanName = (p) => (p && p.plan && p.plan.co && p.plan.co.n) || LA('Training plan', 'خطة تدريب');

/* ---------- step 1: training ---------- */
function bxTrainHTML(p) {
  const co = p.plan.co, T0 = p.plan.tpls, day = (k) => BX_DAY.filter((_, i) => p.plan.map[i] === k).map((d) => LA(d[0], d[1])).join(LA(', ', '، '));
  let n = 0, sets = 0, min = 0; for (let i = 0; i < 7; i++) { const t = T0[p.plan.map[i]]; if (t) { const s = bxStats(t); n++; sets += s.sets; min += s.min; } else if (p.plan.map[i] === 'long') min += 45; }
  return `<div class="card"><input type="text" class="bxname" data-in="bx" data-f="co.n" maxlength="40" value="${esc(co.n)}" placeholder="${esc(LA('Plan name', 'اسم الخطة'))}" aria-label="${esc(LA('Plan name', 'اسم الخطة'))}">
    <div class="grid2 u-mt-12">${bxStep('co.weeks', LA('Weeks', 'الأسابيع'), co.weeks, 1)}<div class="bxsel" data-raw><span>${esc(LA('Easy week', 'أسبوع خفيف'))}</span><select data-in="bx" data-f="co.deload" aria-label="${esc(LA('Easy week', 'أسبوع خفيف'))}">${[[0, LA('None', 'بدون')], [4, LA('Every 4th', 'كل 4')], [5, LA('Every 5th', 'كل 5')], [6, LA('Every 6th', 'كل 6')], [8, LA('Every 8th', 'كل 8')]].map(([v, l]) => `<option value="${v}" ${+co.deload === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
    <label class="fl2" data-raw>${esc(LA('Week to week', 'من أسبوع لآخر'))}</label>${bxChips('co.prog', [['same', LA('Same', 'ثابت')], ['reps', LA('+1 rep', '+1 تكرار')], ['sets', LA('More sets', '+ مجموعات')]], co.prog)}
    <div class="u-mt-8">${tgl(esc(LA('Ease off on low recovery', 'خفف عند انخفاض التعافي')), co.auto, 'data-a="bxtog" data-f="co.auto"')}</div></div>
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Week', 'الأسبوع'))}</h4>${bxWeek(p.plan, true)}
    <div class="cxstats" data-raw><div><b class="num">${n}</b><span>${esc(LA('Sessions', 'الجلسات'))}</span></div><div><b class="num">${sets}</b><span>${esc(LA('Sets', 'المجموعات'))}</span></div><div><b class="num">${Math.floor(min / 60)}:${pad(min % 60)}</b><span>${esc(LA('Hours', 'الساعات'))}</span></div></div></div>
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Sessions', 'الجلسات'))}</h4>${p.keys.filter((k) => T0[k]).map((k) => { const t = T0[k], s = bxStats(t), dd = day(k);
    return `<button class="cxrow" style="--c:${KCOLOR(t.k)}" data-a="bxsess" data-v="${k}" data-raw><i aria-hidden="true"></i><span><b>${esc(trText(t.n))}</b><small class="num">${s.ex ? esc(LA(`${s.ex} exercises · ${s.sets} sets · ${s.min} min`, `${s.ex} تمارين · ${s.sets} مجموعة · ${s.min} د`)) : esc(LA('Empty', 'فارغة'))}</small></span><em>${esc(dd || LA('No day', 'بلا يوم'))}</em></button>`; }).join('')}
    <button class="cta ghost" data-a="bxnew">${IC.plus}<span data-raw>${esc(LA('Add a session', 'أضف جلسة'))}</span></button></div>
  ${n ? `<details class="card cxmore" ${UI.cm.vol ? 'open' : ''}><summary data-a="bxvol" data-raw><b class="disp">${esc(LA('Weekly sets per muscle', 'المجموعات الأسبوعية لكل عضلة'))}</b><span class="chev">${CHEV}</span></summary>${bxVolumeHTML(p)}</details>` : ''}`;
}
/* ---------- step 2: food and habits ---------- */
function bxFoodHTML(p) {
  const n = p.nplan, box = (f, l, v, u) => `<div class="bxsel" data-raw><span>${esc(l)}</span><label class="bxunit"><input type="number" inputmode="numeric" data-in="bx" data-f="${f}" value="${v}" aria-label="${esc(l)}"><em>${u}</em></label></div>`;
  const g = LA('g', 'غ'), four = (k, m) => `<div class="grid2">${box(`n.${k}k`, LA('Calories', 'السعرات'), m.kcal, 'kcal')}${box(`n.${k}p`, LA('Protein', 'البروتين'), m.p, g)}${box(`n.${k}c`, LA('Carbs', 'الكربوهيدرات'), m.c, g)}${box(`n.${k}f`, LA('Fat', 'الدهون'), m.f, g)}</div>`;
  return `${bxChips('n.mode', [['targets', LA('Targets', 'أهداف')], ['meals', LA('Meal plan', 'خطة وجبات')], ['habits', LA('Habits only', 'عادات فقط')]], n.mode)}
  ${n.mode === 'habits' ? '' : `<div class="card u-mt-12"><h4 class="disp" data-raw>${esc(LA('Training days', 'أيام التمرين'))}</h4>${four('t', n.train)}</div>
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Rest days', 'أيام الراحة'))}</h4>${four('r', n.rest)}</div>`}
  ${n.mode === 'meals' ? ccMenuHTML(p) : ''}
  <div class="card ${n.mode === 'habits' ? 'u-mt-12' : ''}"><h4 class="disp" data-raw>${esc(LA('Eating tips', 'نصائح الأكل'))}</h4><textarea data-in="bx" data-f="n.tips" rows="3" placeholder="${esc(LA('One tip per line', 'نصيحة في كل سطر'))}" aria-label="${esc(LA('Eating tips', 'نصائح الأكل'))}">${esc((n.tips || []).join('\n'))}</textarea></div>
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Habits', 'العادات'))}</h4>${(p.habits || []).map((h, i) => `<div class="cxline" data-raw><span>${esc((h.e || '✅') + ' ' + h.n)}</span><button class="mini" data-a="bxhabdel" data-v="${i}" aria-label="${esc(LA('Remove', 'احذف'))}">✕</button></div>`).join('')}
    <div class="cxadd"><input type="text" id="bxhab" maxlength="40" placeholder="${esc(LA('Walk after dinner', 'المشي بعد العشاء'))}" aria-label="${esc(LA('New habit', 'عادة جديدة'))}"><button class="mini" data-a="bxhabadd" aria-label="${esc(LA('Add habit', 'أضف عادة'))}">${IC.plus}</button></div></div>`;
}
/* ---------- the last step: check and send ---------- */
function bxIssues(p, c) {
  const a = cmAns(c), out = [], inj = new Set(a.inj || []), T0 = p.plan.tpls, used = Object.values(p.plan.map).filter((k) => T0[k]);
  if (!used.length) out.push([1, LA('No session is on a day yet', 'لا توجد جلسة على أي يوم بعد')]);
  [...new Set(used)].forEach((k) => { if (!T0[k].blocks.some((b) => b.i.length)) out.push([1, LA(`${T0[k].n} has no exercises`, `لا تمارين في ${T0[k].n}`)]); });
  const hit = [...new Set(used)].flatMap((k) => T0[k].blocks.flatMap((b) => b.i)).filter((x) => injHit(x[0], inj)); if (hit.length) out.push([0, LA(`${hit.length} exercises load an injury`, `${hit.length} تمارين تحمّل إصابة`)]);
  if ((a.health || []).length && !a.cleared) out.push([0, LA('Health check not cleared by a doctor', 'الفحص الصحي لم يسمح به طبيب')]);
  return out.concat(ccIssues(p, c)).sort((x, y) => y[0] - x[0]);
}
function bxSendHTML(p, c) {
  const is = bxIssues(p, c), stop = is.some((x) => x[0]), used = new Set(Object.values(p.plan.map).filter((k) => p.plan.tpls[k]));
  return `<div class="card"><h4 class="disp" data-raw>${esc(cxPlanName(p))}</h4>${bxWeek(p.plan)}<div class="cxstats" data-raw><div><b class="num">${p.plan.co.weeks}</b><span>${esc(LA('Weeks', 'الأسابيع'))}</span></div><div><b class="num">${used.size}</b><span>${esc(LA('Sessions', 'الجلسات'))}</span></div><div><b class="num">${p.nplan.mode === 'habits' ? '–' : p.nplan.train.p + ' ' + LA('g', 'غ')}</b><span>${esc(LA('Protein', 'البروتين'))}</span></div></div>${ccSendStats(p)}</div>
  ${is.length ? `<div class="card">${is.map((x) => `<div class="cxissue ${x[0] ? 'stop' : ''}" data-raw>${IC.alert}<span>${esc(x[1])}</span></div>`).join('')}</div>` : ''}
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Note', 'ملاحظة'))}</h4><textarea data-in="bx" data-f="note" rows="3" maxlength="600" placeholder="${esc(LA(`A word for ${cmName(c)}`, `كلمة إلى ${cmName(c)}`))}" aria-label="${esc(LA('Note to your client', 'ملاحظة لعميلك'))}">${esc(p.note || '')}</textarea></div>
  <div class="card settog">${tgl(esc(LA('Save it for other clients', 'احفظها لعملاء آخرين')), UI.cm.save, 'data-a="bxtog" data-f="save"')}</div>
  <button class="cta u-c-ok" data-a="bxsend" ${stop ? 'disabled' : ''}><span data-raw>${esc(LA(`Send to ${cmName(c)}`, `أرسل إلى ${cmName(c)}`))}</span></button>`;
}
function bxBuildHTML(c) {
  const p = UI.cm.pkg, s = cpAt().step || 'train', steps = [['train', LA('Training', 'التمرين')], ['food', LA('Food', 'الأكل')], ['supps', LA('Supps', 'مكمّلات')], ['recov', LA('Recovery', 'تعافٍ')], ['send', LA('Send', 'أرسل')]], nx = { train: 'food', food: 'supps', supps: 'recov', recov: 'send' }[s];
  return bxTitle(LA(`${cmName(c)}’s plan`, `خطة ${cmName(c)}`)) + bxSeg(steps, s, 'bxstep').replace('cxseg', 'cxseg five')
    + (s === 'train' ? bxTrainHTML(p) : s === 'food' ? bxFoodHTML(p) : s === 'supps' ? ccSuppsHTML(p, c) : s === 'recov' ? ccRecHTML(p) : bxSendHTML(p, c))
    + (nx ? `<button class="cta" data-a="bxstep" data-v="${nx}"><span data-raw>${esc(LA('Next', 'التالي'))}</span></button>` : '')
    + `<button class="cta ghost" data-a="bxover"><span data-raw>${esc(LA('Start over', 'ابدأ من جديد'))}</span></button>`;
}

/* ---------- one session ---------- */
const bxFlat = (t) => t.blocks.flatMap((b, bi) => b.i.map((x, ii) => ({ x, bi, ii, n: b.i.length })));
function bxExHTML(t, x, part, bi, ii, lab, last) {
  const id = part + '|' + bi + '|' + ii, open = UI.cm.open === id, n = bxNums(x), e = E[x[0]], a = cmAns(cmById(UI.cm.cid)), inj = libHit(x[0], new Set(a.inj || [])), load = !e.bw && !e.t;
  const sum = [`${n.s} × ${n.r}${e.t ? ' ' + LA('s', 'ث') : ''}`, n.i != null && part === 's' ? `RIR ${n.i}` : '', n.q != null ? `${n.q} ${LA('s', 'ث')}` : '', n.t, n.w ? `${toDisp(n.w)} ${unitW()}` : n.pc ? `${n.pc}%` : ''].filter(Boolean).map((q) => `<bdi>${esc(q)}</bdi>`).join(' · ');
  const b = (act, l, x2, dis) => `<button class="mini" data-a="${act}" data-k="${id}" ${x2 || ''} ${dis ? 'disabled' : ''}>${l}</button>`;
  return `<article class="bxex ${open ? 'open' : ''}"><button class="bxexh" data-a="bxopen" data-k="${id}" aria-expanded="${open}"><span class="lab">${lab}</span><span class="bxtx"><b>${esc(e.n)}</b><small class="num" data-raw>${n.auto ? `<i class="cxpill">${esc(LA('Auto', 'تلقائي'))}</i> ` : ''}${sum}${n.v ? ' ' + IC.cam : ''}</small>${n.n ? `<small class="bxn" data-raw>${esc(n.n)}</small>` : ''}${inj ? `<small class="bxwarn" data-raw>${esc(LA(`Loads the ${INJ_SHORT[inj]}`, `يحمّل ${INJ_SHORT_AR[inj]}`))}</small>` : ''}</span><span class="chev">${CHEV}</span></button>
  ${open ? `<div class="bxexb"><div class="grid2">${bxStep('p.s', LA('Sets', 'المجموعات'), n.s, 1)}${bxStep('p.r', e.t ? LA('Seconds', 'الثواني') : LA('Reps', 'التكرارات'), n.r, e.t ? 5 : 1)}
    ${part === 's' ? bxStep('p.i', LA('Reps in reserve', 'تكرارات الاحتياط'), n.i, 1) : ''}${bxStep('p.q', LA('Rest, seconds', 'الراحة، ثوانٍ'), n.q, 15)}
    ${load ? bxStep('p.w', LA('Weight', 'الوزن') + ' ' + (UI.cm.pc || n.pc ? '%' : unitW()), UI.cm.pc || n.pc ? n.pc : n.w ? toDisp(n.w) : null, 2.5) : ''}</div>
    ${load ? `<div class="cxswitch" data-raw>${[['', LA('Weight in ', 'الوزن بـ ') + unitW()], ['1', LA('% of best lift', '% من أفضل رفعة')]].map(([v, l]) => `<button class="${!!v === !!(UI.cm.pc || n.pc) ? 'on' : ''}" data-a="bxpc" data-v="${v}">${esc(l)}</button>`).join('')}</div>` : ''}
    ${bxTempoRow(x)}
    <input type="text" class="u-mt-12" data-in="bx" data-f="p.n" maxlength="240" value="${esc(n.n || '')}" placeholder="${esc(LA('Coaching note', 'ملاحظة تدريبية'))}" aria-label="${esc(LA('Coaching note', 'ملاحظة تدريبية'))}">
    ${bxVidOn() || n.v ? tgl(esc(LA('Ask for a video', 'اطلب فيديو')), n.v, 'data-a="bxtog" data-f="p.v"') : ''}
    <div class="tools even">${b('bxmove', '↑', `data-v="-1" aria-label="${esc(LA('Move up', 'لأعلى'))}"`, part === 's' ? !bi && !ii : !ii)}${b('bxmove', '↓', `data-v="1" aria-label="${esc(LA('Move down', 'لأسفل'))}"`, last)}${part === 's' ? b('bxlink', esc(ii ? LA('Split', 'افصل') : LA('Superset', 'مزدوجة')), '', !ii && last) : ''}${b('bxpick', esc(LA('Replace', 'استبدل')), `data-v="rep" data-p="${part}"`)}${b('bxdel', '✕', `aria-label="${esc(LA('Remove', 'احذف'))}"`)}</div></div>` : ''}</article>`;
}
/* asking makes sense only where this client can send one */
const bxVidOn = () => cvOn(cmById(UI.cm.cid));
const bxMoves = (t) => [...bxFlat(t).map((o) => o.x), ...(t.core || [])], bxVidAll = (t) => bxMoves(t).every((x) => bxNums(x).v);
function bxSessHTML() {
  const p = UI.cm.pkg, k = cpAt().k, t = p.plan.tpls[k]; if (!t) return '';
  const fl = bxFlat(t), st = bxStats(t), cd = t.cardio || {}, core = t.core || [], mode = cd.none ? 'none' : cd.z === 'int' ? 'int' : 'z2', nm = String(cd.m || '').replace(/^Intervals: /, ''), known = BX_CARDIO.find((x) => x[0].toLowerCase() === nm.toLowerCase());
  return `${bxTitle(t.n || LA('Session', 'جلسة'), st.ex ? LA(`${st.ex} exercises · ${st.sets} sets · about ${st.min} min`, `${st.ex} تمارين · ${st.sets} مجموعة · نحو ${st.min} د`) : '')}
  <div class="card"><div class="bxtwo"><div class="bxsel" data-raw><span>${esc(LA('Name', 'الاسم'))}</span><input type="text" data-in="bx" data-f="t.n" maxlength="40" value="${esc(t.n)}" aria-label="${esc(LA('Session name', 'اسم الجلسة'))}"></div><div class="bxsel" data-raw><span>${esc(LA('Focus', 'التركيز'))}</span><input type="text" data-in="bx" data-f="t.f" maxlength="80" value="${esc(t.f)}" placeholder="${esc(LA('Chest and back', 'الصدر والظهر'))}" aria-label="${esc(LA('Focus', 'التركيز'))}"></div></div>
    <div class="u-mt-12">${bxChips('t.k', BX_KINDS.map((x) => [x[0], LA(x[1], x[2])]), t.k)}</div></div>
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Exercises', 'التمارين'))}</h4>${t.blocks.map((b, bi) => { const L0 = String.fromCharCode(65 + bi); return b.i.length ? `<div class="${b.i.length > 1 ? 'bxss' : ''}" style="--c:${KCOLOR(t.k)}">${b.i.map((x, ii) => bxExHTML(t, x, 's', bi, ii, L0 + (b.i.length > 1 ? ii + 1 : ''), bi === t.blocks.length - 1 && ii === b.i.length - 1)).join('')}</div>` : ''; }).join('')}
    <button class="cta ${fl.length ? 'ghost' : ''}" data-a="bxpick" data-v="add" data-p="s">${IC.plus}<span data-raw>${esc(LA('Add exercises', 'أضف تمارين'))}</span></button>${fl.length > 1 && bxVidOn() ? tgl(esc(LA('Ask for a video of every move', 'اطلب فيديو لكل حركة')), bxVidAll(t), 'data-a="bxvall"') : ''}</div>
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Core', 'الجذع'))}</h4>${core.map((x, i) => bxExHTML(t, x, 'c', 0, i, String(i + 1), i === core.length - 1)).join('')}
    ${core.length < 4 ? `<button class="cta ghost" data-a="bxpick" data-v="add" data-p="c">${IC.plus}<span data-raw>${esc(LA('Add core', 'أضف تمارين الجذع'))}</span></button>` : ''}</div>
  <div class="card"><h4 class="disp" data-raw>${esc(LA('Cardio', 'الكارديو'))}</h4>${bxChips('c.z', [['none', LA('None', 'بدون')], ['z2', LA('Easy', 'سهل')], ['int', LA('Intervals', 'فترات')]], mode)}
    ${mode === 'none' ? '' : `<div class="grid2 u-mt-12"><div class="bxsel" data-raw><span>${esc(LA('Type', 'النوع'))}</span><select data-in="bx" data-f="c.m" aria-label="${esc(LA('Type', 'النوع'))}">${known ? '' : `<option value="${esc(nm)}" selected>${esc(nm || LA('Any', 'أي نوع'))}</option>`}${BX_CARDIO.map((x) => `<option value="${esc(x[0])}" ${known === x ? 'selected' : ''}>${esc(LA(x[0], x[1]))}</option>`).join('')}</select></div>${bxStep('c.min', LA('Minutes', 'الدقائق'), cd.min || '', 5, '', LA('Auto', 'تلقائي'))}</div>`}</div>
  <div class="btnrow even"><button class="cta ghost" data-a="bxcopy"><span data-raw>${esc(LA('Duplicate', 'كرّر'))}</span></button><button class="cta ghost u-tc-bad" data-a="bxsdel"><span data-raw>${esc(LA('Delete', 'احذف'))}</span></button></div>
  <button class="cta" data-a="cpback"><span data-raw>${esc(LA('Done', 'تم'))}</span></button>`;
}

/* ---------- picking exercises: several at once ---------- */
/* does this move suit the client's equipment and injuries: 0 yes, otherwise why not */
function bxNo(id) { const a = cmAns(cmById(UI.cm.cid)); return (eqList(a.equip).includes(libEq(id)) ? 0 : 2) + (libHit(id, new Set(a.inj || [])) ? 1 : 0); }
function bxPickRows() {
  const q = UI.bxp, a = cmAns(cmById(UI.cm.cid)), inj = new Set(a.inj || []), pat = q.rep ? libPat(q.rep) : '', lim = q.lim || LIB_PAGE, no = {};
  const all = libFind(q.q, q.part === 'c' ? 'core' : q.g, q.eq, { ok: (id) => id !== q.rep, first: (id) => (pat && libPat(id) === pat ? 4 : 0) - (id in no ? no[id] : (no[id] = bxNo(id))) });
  const l = q.fit ? all.filter((id) => !no[id]) : all, hid = all.length - l.length;
  return `<div class="bxcount" data-raw><span class="num">${esc(LA(`${libN(l.length)} ${l.length === 1 ? 'exercise' : 'exercises'}`, `${libN(l.length)} تمرينًا`))}</span>${hid ? `<button data-a="bxfit">${esc(LA(`Show ${libN(hid)} that don’t fit`, `أظهر ${libN(hid)} لا تناسبه`))}</button>` : ''}</div>`
    + l.slice(0, lim).map((id) => { const on = q.got.includes(id), j = libHit(id, inj); return `<button class="bxp ${on ? 'on' : ''}" data-a="bxadd" data-v="${id}" aria-pressed="${on}"><span><b>${esc(E[id].n)}</b><small data-raw>${esc([libKitL(id), libMusL(id)].filter(Boolean).join(' · '))}${no[id] > 1 ? ' · ' + esc(LA('not in their kit', 'ليس ضمن معداته')) : ''}${j ? ' · ' + esc(LA(`loads the ${INJ_SHORT[j]}`, `يحمّل ${INJ_SHORT_AR[j]}`)) : ''}</small></span><i aria-hidden="true">${on ? IC.check : IC.plus}</i></button>`; }).join('')
    + libMore(l.length, lim, 'bxmore') + (l.length || hid ? '' : `<p class="muted u-fs-14" data-raw>${esc(LA('Nothing matches', 'لا نتائج'))}</p>`);
}
function bxPickSheet() {
  const q = UI.bxp;
  openSheet(`<h4 class="disp" data-raw>${esc(q.rep ? LA('Replace with', 'استبدل بـ') : q.part === 'c' ? LA('Add core', 'أضف تمارين الجذع') : LA('Add exercises', 'أضف تمارين'))}</h4>
  <input type="search" data-in="bxq" value="${esc(q.q)}" placeholder="${esc(LA(`Search ${libN(EXDB_COUNT)} exercises`, `ابحث في ${libN(EXDB_COUNT)} تمرينًا`))}" autocomplete="off" aria-label="${esc(LA('Search', 'بحث'))}">
  ${q.part === 'c' ? libBar(LIB_EQG, q.eq, 'bxpe', 'kit') : libFilters(q.g, q.eq, 'bxpg', 'bxpe')}
  ${tgl(esc(LA('Fits their equipment and injuries', 'يناسب معداته وإصاباته')), q.fit, 'data-a="bxfit"')}
  <div id="bxlist">${bxPickRows()}</div>
  ${q.rep ? '' : `<button class="cta bxok" data-a="bxok"><span data-raw>${esc(bxOkText())}</span></button>`}`);
}
const bxOkText = () => (UI.bxp.got.length ? LA(`Add ${UI.bxp.got.length}`, `أضف ${UI.bxp.got.length}`) : LA('Done', 'تم'));
function bxRole(id, t, part) { return part === 'c' ? (E[id].t ? 'coreT' : 'coreR') : roleFor(id, t); }

/* =========================== CHANGES =========================== */
function bxDone() { bxKeep(); const y = window.scrollY; rerender(); window.scrollTo(0, y); }
/* the exercise that is open, and its own numbers (made from what it shows the first time one is changed) */
function bxCur() { const st = UI.cm, t = bxT(); if (!st.open || !t) return null; const [part, bi, ii] = st.open.split('|'); return part === 'c' ? { part, l: t.core, i: +ii, t } : t.blocks[+bi] ? { part, l: t.blocks[+bi].i, i: +ii, bi: +bi, t } : null; }
function bxOwn(x) { if (!x[3]) { const n = bxNums(x); delete n.auto; if (/^core/.test(x[1])) delete n.i; x[2] = 0; x[3] = n; } return x[3]; }
function bxWrite(f, v, live) {
  const st = UI.cm, p = st.pkg, [a, b] = f.split('.'), t = bxT(), num = (lo, hi, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  if (ccWrite(f, v)) { bxKeep(); return; }
  if (f === 'note') p.note = String(v).slice(0, 600); else if (f === 'save') st.save = v;
  else if (a === 'co') p.plan.co[b] = b === 'n' ? String(v).slice(0, 40) : b === 'weeks' ? Math.round(num(1, 52, 8)) : b === 'deload' ? +v : v;
  else if (a === 'n') { const n = p.nplan; if (b === 'mode') n.mode = v; else if (b === 'tips') n.tips = String(v).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6).map((x) => x.slice(0, 200)); else { const m = b[0] === 't' ? 'train' : 'rest'; const o = n[m]; if (b[1] === 'c' || b[1] === 'f') { const c = Math.round(num(0, 900, 0)), q = Math.round(num(0, 300, 0)); Object.assign(o, b[1] === 'c' ? { c } : { f: Math.max(20, q) }); o.kcal = Math.max(1000, Math.min(6000, o.p * 4 + o.c * 4 + o.f * 9)); } else n[m] = cmMac(b[1] === 'k' ? v : o.kcal, b[1] === 'p' ? v : o.p); } }
  else if (a === 't') { if (b === 'k') { t.k = v; t.mob = t.wu = 'p_' + v; } else t[b] = String(v).slice(0, b === 'n' ? 40 : 80); }
  else if (a === 'c') { const c = t.cardio = t.cardio || {}, base = String(c.m || '').replace(/^Intervals: /, '') || BX_CARDIO[0][0], fix = (m) => m.charAt(0).toUpperCase() + m.slice(1);
    if (b === 'z') { if (v === 'none') { c.none = 1; } else { delete c.none; c.z = v; if (!c.min) c.min = v === 'int' ? 16 : 20; c.m = v === 'int' ? 'Intervals: ' + base.toLowerCase() : fix(base); } } else if (b === 'm') c.m = c.z === 'int' ? 'Intervals: ' + String(v).toLowerCase() : v; else c.min = Math.round(num(5, 180, 20)); }
  else if (a === 'p') { const q = bxCur(); if (!q || !q.l[q.i]) return; const x = q.l[q.i], n = bxOwn(x), set = (k, w) => { if (w == null || w === '') delete n[k]; else n[k] = w; };
    if (b === 'r') n.r = E[x[0]].t ? Math.round(num(5, 900, 30)) : String(v).trim().slice(0, 7);
    else if (b === 'w') { if (st.pc || n.pc) { set('pc', v === '' ? null : Math.round(num(20, 110, 70))); delete n.w; } else { set('w', v === '' || !(num(0, 1200, 0) > 0) ? null : +fromDisp(num(0, 1200, 0))); delete n.pc; } }
    else if (b === 's') n.s = Math.round(num(1, 10, 3)); else if (b === 'i') set('i', v === '' ? null : Math.round(num(0, 6, 2))); else if (b === 'q') set('q', v === '' ? null : Math.round(num(0, 600, 60)));
    else if (b === 'v') set('v', v ? 1 : null); else set(b, String(v).slice(0, b === 'n' ? 240 : 9));
    if (!live) { const c = cmNums(n, x[0]); if (c) x[3] = c; } }
  bxKeep();
}
function bxRead(f) { const y = ccRead(f); if (y !== undefined) return y; const p = UI.cm.pkg, [a, b] = f.split('.'), q = a === 'p' && bxCur(); if (f === 'save') return UI.cm.save; if (a === 'co') return p.plan.co[b]; if (a === 'c') return (bxT().cardio || {}).min || 0; if (!q) return null; const n = bxNums(q.l[q.i]); return b === 'w' ? (UI.cm.pc || n.pc ? n.pc : n.w ? toDisp(n.w) : null) : n[b]; }
function bxMoveEx(dir) {
  const q = bxCur(); if (!q) return; const x = q.l[q.i];
  if (q.part === 'c') { const j = q.i + dir; if (j < 0 || j >= q.l.length) return; q.l.splice(q.i, 1); q.l.splice(j, 0, x); UI.cm.open = 'c|0|' + j; return; }
  const B = q.t.blocks, j = q.i + dir; if (j >= 0 && j < q.l.length) { q.l.splice(q.i, 1); q.l.splice(j, 0, x); UI.cm.open = `s|${q.bi}|${j}`; return; }
  const to = q.bi + dir; if (to < 0 || to >= B.length) return; const m = B[q.bi]; B[q.bi] = B[to]; B[to] = m; UI.cm.open = `s|${to}|${q.i}`; // a whole block moves past the next one
}
function bxAddSession(p, src) {
  const k = bxNewKey(p), n = p.keys.length; p.plan.tpls[k] = src ? Object.assign(clone(src), { n: (src.n + ' ' + LA('(copy)', '(نسخة)')).slice(0, 40) }) : { n: LA('Session ', 'جلسة ') + String.fromCharCode(65 + n % 26), f: '', k: 'full', mob: 'p_full', wu: 'p_full', blocks: [], core: [], cardio: { m: BX_CARDIO[0][0], z: 'z2', min: 15 } };
  p.keys.push(k); return k;
}
function bxDaySheet(i) {
  const p = UI.cm.pkg, cur = p.plan.map[i], row = (v, l, c, s) => `<button class="cxrow ${cur === v ? 'on' : ''}" style="--c:${c}" data-a="bxput" data-k="${i}" data-v="${v}" data-raw><i aria-hidden="true"></i><span><b>${esc(l)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span><em>${cur === v ? IC.check : ''}</em></button>`;
  openSheet(`<h4 class="disp" data-raw>${esc(LA(DN[i], AR_DAY[i]))}</h4>${p.keys.filter((k) => p.plan.tpls[k]).map((k) => row(k, trText(p.plan.tpls[k].n), KCOLOR(p.plan.tpls[k].k), trText(p.plan.tpls[k].f))).join('')}${row('rest', LA('Rest', 'راحة'), 'var(--rest)')}${row('long', LA('Long cardio', 'كارديو طويل'), COLORS.long)}
  <button class="cta" data-a="bxput" data-k="${i}" data-v="+">${IC.plus}<span data-raw>${esc(LA('New session', 'جلسة جديدة'))}</span></button>`);
}
function bxSaveTpl(p) { const t = { id: 't' + Date.now(), at: Date.now(), n: cxPlanName(p), pkg: clone({ tpls: p.plan.tpls, map: p.plan.map, co: p.plan.co, habits: p.habits || [], tips: (p.nplan && p.nplan.tips) || [], menu: p.nplan && p.nplan.mode === 'meals' ? p.nplan.menu : [], supps: p.supps || [], recov: p.recov || [] }) }; S.coachTpls = [t, ...bxSaved().filter((x) => x.n !== t.n)].slice(0, 20); }
function bxSavedSheet() {
  openSheet(`<h4 class="disp" data-raw>${esc(LA('Saved plans', 'الخطط المحفوظة'))}</h4>${bxSaved().map((x) => `<div class="cxline" data-raw><button class="cxrow" style="--c:var(--mob)" data-a="bxbegin" data-v="saved" data-k="${x.id}" ${UI.cm ? '' : 'disabled'}><i aria-hidden="true"></i><span><b>${esc(x.n)}</b><small class="num">${esc(LA(`${x.pkg.co.weeks} weeks · ${Object.keys(x.pkg.tpls).length} sessions`, `${x.pkg.co.weeks} أسابيع · ${Object.keys(x.pkg.tpls).length} جلسات`))}</small></span></button><button class="mini" data-a="bxtdel" data-v="${x.id}" aria-label="${esc(LA('Delete', 'احذف'))}">✕</button></div>`).join('')}
  <button class="cta ghost" data-a="close" data-raw>${esc(LA('Close', 'إغلاق'))}</button>`);
}
/* what a person gets: the week, then every session with its exercises and numbers */
function cxPlanPreview(pkg) {
  const P = pkg && pkg.plan; if (!P || !P.tpls) return ''; const ks = Object.keys(P.tpls).filter((k) => Object.values(P.map || {}).includes(k)), ok = (x) => Array.isArray(x) && E[x[0]];
  const line = (x) => { const n = cmNums(x[3], x[0]); return `<li><span>${esc(trText(E[x[0]].n))}</span><b class="num">${n ? `${n.s} × ${n.r}${E[x[0]].t ? ' ' + LA('s', 'ث') : ''}` : ''}</b></li>`; };
  return `${bxWeek({ tpls: P.tpls, map: P.map || {} })}${ks.map((k) => { const t = P.tpls[k] || {}; return `<details class="cxsess" style="--c:${KCOLOR(t.k)}" data-raw><summary><i aria-hidden="true"></i><span><b>${esc(trText(String(t.n || k)))}</b><small>${esc(trText(String(t.f || '')))}</small></span><span class="chev">${CHEV}</span></summary><ul>${(t.blocks || []).flatMap((b) => ((b && b.i) || []).filter(ok)).concat((t.core || []).filter(ok)).map(line).join('')}</ul></details>`; }).join('')}
  ${pkg.nplan && pkg.nplan.train && pkg.nplan.mode !== 'habits' ? `<div class="cxstats" data-raw><div><b class="num">${Math.round(pkg.nplan.train.kcal)}</b><span>${esc(LA('kcal, training', 'سعرة، تمرين'))}</span></div><div><b class="num">${Math.round(pkg.nplan.rest.kcal)}</b><span>${esc(LA('kcal, rest', 'سعرة، راحة'))}</span></div><div><b class="num">${Math.round(pkg.nplan.train.p)} ${LA('g', 'غ')}</b><span>${esc(LA('Protein', 'البروتين'))}</span></div></div>` : ''}
  ${(pkg.habits || []).length ? `<p class="u-fs-14 u-m-8-0-0" data-raw>${pkg.habits.map((h) => esc((h.e || '') + ' ' + (h.n || ''))).join(' · ')}</p>` : ''}`;
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v, k = el.dataset.k, f = el.dataset.f; if (!/^bx/.test(a)) return;
  if (a === 'bxopenb') { bxOpen(v); return; } if (a === 'bxnewplan') { bxDrop(v); bxOpen(v, 'new'); return; } if (a === 'bxtpls') { UI.cm = null; bxSavedSheet(); return; }
  if (a === 'bxtdel') { S.coachTpls = bxSaved().filter((x) => x.id !== v); save(); if (bxSaved().length) bxSavedSheet(); else closeSheet(); cpDraw(); return; }
  const st = UI.cm; if (!st) return;
  if (a === 'bxbegin') { bxBegin(v, k); return; } if (a === 'bxedit') { bxOpen(st.cid, 'last'); return; } if (a === 'bxsaved') { bxSavedSheet(); return; }
  const p = st.pkg; if (!p) return;
  if (a === 'bxstep') st.open = null;
  if (a === 'bxstep') cpGo({ v: 'build', id: st.cid, step: v }, 1);
  else if (a === 'bxover') { if (!confirm(LA('Start this plan again? What you changed here is lost.', 'البدء من جديد؟ ستفقد ما غيّرته هنا.'))) return; const id = st.cid; bxDrop(id); bxOpen(id, 'new'); }
  else if (a === 'bxset') { bxWrite(f, v); bxDone(); }
  else if (a === 'bxvall') { const t = bxT(), on = bxVidAll(t); bxMoves(t).forEach((x) => { const n = bxOwn(x); if (on) delete n.v; else n.v = 1; const c = cmNums(n, x[0]); if (c) x[3] = c; }); bxKeep(); bxDone(); }
  else if (a === 'bxtog') { bxWrite(f, bxRead(f) ? 0 : 1); bxDone(); }
  else if (a === 'bxadj') { const c = bxRead(f), d = +v; let n;
    if (f === 'p.r' && !/^\d+$/.test(String(c))) { const [lo, hi] = rangeOf(String(c)); n = lo + d < 1 ? c : `${lo + d}-${hi + d}`; } else if (f === 'p.w' && (c == null || c === '')) n = st.pc ? 70 : d > 0 ? 20 : ''; else n = Math.max(0, Math.round(((+c || 0) + d) * 100) / 100);
    if (f === 'p.w' && !(+n > 0)) n = ''; bxWrite(f, n); bxDone(); }
  else if (a === 'bxpc') { const q = bxCur(); if (q) { const n = bxOwn(q.l[q.i]); delete n.w; delete n.pc; if (v) n.pc = 70; } st.pc = v ? 1 : 0; bxDone(); }
  else if (a === 'bxvol') { ev.preventDefault(); st.vol = !st.vol; bxDone(); }
  else if (a === 'bxday') bxDaySheet(+v);
  else if (a === 'bxput') { if (v === '+') { const key = bxAddSession(p); p.plan.map[+k] = key; closeSheet(); bxKeep(); st.open = null; cpGo({ v: 'sess', id: st.cid, k: key }); } else { p.plan.map[+k] = v; closeSheet(); bxDone(); } }
  else if (a === 'bxnew') { const key = bxAddSession(p), free = [0, 1, 2, 3, 4, 5, 6].find((i) => p.plan.map[i] === 'rest' && !p.plan.tpls[p.plan.map[(i + 6) % 7]]); if (free != null) p.plan.map[free] = key; bxKeep(); st.open = null; cpGo({ v: 'sess', id: st.cid, k: key }); }
  else if (a === 'bxsess') { st.open = null; cpGo({ v: 'sess', id: st.cid, k: v }); }
  else if (a === 'bxcopy') { const key = bxAddSession(p, bxT()); bxKeep(); st.open = null; cpSwap({ v: 'sess', id: st.cid, k: key }); toast(LA('Copied. Pick its day under Week', 'نُسخت. اختر يومها من الأسبوع')); }
  else if (a === 'bxsdel') { if (!confirm(LA('Delete this session?', 'حذف هذه الجلسة؟'))) return; const key = cpAt().k; delete p.plan.tpls[key]; p.keys = p.keys.filter((x) => x !== key); for (let i = 0; i < 7; i++) if (p.plan.map[i] === key) p.plan.map[i] = 'rest'; bxKeep(); cpBack(); }
  else if (a === 'bxopen') { st.open = st.open === k ? null : k; st.pc = 0; st.opt = 0; bxDone(); }
  else if (a === 'bxmove') { st.open = k; bxMoveEx(+v); bxDone(); }
  else if (a === 'bxdel') { st.open = k; const q = bxCur(); if (!q) return; q.l.splice(q.i, 1); if (q.part === 's' && !q.l.length) q.t.blocks.splice(q.bi, 1); st.open = null; bxDone(); }
  else if (a === 'bxlink') { st.open = k; const q = bxCur(); if (!q) return; const B = q.t.blocks;
    if (q.i) { const rest = q.l.splice(q.i); B.splice(q.bi + 1, 0, { i: rest }); st.open = `s|${q.bi + 1}|0`; } else { const n = B[q.bi + 1]; if (!n) return; if (q.l.length + n.i.length > 3) { toast(LA('A superset holds up to 3 exercises', 'المجموعة المزدوجة حتى 3 تمارين')); return; } q.l.push(...n.i); B.splice(q.bi + 1, 1); }
    bxDone(); }
  else if (a === 'bxpick') { if (k) st.open = k; const q = v === 'rep' ? bxCur() : null; UI.bxp = { part: el.dataset.p || 's', rep: q ? q.l[q.i][0] : '', g: 'all', eq: '', q: '', fit: 1, got: [] }; bxPickSheet(); }
  else if (a === 'bxpg' || a === 'bxpe') { UI.bxp[a === 'bxpg' ? 'g' : 'eq'] = v; UI.bxp.lim = 0; libKeep(bxPickSheet); }
  else if (a === 'bxmore') { UI.bxp.lim = (UI.bxp.lim || LIB_PAGE) + LIB_PAGE; document.getElementById('bxlist').innerHTML = bxPickRows(); }
  else if (a === 'bxfit') { UI.bxp.fit = UI.bxp.fit ? 0 : 1; UI.bxp.lim = 0; libKeep(bxPickSheet); }
  else if (a === 'bxadd') { const q = UI.bxp, t = bxT();
    if (q.rep) { const c = bxCur(), x = c && c.l[c.i]; if (!x) return; const own = x[3]; if (own && !!E[v].t !== !!E[x[0]].t) x[3] = bxDef(v, x[1]); if (own && (E[v].bw || E[v].t)) { delete x[3].w; delete x[3].pc; } x[0] = v; if (q.part === 'c') x[1] = bxRole(v, t, 'c'); closeSheet(); bxDone(); return; }
    q.got = q.got.includes(v) ? q.got.filter((x) => x !== v) : [...q.got, v]; el.classList.toggle('on', q.got.includes(v)); el.setAttribute('aria-pressed', q.got.includes(v)); el.querySelector('i').innerHTML = q.got.includes(v) ? IC.check : IC.plus; document.querySelector('.bxok span').textContent = bxOkText(); }
  else if (a === 'bxok') { const q = UI.bxp, t = bxT(), free = q.part === 'c' ? 4 - (t.core || []).length : 12 - t.blocks.length; if (q.got.length > free) toast(q.part === 'c' ? LA('Core holds up to 4 exercises', 'الجذع حتى 4 تمارين') : LA('A session holds up to 12 exercises', 'الجلسة حتى 12 تمرينًا')); q.got.forEach((id) => { const r = bxRole(id, t, q.part), x = [id, r, 0, bxDef(id, r)]; if (q.part === 'c') { t.core = (t.core || []).concat([x]).slice(0, 4); } else if (t.blocks.length < 12) t.blocks.push({ i: [x] }); }); closeSheet(); bxDone(); }
  else if (a === 'bxhabadd') { const i = document.getElementById('bxhab'), t = i && i.value.trim(); if (!t) return; if (p.habits.length >= 8) { toast(LA('Up to 8 habits', 'حتى 8 عادات')); return; } p.habits.push({ n: t.slice(0, 40), e: '✅' }); bxDone(); }
  else if (a === 'bxhabdel') { p.habits.splice(+v, 1); bxDone(); }
  else if (a === 'bxsend') { const id = st.cid, c = cmById(id), sv = st.save; el.disabled = true; bxTidy(p);
    cmSendPlan().then(() => { if (sv) { bxSaveTpl(p); save(); } bxDrop(id); cpHomeTo({ v: 'client', id }); toast(LA(`Plan sent to ${cmName(c)}`, `أُرسلت الخطة إلى ${cmName(c)}`)); }).catch(() => { el.disabled = false; toast(LA('Couldn’t send the plan. Check your connection', 'تعذر إرسال الخطة. تحقق من الاتصال')); }); }
});
document.addEventListener('input', (ev) => {
  const el = ev.target; if (!el.dataset) return;
  if (el.dataset.in === 'bxq' && UI.bxp) { UI.bxp.q = el.value; UI.bxp.lim = 0; const l = document.getElementById('bxlist'); if (l) l.innerHTML = bxPickRows(); return; }
  if (el.dataset.in === 'bx' && UI.cm && UI.cm.pkg) bxWrite(el.dataset.f, el.value, true);
});
/* leaving a box tidies what was typed and refreshes the totals around it. The refresh waits until no finger is down:
   a tap that ends the typing must still land on the button it was meant for */
let BX_T = null, BX_DOWN = false;
document.addEventListener('pointerdown', () => { BX_DOWN = true; }, true);
['pointerup', 'pointercancel'].forEach((e) => document.addEventListener(e, () => { BX_DOWN = false; }, true));
function bxSoon() { clearTimeout(BX_T); BX_T = setTimeout(() => { if (BX_DOWN) { bxSoon(); return; } if (UI.tab === 'coaching' && UI.cm && UI.cm.pkg && !cpTyping()) bxDone(); }, 350); }
document.addEventListener('change', (ev) => { const el = ev.target; if (!el.dataset || el.dataset.in !== 'bx' || !UI.cm || !UI.cm.pkg) return; bxWrite(el.dataset.f, el.value); if (el.dataset.f !== 'note' && el.dataset.f !== 'n.tips') bxSoon(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'bxhab') { ev.preventDefault(); const b = document.querySelector('[data-a="bxhabadd"]'); if (b) b.click(); } });
