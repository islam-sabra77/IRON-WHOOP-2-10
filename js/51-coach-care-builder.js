"use strict";
/* =====================================================================
   THE COACH'S SIDE OF MEALS, SUPPLEMENTS AND RECOVERY SESSIONS
   Three parts of the plan builder (45-plan-builder.js): the meals under Food, and a step each for supplements and
   recovery. What can be sent, and the limits behind the warnings, are in 50-coach-care.js.
   The item that is unfolded is UI.cm.open: m|meal, u|supplement or r|session.
   ===================================================================== */
const CC_T0 = { b: '08:00', l: '13:00', s: '16:00', d: '19:00' };
/* a plan from an older version, an AI draft or a saved plan: everything this part needs is there */
function ccReady(p) {
  const n = p.nplan = p.nplan || { mode: 'targets', tips: [] }; n.menu = ccMenu(n.menu);
  if (!n.menu.length && n.meals) n.menu = ccMenu(['b', 'l', 's', 'd'].filter((m) => (n.meals[m] || []).length).map((m) => ({ m, t: CC_T0[m], o: n.meals[m] })));
  delete n.meals; p.supps = ccSuppsIn(p.supps); p.recov = ccRecIn(p.recov); return p;
}
/* before it leaves: in the order of the day, with the older form of the same meals for a client who hasn't updated */
function ccTidy(p) { ccReady(p); p.nplan.menu.sort((a, b) => ccWhen(a) - ccWhen(b)); p.nplan.meals = ccOldMeals(p.nplan.menu); }
const ccWhen = (x) => { const [h, m] = (x.t || CC_T0[x.m]).split(':').map(Number); return h * 60 + m; };
/* only the kind of food plan that was picked is sent */
const ccFoodOut = (n) => (n.mode === 'meals' ? n : Object.assign({}, n, { menu: [], meals: null }));
const ccA = () => cmAns(cmById(UI.cm.cid));
const ccHave = (p) => (p.nplan.mode === 'meals' && p.nplan.menu.length) || p.supps.length || p.recov.length;
const ccOpenIt = (k) => { UI.cm.open = k; };
const ccCur = (kind) => { const [a, i] = String(UI.cm.open || '').split('|'), p = UI.cm.pkg; return a === kind ? { m: p.nplan.menu, u: p.supps, r: p.recov }[kind][+i] : null; };

/* ---------- shared pieces ---------- */
const ccWarn = (i) => (i ? `<div class="cxissue ${i.lv === 2 ? 'stop' : ''}" data-raw>${IC.alert}<span>${esc(i.t)}</span></div>` : '');
const ccBox = (l, inner) => `<div class="bxsel" data-raw><span>${esc(l)}</span>${inner}</div>`;
const ccTimeIn = (f, v) => ccBox(LA('Time', 'الوقت'), `<input type="time" data-in="bx" data-f="${f}" value="${esc(v || '')}" aria-label="${esc(LA('Time', 'الوقت'))}">`);
const ccNoteIn = (f, v, max) => `<input type="text" class="u-mt-12" data-in="bx" data-f="${f}" maxlength="${max}" value="${esc(v || '')}" placeholder="${esc(LA('Note', 'ملاحظة'))}" aria-label="${esc(LA('Note', 'ملاحظة'))}">`;
const ccDays = (f, v) => `<div class="u-mt-12">${bxChips(f, CC_ON.map((x) => [x[0], LA(...x[1])]), v || '')}</div>`;
const ccTools = (k) => `<div class="tools even cctools"><button class="mini" data-a="cccopy" data-k="${k}" data-raw>${esc(LA('Duplicate', 'كرّر'))}</button><button class="mini" data-a="ccdel" data-k="${k}" data-raw>${esc(LA('Remove', 'احذف'))}</button></div>`;
const ccItem = (k, lab, col, title, sub, warn, body, raw) => { const open = UI.cm.open === k; return `<article class="bxex ccit ${open ? 'open' : ''}" style="--c:${col}"><button class="bxexh" data-a="bxopen" data-k="${k}" aria-expanded="${open}"><span class="lab cclab">${lab}</span><span class="bxtx"><b ${raw ? 'data-raw' : ''}>${esc(title)}</b><small class="num" data-raw>${esc(sub)}</small>${warn && !open ? `<small class="bxwarn" data-raw>${esc(warn.t)}</small>` : ''}</span><span class="chev">${CHEV}</span></button>${open ? `<div class="bxexb">${body()}</div>` : ''}</article>`; };

/* =========================== MEALS =========================== */
const CC_MEAL_IC = { b: '<path d="M4 18h16M7 14a5 5 0 0 1 10 0M12 4v3M4.5 8.5l2 1.5M19.5 8.5l-2 1.5M2 14h2M20 14h2"/>', l: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>', d: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', s: '<path d="M12 7c-1.5-2-6-2-7 1.5C4 13 7.5 20 10 20c1 0 1.2-.5 2-.5s1 .5 2 .5c2.5 0 6-7 5-11.5C18 5 13.5 5 12 7zM12 7c0-2 1-3.5 3-4"/>' };
function ccMenuHTML(p) {
  const n = p.nplan, a = ccA(), L = n.menu;
  const fit = (t, l, on) => { const s = ccDayTot(L, on), r = t.kcal ? s.kcal / t.kcal : 0, ok = Math.abs(r - 1) <= 0.07; return `<div class="ccfit" data-raw><div><b>${esc(l)}</b><span class="num">${s.kcal.toLocaleString('en-US')} / ${t.kcal.toLocaleString('en-US')} ${LA('kcal', 'سعرة')}</span></div><div class="mvbar"><i class="fill" style="width:${Math.min(100, r * 100)}%;background:${ok ? 'var(--ok)' : r > 1.07 ? 'var(--bad)' : 'var(--warn)'}"></i></div><small class="num">${LA(`Protein ${Math.round(s.p)} / ${t.p} g · Carbs ${Math.round(s.cb)} · Fat ${Math.round(s.f)}`, `بروتين ${Math.round(s.p)} / ${t.p} غ · كربوهيدرات ${Math.round(s.cb)} · دهون ${Math.round(s.f)}`)}</small></div>`; };
  const diet = (a.diet || []).map((k) => (IN_DIET.find((x) => x[0] === k) || []).slice(1)).filter((x) => x.length).map((x) => LA(x[0], x[1])), kv = [diet.length ? [LA('Diet', 'النظام'), diet.join(LA(', ', '، '))] : null, a.avoid ? [LA('Doesn’t eat', 'لا يأكل'), a.avoid] : null].filter(Boolean);
  return `<div class="card"><h4 class="disp" data-raw>${esc(LA('Meals', 'الوجبات'))}</h4>${kv.map((x) => `<div class="cxkv" data-raw><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`).join('')}
    ${L.length ? fit(n.train, LA('Training days', 'أيام التمرين'), true) + fit(n.rest, LA('Rest days', 'أيام الراحة'), false) : ''}
    ${L.map((x, i) => ccMealItem(x, i)).join('')}
    <div class="btnrow even">${L.length < 8 ? `<button class="cta ${L.length ? 'ghost' : ''}" data-a="ccmealadd">${IC.plus}<span data-raw>${esc(LA('Add a meal', 'أضف وجبة'))}</span></button>` : ''}${L.length ? '' : `<button class="cta ghost" data-a="ccfill">${IC.spark}<span data-raw>${esc(LA('IRON’s day', 'يوم من IRON'))}</span></button>`}</div></div>`;
}
function ccMealItem(x, i) {
  const k = 'm|' + i, oi = UI.cm.open === k ? Math.min(UI.cm.opt || 0, Math.max(0, x.o.length - 1)) : 0, op = x.o[oi] || [], s = ccSum(op);
  return ccItem(k, ccSvg(CC_MEAL_IC[x.m]), '#12B76A', ccMealN(x), [ccTime(x.t), `${s.kcal} ${LA('kcal', 'سعرة')}`, `${Math.round(s.p)} ${LA('g protein', 'غ بروتين')}`, x.on ? ccOnTxt(x.on) : ''].filter(Boolean).join(' · '), null, () => `${bxChips('m.m', [['b', LA('Breakfast', 'فطور')], ['l', LA('Lunch', 'غداء')], ['d', LA('Dinner', 'عشاء')], ['s', LA('Snack', 'خفيفة')]], x.m)}
    <div class="grid2 u-mt-12">${ccBox(LA('Name', 'الاسم'), `<input type="text" data-in="bx" data-f="m.n" maxlength="24" value="${esc(x.n)}" placeholder="${esc(ccMealN({ m: x.m }))}" aria-label="${esc(LA('Meal name', 'اسم الوجبة'))}">`)}${ccTimeIn('m.t', x.t)}</div>${ccDays('m.on', x.on)}
    <div class="cxswitch ccopts" data-raw>${x.o.map((_, j) => `<button class="${j === oi ? 'on' : ''}" data-a="ccopts" data-v="${j}">${esc(LA(`Option ${j + 1}`, `خيار ${j + 1}`))}</button>`).join('')}${x.o.length < 3 ? `<button data-a="ccopts" data-v="+" aria-label="${esc(LA('Add an option', 'أضف خيارًا'))}">＋</button>` : ''}</div>
    ${op.map((f, j) => { const m = ccMac(f); return `<div class="ccfood"><span><b>${esc(f[0])}</b><small class="num" data-raw>${m.kcal} ${LA('kcal', 'سعرة')} · ${LA(`P ${Math.round(m.p)} · C ${Math.round(m.cb)} · F ${Math.round(m.f)}`, `ب ${Math.round(m.p)} · ك ${Math.round(m.cb)} · د ${Math.round(m.f)}`)}</small></span><label class="bxunit" data-raw><input type="number" inputmode="decimal" data-in="bx" data-f="m.g${j}" value="${f[3] ? f[1] / 100 : f[1]}" aria-label="${esc(LA('Amount: ', 'الكمية: ') + f[0])}"><em>${f[3] ? '×' : LA('g', 'غ')}</em></label><button class="mini" data-a="ccfdel" data-v="${j}" data-raw aria-label="${esc(LA('Remove ', 'احذف ') + f[0])}">✕</button></div>`; }).join('')}
    ${op.length < 12 ? `<button class="cta ${op.length ? 'ghost' : ''}" data-a="ccfadd">${IC.plus}<span data-raw>${esc(LA('Add foods', 'أضف أطعمة'))}</span></button>` : ''}
    ${ccNoteIn('m.note', x.note, 160)}${ccTools(k)}`, !x.n || AR[x.n] == null);
}
/* grams for one meal: the protein foods and the rest are sized apart, so calories and protein both come close, and vegetables stay near a normal plate */
function ccFitMeal(op, kcal, prot) {
  const g = ([n]) => ccFd(n).grp, isV = (x) => g(x) === 'veg', isP = (x) => ['protein', 'dairy'].includes(g(x)), lim = (v, hi) => Math.max(0.4, Math.min(hi, v)), all = kcal / (ccSum(op).kcal || 1), v = Math.max(0.8, Math.min(1.3, all)), V = ccSum(op.filter(isV)), A = ccSum(op.filter(isP)), B = ccSum(op.filter((x) => !isP(x) && !isV(x)));
  const K = Math.max(50, kcal - V.kcal * v), P = Math.max(0, prot - V.p * v), det = A.kcal * B.p - A.p * B.kcal; let x = K / (A.kcal + B.kcal || 1), y = x;
  if (A.kcal && B.kcal && Math.abs(det) > 1) { x = lim((K * B.p - P * B.kcal) / det, 2.6); y = lim((K - x * A.kcal) / B.kcal, 2); x = lim((K - y * B.kcal) / A.kcal, 2.6); }
  return op.map((f) => [f[0], Math.max(5, Math.round(f[1] * lim(isV(f) ? v : isP(f) ? x : y, 2.6) / 5) * 5)]);
}
/* IRON's own day for this person, sized to the targets: a start to edit */
function ccFill(p) {
  const a = ccA(), t = p.nplan, T0 = t.train.kcal, R0 = t.rest.kcal, more = T0 - R0 > 80, noMeat = (a.diet || []).some((x) => ['veg', 'pesc'].includes(x)), no = srNorm(a.avoid || '').split(/[^\p{L}]+/u).filter((w) => w.length > 2).map((w) => w.replace(/s$/, ''));
  const want = more ? { b: R0 * 0.28, l: R0 * 0.38, d: R0 * 0.34, s: T0 - R0 } : { b: T0 * 0.25, l: T0 * 0.33, d: T0 * 0.3, s: T0 * 0.12 };
  t.menu = ['b', 'l', 's', 'd'].map((m) => { const on2 = !more, all = PLAN_T[m].map((op) => op.map(([n, g]) => [noMeat && PLAN_VEG[n] ? PLAN_VEG[n] : n, g])), ok = all.filter((op) => !op.some(([n]) => no.some((w) => srNorm(n).includes(w))));
    return { m, n: '', t: CC_T0[m], on: m === 's' && more ? 'train' : '', note: '', o: (ok.length ? ok : all).slice(0, 2).map((op) => { return ccFitMeal(op, want[m], (on2 ? t.train.p : t.rest.p) * want[m] / (on2 ? T0 : R0)); }) }; });
}
/* ---------- picking foods ---------- */
function ccFoodRows() {
  const q = UI.ccf, a = ccA(), s = srNorm(q.q || '').trim(), veg = (a.diet || []).includes('veg');
  const l = FOOD_DB.filter((f) => (!s || srNorm(f.name + ' ' + (AR[f.name] || '')).includes(s)) && (s || !veg || f.veg)).slice(0, s ? 30 : 40), row = (key, n, sub, on) => `<button class="bxp ${on ? 'on' : ''}" data-a="ccfpick" data-v="${key}" aria-pressed="${on}"><span><b>${esc(n)}</b><small class="num" data-raw>${esc(sub)}</small></span><i aria-hidden="true">${on ? IC.check : IC.plus}</i></button>`;
  const kc = LA('kcal', 'سعرة'), g = LA('g', 'غ');
  return (l.map((f) => row(f.id, f.name, `${f.serving.g} ${g} · ${scaled(f, f.serving.g).kcal} ${kc} · ${LA('P', 'ب')} ${Math.round(scaled(f, f.serving.g).p)}`, q.got.some((x) => x.k === f.id))).join('')
    + (q.net || []).map((f, i) => row('n' + i, f.name + (f.brand ? ' · ' + f.brand : ''), `${f.per100.kcal} ${kc} / 100 ${g}`, q.got.some((x) => x.k === 'n' + i))).join('')) || `<p class="muted u-fs-14" data-raw>${esc(LA('Nothing matches', 'لا نتائج'))}</p>`;
}
const ccFoodOk = () => (UI.ccf.got.length ? LA(`Add ${UI.ccf.got.length}`, `أضف ${UI.ccf.got.length}`) : LA('Done', 'تم'));
function ccFoodSheet() {
  const q = UI.ccf, f = (id, l, ph) => ccBox(l, `<input id="${id}" inputmode="decimal" autocomplete="off" placeholder="${ph}" aria-label="${esc(l)}">`);
  openSheet(`<h4 class="disp" data-raw>${esc(LA('Add foods', 'أضف أطعمة'))}</h4>
  ${q.own ? `<div data-raw>${ccBox(LA('Food', 'الطعام'), `<input type="text" id="ccfn" maxlength="60" autocomplete="off" placeholder="${esc(LA('Mum’s lentil soup', 'شوربة عدس منزلية'))}" aria-label="${esc(LA('Food', 'الطعام'))}">`)}<div class="grid2 u-mt-12">${f('ccfk', LA('Calories a portion', 'سعرات الحصة'), '320')}${f('ccfp', LA('Protein, g', 'بروتين، غ'), '18')}${f('ccfc', LA('Carbs, g', 'كربوهيدرات، غ'), '40')}${f('ccff', LA('Fat, g', 'دهون، غ'), '9')}</div></div><button class="cta" data-a="ccown"><span data-raw>${esc(LA('Add', 'أضف'))}</span></button><button class="cta ghost" data-a="ccfown"><span data-raw>${esc(LA('Back', 'رجوع'))}</span></button>`
    : `<input type="search" data-in="ccfq" value="${esc(q.q)}" placeholder="${esc(LA('Search', 'بحث'))}" autocomplete="off" aria-label="${esc(LA('Search', 'بحث'))}">
  <div class="btnrow even"><button class="cta ghost" data-a="ccnet" ${q.busy ? 'disabled' : ''}><span data-raw>${esc(q.busy ? LA('Searching…', 'جارٍ البحث…') : LA('Search online', 'ابحث عبر الإنترنت'))}</span></button><button class="cta ghost" data-a="ccfown"><span data-raw>${esc(LA('Own food', 'طعام خاص'))}</span></button></div>
  <div id="cclist">${ccFoodRows()}</div><button class="cta bxok" data-a="ccfok"><span data-raw>${esc(ccFoodOk())}</span></button>`}`);
}
async function ccNet() {
  const q = UI.ccf; if ((q.q || '').trim().length < 2) { toast(LA('Type a food first', 'اكتب اسم الطعام أولًا')); return; } q.busy = 1; ccFoodSheet();
  try { const r = await fetch('/api/food?q=' + encodeURIComponent(q.q.trim())), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('off'); q.net = (j.items || []).filter((x) => x && x.name && x.per100).slice(0, 20); if (!q.net.length) toast(LA('Nothing found online', 'لا نتائج عبر الإنترنت')); }
  catch (e) { toast(LA('Online search is unavailable right now', 'البحث عبر الإنترنت غير متاح الآن')); }
  q.busy = 0; if (UI.ccf === q) ccFoodSheet();
}

/* =========================== SUPPLEMENTS =========================== */
const CC_SLOT_AR = { Morning: 'الصباح', 'Pre-workout': 'قبل التمرين', 'Post-workout': 'بعد التمرين', 'With meals': 'مع الوجبات', Evening: 'المساء' }, ccSlot = (s) => LA(s, CC_SLOT_AR[s]);
function ccSuppsHTML(p, c) {
  const a = ccA(), own = ((c.data && c.data.sup) || []).filter((x) => !x.c), minor = inMinor(a);
  return `<div class="card"><h4 class="disp" data-raw>${esc(LA('Supplements', 'المكمّلات'))}</h4>${minor ? ccWarn({ lv: 2, t: LA('Supplement plans are for adults', 'خطط المكمّلات للبالغين فقط') }) : ''}
    ${p.supps.map((x, i) => { const e = ccSup(x.k), iss = ccSuppIssue(x, a); return ccItem('u|' + i, IC.supp, 'var(--cardio)', e.n, [ccAmt(x.a, x.u), x.s.map(ccSlot).join(' + '), ccTime(x.t), x.on ? ccOnTxt(x.on) : ''].filter(Boolean).join(' · '), iss, () => `<div class="grid2">${bxStep('u.a', LA('Dose', 'الجرعة'), x.a, ccBy(x.a))}${ccBox(LA('Unit', 'الوحدة'), `<select data-in="bx" data-f="u.u" aria-label="${esc(LA('Unit', 'الوحدة'))}">${Object.keys(CC_UNITS).map((u) => `<option value="${u}" ${u === x.u ? 'selected' : ''}>${esc(LA(...CC_UNITS[u]))}</option>`).join('')}</select>`)}</div>
      <div id="ccw">${ccWarn(iss)}</div><div class="ccchips" data-raw>${SLOTS.map((s) => `<button class="${x.s.includes(s) ? 'on' : ''}" aria-pressed="${x.s.includes(s)}" data-a="ccslot" data-v="${s}">${esc(ccSlot(s))}</button>`).join('')}</div>
      ${x.s.length > 1 ? `<p class="muted num u-fs-13 u-m-8-0-0" data-raw>${esc(LA(`${ccAmt(x.a * x.s.length, x.u)} a day`, `${ccAmt(x.a * x.s.length, x.u)} يوميًا`))}</p>` : `<div class="u-mt-12">${ccTimeIn('u.t', x.t)}</div>`}${ccDays('u.on', x.on)}
      <div class="cxkv"><span data-raw>${esc(LA('Usual dose', 'الجرعة المعتادة'))}</span><b>${esc(e.d)}</b></div>${e.c ? `<div class="cxkv"><span data-raw>${esc(LA('Careful', 'انتبه'))}</span><b>${esc(e.c)}</b></div>` : ''}
      ${ccNoteIn('u.note', x.note, 90)}<div class="tools even cctools"><button class="mini" data-a="ccdel" data-k="u|${i}" data-raw>${esc(LA('Remove', 'احذف'))}</button></div>`); }).join('')}
    ${minor || p.supps.length >= 12 ? '' : `<button class="cta ${p.supps.length ? 'ghost' : ''}" data-a="ccsadd">${IC.plus}<span data-raw>${esc(LA('Add supplements', 'أضف مكمّلات'))}</span></button>`}</div>
    ${own.length ? `<div class="card"><h4 class="disp" data-raw>${esc(LA(`${cmName(c)} already takes`, `يتناول ${cmName(c)} الآن`))}</h4>${own.map((x) => `<div class="cxkv"><span>${esc(x.n)}</span><b>${esc(x.d)}</b></div>`).join('')}</div>` : ''}`;
}
/* how much one tap changes a dose */
const ccBy = (a) => (a < 3 ? 0.5 : a < 10 ? 1 : a < 100 ? 5 : a < 500 ? 50 : a < 2000 ? 100 : 500);
function ccSuppRows() {
  const q = UI.ccs, s = srNorm(q.q || '').trim(), have = new Set(UI.cm.pkg.supps.map((x) => x.k)), top = Object.keys(CC_DEF), rank = (e) => (top.includes(e.id) ? top.indexOf(e.id) : 99);
  const l = SUPP_DB.filter((e) => !CC_LEFT.has(e.id) && !have.has(e.id) && (!s || srNorm(e.n + ' ' + (AR[e.n] || '') + ' ' + e.a.join(' ')).includes(s))).sort((x, y) => rank(x) - rank(y) || String(x.g || 'Z').localeCompare(String(y.g || 'Z')) || x.n.localeCompare(y.n));
  return l.slice(0, 40).map((e) => { const on = q.got.includes(e.id); return `<button class="bxp ${on ? 'on' : ''}" data-a="ccspick" data-v="${e.id}" aria-pressed="${on}"><span><b>${gradeBadge(e)}${esc(e.n)}</b><small>${esc(e.d)}</small></span><i aria-hidden="true">${on ? IC.check : IC.plus}</i></button>`; }).join('') || `<p class="muted u-fs-14" data-raw>${esc(LA('Nothing matches', 'لا نتائج'))}</p>`;
}
function ccSuppSheet() {
  openSheet(`<h4 class="disp" data-raw>${esc(LA('Add supplements', 'أضف مكمّلات'))}</h4><input type="search" data-in="ccsq" value="${esc(UI.ccs.q)}" placeholder="${esc(LA('Search', 'بحث'))}" autocomplete="off" aria-label="${esc(LA('Search', 'بحث'))}">
  <div id="cclist">${ccSuppRows()}</div><button class="cta bxok" data-a="ccsok"><span data-raw>${esc(ccSuppOk())}</span></button>`);
}
const ccSuppOk = () => (UI.ccs.got.length ? LA(`Add ${UI.ccs.got.length}`, `أضف ${UI.ccs.got.length}`) : LA('Done', 'تم'));
const ccNewSupp = (k) => { const e = ccSup(k), d = ccStart(e); return { k, a: d.a, u: d.u, s: [SLOTS.includes(e.s) ? e.s : 'Morning'], t: '', on: ['Pre-workout', 'Post-workout'].includes(e.s) && k === 'caffeine' ? 'train' : '', note: '' }; };

/* =========================== RECOVERY =========================== */
const ccLift = (p, i) => !!p.plan.tpls[p.plan.map[i]];
/* heat after training, cold on the days without lifting: the start for a new session */
function ccNewRec(p, k) {
  const R0 = ccRec(k), lift = [0, 1, 2, 3, 4, 5, 6].filter((i) => ccLift(p, i)), rest = [0, 1, 2, 3, 4, 5, 6].filter((i) => !ccLift(p, i)), cold = ['cold', 'both'].includes(R0.g), heat = R0.g === 'heat', gap = (l) => (l.length > 2 ? [l[0], l[Math.floor(l.length / 2)]] : l);
  const d = heat ? gap(lift.length ? lift : [1, 4]) : gap(rest.length ? rest : [3]);
  return Object.assign({ k, min: R0.min[2], d: d.slice().sort(), w: heat && lift.length ? 'after' : cold ? 'am' : '', note: '' }, R0.c ? { c: R0.c[2] } : {}, R0.r ? { r: R0.r[2] } : {});
}
/* cold in the hours after lifting can take away from muscle growth (Cleveland Clinic; Piñero and others, 2024) */
const ccColdHint = (p, x) => ['cold', 'both'].includes(ccRec(x.k).g) && ['', 'after'].includes(x.w) && x.d.some((i) => ccLift(p, i)) ? { lv: 1, t: LA('Cold soon after lifting can slow muscle growth', 'البرودة بعد رفع الأثقال قد تبطئ نمو العضلات') } : null;
function ccRecHTML(p) {
  const a = ccA(), L = p.recov;
  return `${L.length ? `<div class="card"><div class="cxweek ccweek" data-raw>${BX_DAY.map((d, i) => { const l = L.filter((x) => x.d.includes(i)); return `<div class="${l.length ? 'on' : ''}"><small>${esc(LA(d[0], d[1]))}</small><i style="--c:${ccLift(p, i) ? KCOLOR(p.plan.tpls[p.plan.map[i]].k) : 'var(--ln)'}"></i><span>${l.map((x) => `<em style="--c:${ccRecCol(x.k)}" title="${esc(ccRecN(x.k))}">${ccRecIc(x.k)}</em>`).join('')}</span></div>`; }).join('')}</div>
    ${L.map((x, i) => { const iss = ccRecIssue(x, a) || ccColdHint(p, x), k = ccRec(x.k), f = 'r|' + i; return ccItem(f, ccRecIc(x.k), ccRecCol(x.k), ccRecN(x.k), `${x.d.map((q) => LA(BX_DAY[q][0], BX_DAY[q][1])).join(LA(', ', '، '))} · ${ccRecTxt(x)}`, iss, () => `<div class="grid2">${bxStep('r.min', k.r ? LA('Minutes hot', 'دقائق ساخنة') : LA('Minutes', 'الدقائق'), x.min, k.min[3])}${k.c ? bxStep('r.c', LA('Temperature, °C', 'الحرارة، °م'), x.c, k.c[3]) : ''}${k.r ? bxStep('r.r', LA('Rounds', 'الجولات'), x.r, 1) : ''}</div>
      ${ccWarn(iss)}<div class="ccchips seven" data-raw>${BX_DAY.map((d, j) => `<button class="${x.d.includes(j) ? 'on' : ''}" aria-pressed="${x.d.includes(j)}" data-a="ccday" data-v="${j}">${esc(LA(d[0], d[1]))}</button>`).join('')}</div>
      <div class="ccchips four" data-raw>${CC_WHEN.map((w) => `<button class="${x.w === w[0] ? 'on' : ''}" aria-pressed="${x.w === w[0]}" data-a="bxset" data-f="r.w" data-v="${w[0]}">${esc(LA(...w[1]))}</button>`).join('')}</div>
      ${ccNoteIn('r.note', x.note, 120)}${ccTools(f)}`, 1); }).join('')}</div>` : ''}
  ${L.length < 8 ? `<div class="card"><h4 class="disp" data-raw>${esc(LA('Add a session', 'أضف جلسة'))}</h4><div class="ccgrid" data-raw>${Object.keys(CC_REC).map((k) => { const no = (ccRecIssue({ k }, a) || {}).lv === 2; return `<button data-a="ccradd" data-v="${k}" style="--c:${ccRecCol(k)}" ${no ? 'disabled' : ''}><i aria-hidden="true">${ccRecIc(k)}</i><b>${esc(ccRecN(k))}</b></button>`; }).join('')}</div>${ccRecIssue({ k: 'sauna' }, a) ? ccWarn(ccRecIssue({ k: 'sauna' }, a)) : ''}</div>` : ''}${rcOwnCard(cmById(UI.cm.cid))}`;
}

/* =========================== THE LAST CHECK =========================== */
function ccIssues(p, c) {
  const a = cmAns(c), out = [], n = p.nplan, floor = a.sex === 'female' ? 1200 : 1500, add = (l, name, iss) => { if (iss) out.push([iss.lv === 2 ? 1 : 0, `${name}: ${iss.t}`]); };
  if (n.mode !== 'habits' && Math.min(n.train.kcal, n.rest.kcal) < floor) out.push([0, LA(`Under ${floor.toLocaleString('en-US')} kcal a day`, `أقل من ${floor.toLocaleString('en-US')} سعرة يوميًا`)]);
  if (n.mode === 'meals') { const L = n.menu.filter((x) => x.o.some((o) => o.length)), full = ['b', 'l', 'd'].every((m) => L.some((x) => x.m === m)), low = Math.min(ccDayTot(L, true).kcal, ccDayTot(L, false).kcal);
    if (!L.length) out.push([0, LA('No meals yet: IRON will suggest them', 'لا وجبات بعد: سيقترحها IRON')]); else if (full && low < 1000) out.push([1, LA('The meals add up to under 1,000 kcal', 'مجموع الوجبات أقل من 1,000 سعرة')]); else if (full && low < Math.min(n.train.kcal, n.rest.kcal) * 0.8) out.push([0, LA('The meals are well under the target', 'الوجبات أقل من الهدف بكثير')]);
    if (L.some((x) => CC_BAN.test(x.note || ''))) out.push([1, LA('No medicines or hormones in a plan', 'لا أدوية ولا هرمونات في الخطة')]); }
  p.supps.forEach((x) => add(x, trText(ccSup(x.k).n), ccSuppIssue(x, a))); p.recov.forEach((x) => add(x, ccRecN(x.k), ccRecIssue(x, a)));
  if (ccHave(p) && c.data && !c.data.care) out.push([0, LA('They need the latest IRON to see meals, supplements and recovery', 'يحتاج إلى أحدث نسخة من IRON لرؤية الوجبات والمكمّلات والتعافي')]);
  return out;
}
const ccSendStats = (p) => `<div class="cxstats" data-raw><div><b class="num">${p.nplan.mode === 'meals' ? p.nplan.menu.length : '–'}</b><span>${esc(LA('Meals', 'الوجبات'))}</span></div><div><b class="num">${p.supps.length || '–'}</b><span>${esc(LA('Supplements', 'المكمّلات'))}</span></div><div><b class="num">${p.recov.reduce((s, x) => s + x.d.length, 0) || '–'}</b><span>${esc(LA('Recovery, week', 'التعافي أسبوعيًا'))}</span></div></div>`;
/* ---------- the client's page: how it goes ---------- */
function ccClientCards(c) {
  const d = c.data, last = c.lastPlan, row = (n, sub, x, raw) => `<div class="mvrow2 cxhab"><span ${raw ? 'data-raw' : ''}>${esc(n)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><div class="mvbar"><i class="fill" style="width:${x.of ? Math.round(x.done / x.of * 100) : 0}%;background:var(--ok)"></i></div><b class="num" data-raw>${x.of ? x.done + '/' + x.of : '–'}</b></div>`; if (!d || !d.care) return '';
  const on = d.plan && last && d.plan.coachV === c.planV && d.plan.on, off = (l, has) => (on ? (l || []).filter((x) => !has(x)) : []), no = (n, raw) => `<div class="cxkv"><span ${raw ? 'data-raw' : ''}>${esc(n)}</span><b data-raw>${esc(LA('Not taken on', 'لم يعتمده'))}</b></div>`;
  let h = ''; const s = d.sup || [], r = d.rcv || [];
  const sOff = d.sup ? off(last && last.supps, (x) => s.some((q) => q.c && q.k === x.k)) : [], rOff = d.rcv ? off(last && last.recov, (x) => r.some((q) => q.on && !q.own && q.k === x.k)) : [];
  if (s.length || sOff.length) h += `<div class="card ccgo2"><h4 class="disp" data-raw>${esc(LA('Supplements, 2 weeks', 'المكمّلات، أسبوعان'))}</h4>${s.map((x) => row(x.n, x.d, x)).join('')}${sOff.map((x) => no(ccSup(x.k) ? ccSup(x.k).n : x.k)).join('')}</div>`;
  if (r.length || rOff.length) h += `<div class="card ccgo2"><h4 class="disp" data-raw>${esc(LA('Recovery, 2 weeks', 'التعافي، أسبوعان'))}</h4>${r.filter((x) => ccRec(x.k)).map((x) => row(ccRecN(x.k), x.own ? LA('Own', 'خاصة') : '', x, 1)).join('')}${rOff.map((x) => no(ccRecN(x.k), 1)).join('')}</div>`;
  return h;
}

/* =========================== CHANGES =========================== */
function ccWrite(f, v) {
  const [a, b] = f.split('.'), x = ['m', 'u', 'r'].includes(a) && ccCur(a); if (!x) return false; const n = parseFloat(String(v).replace(',', '.'));
  if (b === 'note') x.note = String(v).slice(0, { m: 160, u: 90, r: 120 }[a]); else if (b === 't') x.t = ccT(v); else if (b === 'on') x.on = ccOn(v);
  else if (a === 'm') { if (b === 'n') x.n = String(v).slice(0, 24); else if (b === 'm') { if (x.t === CC_T0[x.m] || !x.t) x.t = CC_T0[v]; x.m = v; } else { const q = x.o[UI.cm.opt || 0], it = q && q[+b.slice(1)]; if (it && n > 0) it[1] = Math.round(Math.min(1500, it[3] ? n * 100 : n)); } }
  else if (a === 'u') { if (b === 'u') { const from = CC_MCG[x.u], to = CC_MCG[v]; if (from && to) x.a = Math.round(x.a * from / to * 1000) / 1000 || x.a; x.u = v; } else if (n > 0) x.a = Math.round(Math.min(1e5, n) * 100) / 100; }
  else { const k = ccRec(x.k), lim = { min: k.min, c: k.c, r: k.r }[b]; if (b === 'w') x.w = v; else if (lim && isFinite(n)) x[b] = Math.round(Math.min(lim[1], Math.max(lim[0], n))); }
  return true;
}
function ccRead(f) { const [a, b] = f.split('.'), x = ['m', 'u', 'r'].includes(a) && ccCur(a); return x ? x[b] : undefined; }

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v, k = el.dataset.k, st = UI.cm, p = st && st.pkg; if (!/^cc/.test(a) || !p || !p.nplan || UI.tab !== 'coaching') return; const n = p.nplan;
  if (a === 'ccmealadd') { const m = ['b', 'l', 'd', 's'].find((q) => !n.menu.some((x) => x.m === q)) || 's'; n.menu.push({ m, n: '', t: CC_T0[m], on: '', note: '', o: [[]] }); st.opt = 0; ccOpenIt('m|' + (n.menu.length - 1)); bxDone(); }
  else if (a === 'ccfill') { ccFill(p); st.open = null; bxDone(); }
  else if (a === 'ccopts') { const x = ccCur('m'); if (!x) return; if (v === '+') { x.o.push([]); st.opt = x.o.length - 1; } else st.opt = +v; bxDone(); }
  else if (a === 'ccfdel') { const x = ccCur('m'), q = x && x.o[st.opt || 0]; if (!q) return; q.splice(+v, 1); if (!q.length && x.o.length > 1) { x.o.splice(st.opt || 0, 1); st.opt = 0; } bxDone(); }
  else if (a === 'ccfadd') { UI.ccf = { q: '', got: [], net: null }; ccFoodSheet(); }
  else if (a === 'ccfpick' && UI.ccf) { const q = UI.ccf, i = q.got.findIndex((x) => x.k === v); if (i >= 0) q.got.splice(i, 1); else { const net = v[0] === 'n' ? q.net[+v.slice(1)] : null, f = net || FOOD_DB.find((x) => x.id === v); if (!f) return; const g = f.serving && f.serving.g ? f.serving.g : 100; q.got.push({ k: v, f: ccFood(net ? [f.name + (f.brand ? ' · ' + f.brand : ''), g, [f.per100.kcal, f.per100.p, f.per100.c, f.per100.f]] : [f.name, g]) }); }
    const on = i < 0; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); el.querySelector('i').innerHTML = on ? IC.check : IC.plus; document.querySelector('.bxok span').textContent = ccFoodOk(); }
  else if (a === 'ccnet') ccNet();
  else if (a === 'ccfown') { UI.ccf.own = !UI.ccf.own; ccFoodSheet(); }
  else if (a === 'ccown') { const g = (id) => parseFloat(String(document.getElementById(id).value).replace(',', '.')) || 0, nm = document.getElementById('ccfn').value.trim(); if (!nm || !(g('ccfk') > 0)) { toast(LA('Add a name and calories', 'أضف الاسم والسعرات')); return; } const x = ccCur('m'); if (!x) return; x.o[st.opt || 0].push(ccFood([nm, 100, [g('ccfk'), g('ccfp'), g('ccfc'), g('ccff')], 1])); closeSheet(); bxDone(); }
  else if (a === 'ccfok') { const x = ccCur('m'); if (x) { const q = x.o[st.opt || 0]; UI.ccf.got.forEach((y) => { if (y.f && q.length < 12) q.push(y.f); }); } closeSheet(); bxDone(); }
  else if (a === 'ccsadd') { UI.ccs = { q: '', got: [] }; ccSuppSheet(); }
  else if (a === 'ccspick') { const q = UI.ccs, i = q.got.indexOf(v), on = i < 0; if (on) q.got.push(v); else q.got.splice(i, 1); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); el.querySelector('i').innerHTML = on ? IC.check : IC.plus; document.querySelector('.bxok span').textContent = ccSuppOk(); }
  else if (a === 'ccsok') { const l = UI.ccs.got; l.forEach((id) => { if (p.supps.length < 12) p.supps.push(ccNewSupp(id)); }); if (l.length === 1) ccOpenIt('u|' + (p.supps.length - 1)); closeSheet(); bxDone(); }
  else if (a === 'ccslot') { const x = ccCur('u'); if (!x) return; if (x.s.includes(v)) { if (x.s.length > 1) x.s = x.s.filter((q) => q !== v); } else x.s = SLOTS.filter((q) => q === v || x.s.includes(q)); if (x.s.length > 1) x.t = ''; bxDone(); }
  else if (a === 'ccradd') { p.recov.push(ccNewRec(p, v)); ccOpenIt('r|' + (p.recov.length - 1)); bxDone(); }
  else if (a === 'ccday') { const x = ccCur('r'), i = +v; if (!x) return; if (x.d.includes(i)) { if (x.d.length > 1) x.d = x.d.filter((q) => q !== i); } else x.d = x.d.concat(i).sort(); bxDone(); }
  else if (a === 'cccopy' || a === 'ccdel') { const [t, i] = k.split('|'), l = { m: n.menu, u: p.supps, r: p.recov }[t]; if (a === 'ccdel') { l.splice(+i, 1); st.open = null; } else if (l.length < 8) { l.splice(+i + 1, 0, clone(l[+i])); ccOpenIt(`${t}|${+i + 1}`); } st.opt = 0; bxDone(); }
});
document.addEventListener('input', (ev) => {
  const el = ev.target, w = el.dataset && el.dataset.in; if (w === 'ccfq' && UI.ccf) { UI.ccf.q = el.value; UI.ccf.net = null; UI.ccf.got = UI.ccf.got.filter((x) => x.k[0] !== 'n'); const l = document.getElementById('cclist'); if (l) l.innerHTML = ccFoodRows(); const b = document.querySelector('.bxok span'); if (b) b.textContent = ccFoodOk(); }
  /* a dose is checked while it is typed */
  if (w === 'bx' && UI.cm && UI.cm.pkg && el.dataset.f === 'u.a') { const x = ccCur('u'), b = document.getElementById('ccw'); if (x && b) b.innerHTML = ccWarn(ccSuppIssue(x, ccA())); }
  if (w === 'ccsq' && UI.ccs) { UI.ccs.q = el.value; const l = document.getElementById('cclist'); if (l) l.innerHTML = ccSuppRows(); }
});
