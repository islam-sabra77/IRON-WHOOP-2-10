"use strict";
/* =====================================================================
   MEALS, SUPPLEMENTS AND RECOVERY SESSIONS FROM A COACH
   They travel in the same plan package as the workouts and older versions of IRON leave them alone:
     nplan.menu = [{ m:'b'|'l'|'d'|'s', n:name, t:'08:00', on:''|'train'|'rest', note, o:[option, …] }]
                  an option is a list of foods [name, grams] from the built-in list, or [name, grams, [kcal, protein, carbs, fat per 100 g], 1 when it is a portion]
     supps      = [{ k:guide id, a:amount, u:unit, s:[slots], t, on, note }]
     recov      = [{ k:kind, min, c:°C, r:rounds, d:[weekdays], w:''|'am'|'after'|'pm', note }]
   Supplements and recovery sessions are checked twice, on the coach's phone before they are sent and on the client's
   before they are used, with the client's own answers. The client then says yes or no to each supplement and each recovery session.
   The coach's screens are in 51-coach-care-builder.js.
   ===================================================================== */
const ccClamp = (v, lo, hi, d) => (v === '' || v == null || !isFinite(+v) ? d : Math.min(hi, Math.max(lo, +v)));
const ccT = (t) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t || '') ? t : '');
/* 08:00 → 8:00 AM */
const ccTime = (t) => { if (!ccT(t)) return ''; const [h, m] = t.split(':'); return `${+h % 12 || 12}:${m} ${LA(+h < 12 ? 'AM' : 'PM', +h < 12 ? 'ص' : 'م')}`; };
const CC_ON = [['', ['Every day', 'كل يوم']], ['train', ['Training days', 'أيام التمرين']], ['rest', ['Rest days', 'أيام الراحة']]];
const ccOn = (v) => (['train', 'rest'].includes(v) ? v : '');
const ccOnTxt = (v) => LA(...CC_ON.find((x) => x[0] === ccOn(v))[1]);
const ccOnDay = (on, training) => !on || (on === 'train') === !!training;

/* =========================== SUPPLEMENTS: UNITS AND LIMITS =========================== */
const CC_UNITS = { g: ['g', 'غ'], mg: ['mg', 'ملغ'], mcg: ['mcg', 'مكغ'], IU: ['IU', 'وحدة دولية'], ml: ['ml', 'مل'], capsule: ['capsule', 'كبسولة'], scoop: ['scoop', 'مكيال'], serving: ['serving', 'حصة'] };
const CC_MCG = { g: 1e6, mg: 1e3, mcg: 1 };
/* what most adults can take in a day without harm: [amount, unit, IU in one unit, refused above this many times the limit].
   Vitamins and minerals: the Tolerable Upper Intake Levels of the US National Academies (NCBI Bookshelf NBK56068 and NBK545442, read Dec 31 2026);
   vitamin E in IU uses the stricter synthetic form; magnesium counts supplements only; calcium is 2,000 mg after 50.
   Caffeine 400 mg and omega-3 5 g (EPA + DHA): US FDA. */
const CC_TOP = { vitd: [100, 'mcg', 40], vita: [3000, 'mcg', 10 / 3], vite: [1000, 'mg', 1.1], vitc: [2000, 'mg'], niacin: [35, 'mg'], b6: [100, 'mg'], folate: [1000, 'mcg'], choline: [3500, 'mg'], calcium: [2500, 'mg'], copper: [10, 'mg'], iodine: [1100, 'mcg'],
  iron: [45, 'mg', 0, 2], magnesium: [350, 'mg'], manganese: [11, 'mg'], boron: [20, 'mg'], selenium: [400, 'mcg'], zinc: [40, 'mg'], caffeine: [400, 'mg', 0, 1.5], omega3: [5, 'g'], algaeoil: [5, 'g'] };
/* in the guide, but never part of a coach's plan: hormones and look-alikes, medicines in all but name, and ones that are restricted in the Gulf */
const CC_LEFT = new Set(['dhea', 'ecdysterone', 'turkesterone', 'fadogia', 'tribulus', 'yohimbine', 'cbd', 'kava', 'stjohns', 'redyeast', 'huperzine', 'nattokinase']);
const CC_DEF = { creatine: [5, 'g'], whey: [30, 'g'], plantprot: [30, 'g'], casein: [30, 'g'], vitd: [2000, 'IU'], omega3: [2, 'g'], magnesium: [300, 'mg'], caffeine: [200, 'mg'], electrolytes: [1, 'serving'], multi: [1, 'serving'], bcomplex: [1, 'capsule'], probiotic: [1, 'capsule'] };
/* medicines and hormones have no place in a plan, also not in a note */
const CC_BAN = /steroid|testosterone|trenbolone|nandrolone|dianabol|anavar|oxandrolone|winstrol|stanozolol|clenbuterol|\bsarms?\b|ostarine|ligandrol|\brad-?140|\bmk-?677|\bhgh\b|growth hormone|insulin|\bdnp\b|ephedrine|bpc-?157|tb-?500|peptide|semaglutide|ozempic|wegovy|tirzepatide|mounjaro|retatrutide|metformin|diuretic|ستيرويد|تستوستيرون|هرمون|إنسولين|انسولين|أوزمبك|مونجارو|كلينبوتيرول/i;
const ccSup = (k) => (CC_LEFT.has(k) ? null : SUPP_DB.find((e) => e.id === k) || null);
/* amounts written in the guide's own "typical dose" */
function ccGuide(e) {
  const l = [...e.d.matchAll(/(\d[\d,.]*)(?:\s*[–-]\s*(\d[\d,.]*))?\s*(g|mg|mcg|IU|ml)\b/gi)].map((m) => { const n = (x) => +String(x).replace(/,/g, ''), u = /^iu$/i.test(m[3]) ? 'IU' : m[3].toLowerCase(); return { lo: n(m[1]), hi: n(m[2] || m[1]), u }; }).filter((x) => x.hi > 0);
  return { first: l[0] || null, top: Math.max(0, ...l.filter((x) => CC_MCG[x.u]).map((x) => x.hi * CC_MCG[x.u])) };
}
function ccStart(e) { const d = CC_DEF[e.id]; if (d) return { a: d[0], u: d[1] }; const g = ccGuide(e).first; return g ? { a: g.lo, u: g.u } : { a: 1, u: /capsule/i.test(e.d) ? 'capsule' : /scoop/i.test(e.d) ? 'scoop' : 'serving' }; }
const ccNum = (n) => (Math.round(n * 100) / 100).toLocaleString('en-US');
function ccAmt(a, u) { const w = CC_UNITS[u] || CC_UNITS.serving, en = ['capsule', 'scoop', 'serving'].includes(u) && +a !== 1 ? w[0] + 's' : w[0]; return `${ccNum(+a)} ${LA(en, w[1])}`; }
/* level 2 is refused, 1 is a warning */
function ccDose(x, a) {
  const e = ccSup(x.k), T0 = CC_TOP[x.k], n = (+x.a || 0) * Math.max(1, (x.s || []).length); if (!e) return null;
  if (T0) {
    const top = x.k === 'calcium' && +a.age > 50 ? 2000 : T0[0], got = x.u === 'IU' ? (T0[2] ? n / T0[2] : null) : CC_MCG[x.u] ? n * CC_MCG[x.u] / CC_MCG[T0[1]] : null; if (got == null) return null;
    if (got > top * 1.0001) { const lim = x.u === 'IU' ? ccAmt(Math.round(top * T0[2]), 'IU') : ccAmt(top * CC_MCG[T0[1]] / CC_MCG[x.u], x.u); return { lv: got > top * (T0[3] || 3) * 1.0001 ? 2 : 1, t: LA(`Above the adult limit of ${lim} a day`, `فوق حد البالغين: ${lim} يوميًا`) }; }
    return null;
  }
  const top = ccGuide(e).top, got = CC_MCG[x.u] ? n * CC_MCG[x.u] : 0;
  if (top && got > top * 2) return { lv: got > top * 5 ? 2 : 1, t: LA('Well above the usual dose', 'أعلى بكثير من الجرعة المعتادة') };
  return null;
}
/* what stands in the way of a supplement for this person. mine: also use the supplement answers that never leave the client's phone */
function ccSuppIssue(x, a, mine) {
  const e = ccSup(x.k), H = a.health || [];
  if (!e) return { lv: 2, t: LA('Not something IRON puts in a plan', 'ليس مما يضعه IRON في خطة') };
  if (inMinor(a)) return { lv: 2, t: LA('Supplement plans are for adults', 'خطط المكمّلات للبالغين فقط') };
  if (CC_BAN.test(x.note || '')) return { lv: 2, t: LA('No medicines or hormones in a plan', 'لا أدوية ولا هرمونات في الخطة') };
  const d = ccDose(x, a); if (d && d.lv === 2) return d;
  if (H.includes('preg') && !SQ_PREG_OK.includes(x.k)) return { lv: 1, t: LA('Pregnancy: ask a doctor first', 'الحمل: استشارة الطبيب أولًا') };
  if (mine && S.suppQ) { const b = sqBlockedBy(x.k, S.suppQ); if (b.length) return { lv: 1, t: LA(`Ask your doctor first: ${b.map((q) => sqLabel[q] || q).join(', ')}`, 'اسأل طبيبك أولًا بسبب إجاباتك الصحية') }; }
  if ((H.includes('meds') || H.includes('heart') || H.includes('bp')) && [...SQ_BLOCK.bpmeds, ...SQ_BLOCK.thinners, ...SQ_BLOCK.caff].includes(x.k)) return { lv: 1, t: LA('Health check: ask a doctor first', 'الفحص الصحي: استشارة الطبيب أولًا') };
  if (x.k === 'iron') return d || { lv: 1, t: LA('Only after a blood test shows low iron', 'فقط بعد تحليل دم يُظهر نقص الحديد') };
  return d;
}

/* =========================== RECOVERY SESSIONS =========================== */
/* min: [least, most, start, step] minutes; c: °C the same way; r: rounds.
   Sauna up to 20 min: Harvard Health and Cleveland Clinic. Hot water up to 40 °C. Cold water never under 4 °C and never over 5 min: Cleveland Clinic (all read Dec 31 2026). */
const ccSvg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const CC_REC = {
  sauna: { n: ['Sauna', 'ساونا'], g: 'heat', min: [5, 20, 15, 5], c: [60, 90, 80, 5], i: '<path d="M12 21c4 0 6.5-2.6 6.5-6.2 0-3.3-2.2-4.9-3.2-7.3-.6-1.5-.4-3-.3-4.5-3.5 1.3-5.5 4-5.5 7-.9-.5-1.5-1.5-1.6-2.7C6.3 9 5.5 11.4 5.5 14.3 5.5 18.2 8 21 12 21z"/>' },
  steam: { n: ['Steam room', 'غرفة بخار'], g: 'heat', min: [5, 15, 10, 5], i: '<path d="M7 20c-2-2.5 2-4.5 0-7s2-4.5 0-7M12 20c-2-2.5 2-4.5 0-7s2-4.5 0-7M17 20c-2-2.5 2-4.5 0-7s2-4.5 0-7"/>' },
  bath: { n: ['Hot bath', 'حمام ساخن'], g: 'heat', min: [5, 20, 15, 5], c: [36, 40, 39, 1], i: '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"/>' },
  plunge: { n: ['Cold plunge', 'غطس بارد'], g: 'cold', min: [1, 5, 2, 1], c: [4, 15, 12, 1], i: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>' },
  shower: { n: ['Cold shower', 'دش بارد'], g: 'cold', min: [1, 5, 2, 1], i: '<path d="M4 21V7a4 4 0 0 1 8 0M7.5 10.5a4.5 4.5 0 0 1 9 0zM9 14v2M12 14v4M15 14v2"/>' },
  contrast: { n: ['Hot and cold', 'ساخن وبارد'], g: 'both', min: [1, 5, 3, 1], r: [1, 4, 3], i: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M15 9h3M15 13h4M15 17h1"/>' },
  massage: { n: ['Massage', 'مساج'], g: 'body', min: [10, 90, 45, 5], i: '<path d="M4 18c3 0 4-1.5 6-1.5h5a1.8 1.8 0 0 0 0-3.5h-4M4 12.5c2-1.5 3.5-2.5 5.5-2.5 1.5 0 2.5.5 3.5 1.5M15 16l4.5-3a1.6 1.6 0 0 1 2 2.5L16 20H4M9 6.5h.01M13 5h.01M17 7h.01"/>' },
  foam: { n: ['Foam rolling', 'فوم رولر'], g: 'body', min: [5, 30, 10, 5], i: '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M8 8c-1.5 2.5-1.5 5.5 0 8M13 8v8M17 9v6"/>' },
  boots: { n: ['Compression boots', 'أحذية ضغط'], g: 'body', min: [10, 45, 20, 5], i: '<path d="M8 3h7v11l5 3v4H8zM8 7h7M8 11h7M8 15h6"/>' },
  stretch: { n: ['Stretching', 'إطالة'], g: 'body', min: [5, 45, 15, 5], i: '<circle cx="17" cy="5" r="2"/><path d="M4 20l6-4 3-5 5 1 2 4M13 11L8 9 5 12M10 16l5 4"/>' },
  walk: { n: ['Easy walk', 'مشي خفيف'], g: 'easy', min: [10, 60, 25, 5], i: '<circle cx="13" cy="4.5" r="2"/><path d="M9 21l2.5-6-2-3 1-4.5L14 9l3 2M11.5 15l3 2 .5 4M10.5 7.5L7 10v3"/>' },
  swim: { n: ['Easy swim', 'سباحة خفيفة'], g: 'easy', min: [10, 45, 20, 5], i: '<path d="M2 19c1.7 0 1.7-1.2 3.3-1.2S7 19 8.7 19s1.7-1.2 3.3-1.2S13.7 19 15.3 19s1.7-1.2 3.4-1.2S20.3 19 22 19M6 14l5-4-3-3 5-2 5 8"/><circle cx="19" cy="9" r="1.8"/>' },
  yoga: { n: ['Yoga', 'يوغا'], g: 'easy', min: [10, 60, 20, 5], i: '<circle cx="12" cy="5" r="2"/><path d="M12 9v5M12 10c-2 1-4 3-6 5M12 10c2 1 4 3 6 5M4 20c3 0 5-1 8-4 3 3 5 4 8 4M8 20h8"/>' },
  breath: { n: ['Breathing', 'تمارين تنفس'], g: 'easy', min: [3, 20, 5, 1], i: '<path d="M3 9h10a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2.5 2.5 0 1 1-2.5 2.5"/>' },
  nap: { n: ['Nap', 'قيلولة'], g: 'easy', min: [10, 30, 20, 5], i: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5zM15 4h5l-5 5h5"/>' },
};
const CC_GRP = { heat: ['Heat', 'حرارة', '#FF6A13'], cold: ['Cold', 'برودة', '#00A3FF'], both: ['Hot and cold', 'ساخن وبارد', '#7B4DFF'], body: ['Body', 'الجسم', '#00B39A'], easy: ['Easy', 'خفيف', '#12B76A'] };
const ccRec = (k) => (Object.hasOwn(CC_REC, k) ? CC_REC[k] : null);
const ccRecN = (k) => LA(...ccRec(k).n), ccRecCol = (k) => CC_GRP[ccRec(k).g][2], ccRecIc = (k) => ccSvg(ccRec(k).i);
const ccRisky = (k) => ['heat', 'cold', 'both'].includes(ccRec(k).g);
const CC_WHEN = [['', ['Any time', 'أي وقت']], ['am', ['Morning', 'الصباح']], ['after', ['After training', 'بعد التمرين']], ['pm', ['Evening', 'المساء']]];
const ccMin = (n) => LA(`${n} min`, `${n} د`);
function ccRecTxt(x) { const k = ccRec(x.k); return [k.r ? LA(`${x.r} × ${x.min} min hot, 1 min cold`, `${x.r} × ${x.min} د ساخن، 1 د بارد`) : ccMin(x.min), k.c && x.c ? `${x.c} ${LA('°C', '°م')}` : '', x.w ? LA(...CC_WHEN.find((q) => q[0] === x.w)[1]) : ''].filter(Boolean).join(' · '); }
const ccSafe = (k) => ({ heat: LA('Drink water, no alcohol. Leave if you feel unwell.', 'اشرب الماء وتجنب الكحول. اخرج إن شعرت بتوعك.'), cold: LA('Never alone. Get out if you feel dizzy or numb.', 'لا تكن وحدك. اخرج إن شعرت بدوخة أو خدر.'), both: LA('Never alone, no alcohol. Stop if you feel unwell.', 'لا تكن وحدك وتجنب الكحول. توقف إن شعرت بتوعك.') })[ccRec(k).g] || '';
function ccRecIssue(x, a) {
  const k = ccRec(x.k), H = a.health || []; if (!k) return { lv: 2, t: LA('Unknown session', 'جلسة غير معروفة') };
  if (CC_BAN.test(x.note || '')) return { lv: 2, t: LA('No medicines or hormones in a plan', 'لا أدوية ولا هرمونات في الخطة') };
  if (!ccRisky(x.k)) return null;
  if (inMinor(a)) return { lv: 2, t: LA('Heat and cold are for adults', 'الحرارة والبرودة للبالغين فقط') };
  if (H.includes('preg')) return { lv: 2, t: LA('Not during pregnancy', 'ليس أثناء الحمل') };
  if (H.length) return a.cleared ? { lv: 1, t: LA('Health check: ask a doctor about heat and cold', 'الفحص الصحي: استشارة الطبيب حول الحرارة والبرودة') } : { lv: 2, t: LA('Health check not cleared by a doctor', 'الفحص الصحي لم يسمح به طبيب') };
  if (+a.age >= 65) return { lv: 1, t: LA('Over 65: ask a doctor first', 'فوق 65: استشارة الطبيب أولًا') };
  return null;
}

/* =========================== FOODS =========================== */
const ccFd = (n) => FOOD_DB.find((f) => f.name === n);
function ccFood(x) {
  if (!Array.isArray(x)) return null; const n = String(x[0] || '').trim().slice(0, 60), g = Math.round(ccClamp(x[1], 1, 1500, 100)); if (!n) return null;
  if (ccFd(n)) return [n, g];
  if (!Array.isArray(x[2])) return null; const v = [0, 1, 2, 3].map((i) => Math.round(ccClamp(x[2][i], 0, i ? (x[3] ? 300 : 100) : (x[3] ? 3000 : 900), 0) * 10) / 10);
  return x[3] ? [n, g, v, 1] : [n, g, v];
}
function ccMac(x) { const f = ccFd(x[0]), p = f ? f.per100 : { kcal: x[2][0], p: x[2][1], c: x[2][2], f: x[2][3] }; return scaled({ per100: p }, x[1]); }
const ccQty = (x) => (x[3] ? LA(`${ccNum(x[1] / 100)} portion${x[1] === 100 ? '' : 's'}`, `${ccNum(x[1] / 100)} حصة`) : `${x[1]} ${LA('g', 'غ')}`);
const ccSum = (l) => l.map(ccMac).reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p, cb: a.cb + x.cb, f: a.f + x.f }), { kcal: 0, p: 0, cb: 0, f: 0 });
const ccMealN = (x) => x.n || LA({ b: 'Breakfast', l: 'Lunch', d: 'Dinner', s: 'Snack' }[x.m], { b: 'الفطور', l: 'الغداء', d: 'العشاء', s: 'وجبة خفيفة' }[x.m]);
function ccMenu(l) {
  return (Array.isArray(l) ? l : []).slice(0, 8).map((x) => { if (!x || typeof x !== 'object') return null; const o = (Array.isArray(x.o) ? x.o : []).slice(0, 3).map((op) => (Array.isArray(op) ? op : []).slice(0, 12).map(ccFood).filter(Boolean)).filter((op) => op.length);
    return o.length ? { m: ['b', 'l', 'd', 's'].includes(x.m) ? x.m : 's', n: String(x.n || '').trim().slice(0, 24), t: ccT(x.t), on: ccOn(x.on), note: String(x.note || '').trim().slice(0, 160), o } : null; }).filter(Boolean);
}
const ccDayTot = (menu, training) => menu.filter((x) => ccOnDay(x.on, training)).map((x) => ccSum(x.o[Math.min(x.pick || 0, x.o.length - 1)] || [])).reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p, cb: a.cb + x.cb, f: a.f + x.f }), { kcal: 0, p: 0, cb: 0, f: 0 });
/* the same meals in the older form, for a client whose IRON doesn't know menus yet: only when all four meals are there */
function ccOldMeals(menu) { const o = {}; menu.forEach((x) => { const l = x.o.map((op) => op.filter((f) => f.length === 2)).filter((op) => op.length); if (l.length) o[x.m] = (o[x.m] || []).concat(l).slice(0, 3); }); return Object.keys(o).length === 4 ? o : null; }

/* =========================== CHECKING WHAT ARRIVES =========================== */
function ccSuppsIn(l) {
  const seen = new Set();
  return (Array.isArray(l) ? l : []).slice(0, 12).map((x) => { if (!x || !ccSup(x.k) || seen.has(x.k)) return null; seen.add(x.k); const s = [...new Set((Array.isArray(x.s) ? x.s : []).filter((q) => SLOTS.includes(q)))]; const a = ccClamp(x.a, 0.01, 1e5, 0); if (!a) return null;
    return { k: x.k, a: Math.round(a * 100) / 100, u: Object.hasOwn(CC_UNITS, x.u) ? x.u : 'serving', s: s.length ? SLOTS.filter((q) => s.includes(q)) : [ccSup(x.k).s], t: s.length > 1 ? '' : ccT(x.t), on: ccOn(x.on), note: String(x.note || '').trim().slice(0, 90) }; }).filter(Boolean);
}
function ccRecIn(l) {
  return (Array.isArray(l) ? l : []).slice(0, 8).map((x) => { const k = x && ccRec(x.k); if (!k) return null; const d = [...new Set((Array.isArray(x.d) ? x.d : []).map(Number).filter((i) => i >= 0 && i < 7 && i % 1 === 0))].sort(); if (!d.length) return null;
    return Object.assign({ k: x.k, min: Math.round(ccClamp(x.min, k.min[0], k.min[1], k.min[2])), d, w: ['am', 'after', 'pm'].includes(x.w) ? x.w : '', note: String(x.note || '').trim().slice(0, 120) }, k.c ? { c: Math.round(ccClamp(x.c, k.c[0], k.c[1], k.c[2])) } : {}, k.r ? { r: Math.round(ccClamp(x.r, k.r[0], k.r[1], k.r[2])) } : {}); }).filter(Boolean);
}

/* =========================== THE CLIENT'S SIDE =========================== */
if (typeof SYNC_DICTS === 'object' && !SYNC_DICTS.includes('recLog')) SYNC_DICTS.push('recLog');
const ccMyAns = () => inFill(Object.assign({}, (S.prof && S.prof.ans) || {}));
/* true when a plan has the same training as the one in use: then only food, supplements and recovery change and the weeks go on */
function ccSig(P) { const co = P.co || {}, ord = (o) => (Array.isArray(o) ? o.map(ord) : o && typeof o === 'object' ? Object.keys(o).sort().reduce((a, k) => { a[k] = ord(o[k]); return a; }, {}) : o); const s = JSON.stringify(ord({ t: P.tpls, m: P.map, w: co.weeks, p: co.prog, d: co.deload, a: co.auto ? 1 : 0 })); let h = 5381, q = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = (h * 33 ^ c) >>> 0; q = (q * 31 + c) >>> 0; } return s.length + '.' + h.toString(36) + '.' + q.toString(36); }
function ccSameTraining(P) {
  const pl = S.prof && S.prof.src === 'coach' && S.prof.plan; if (!pl || !pl.co || todayS() > S.end) return false; if (pl.sig) return pl.sig === ccSig(P);
  const un = (k) => String(k).replace(/^c[a-z0-9]+_/, ''), t = {}, m = {}; Object.keys(pl.tpls || {}).forEach((k) => { t[un(k)] = pl.tpls[k]; }); for (let i = 0; i < 7; i++) m[i] = un(S.map[i]);
  return ccSig({ tpls: t, map: m, co: pl.co }) === ccSig(P);
}
/* the client's yes or no to each item. What carries a warning starts off, what isn't allowed can't be turned on */
function ccPicks(q) {
  if (UI.ccp && UI.ccp.v === q.v) return UI.ccp; const a = ccMyAns(), on = (i) => (i ? 0 : 1);
  return (UI.ccp = { v: q.v, s: q.supps.map((x) => on(ccSuppIssue(x, a, 1))), r: q.recov.map((x) => on(ccRecIssue(x, a))), sh: 0 });
}
function ccTake(q) { const a = ccMyAns(), p = ccPicks(q), ok = (i) => !i || i.lv < 2; return { supps: q.supps.filter((x, i) => p.s[i] && ok(ccSuppIssue(x, a, 1))), recov: q.recov.filter((x, i) => p.r[i] && ok(ccRecIssue(x, a))), sh: p.sh }; }
function ccPreview(q) {
  const a = ccMyAns(), p = ccPicks(q), L = S.coachLink, n = q.nplan, menu = (n && n.mode === 'meals' && n.menu) || [], days = (x) => x.d.map((i) => LA(BX_DAY[i][0], BX_DAY[i][1])).join(LA(', ', '، '));
  const row = (kind, i, on, name, sub, iss) => { const no = iss && iss.lv === 2; return `<button class="obopt tgl ${on && !no ? 'on' : ''}" role="switch" aria-checked="${!!on && !no}" ${no ? 'disabled' : ''} data-a="ccpick" data-f="${kind}" data-v="${i}"><b>${name}</b><span><span data-raw>${esc(sub)}</span>${iss ? `<small class="ccwarn" data-raw>${esc(iss.t)}</small>` : ''}</span></button>`; };
  let h = '';
  if (menu.length) h += `<h5 class="srh" data-raw>${esc(LA('Meals', 'الوجبات'))}</h5>${menu.map((x) => `<details class="cxsess" style="--c:#12B76A"><summary><i aria-hidden="true"></i><span data-raw><b>${esc(ccMealN(x))}</b><small class="num">${esc([ccTime(x.t), `${ccSum(x.o[0]).kcal} ${LA('kcal', 'سعرة')}`, x.on ? ccOnTxt(x.on) : '', x.o.length > 1 ? LA(`${x.o.length} options`, `${x.o.length} خيارات`) : ''].filter(Boolean).join(' · '))}</small></span><span class="chev">${CHEV}</span></summary><ul>${x.o[0].map((f) => `<li><span>${esc(f[0])}</span><b class="num" data-raw>${esc(ccQty(f))}</b></li>`).join('')}</ul></details>`).join('')}`;
  if (q.supps.length) h += `<h5 class="srh" data-raw>${esc(LA('Supplements', 'المكمّلات'))}</h5>${q.supps.map((x, i) => row('s', i, p.s[i], esc(ccSup(x.k).n), ccSuppTxt(x), ccSuppIssue(x, a, 1))).join('')}`;
  if (q.recov.length) h += `<h5 class="srh" data-raw>${esc(LA('Recovery', 'التعافي'))}</h5>${q.recov.map((x, i) => row('r', i, p.r[i], `<bdi data-raw>${esc(ccRecN(x.k))}</bdi>`, `${days(x)} · ${ccRecTxt(x)}`, ccRecIssue(x, a))).join('')}`;
  if (h && (q.supps.length || q.recov.length)) { h += `<p class="muted u-fs-13 u-m-8-0-0" data-raw>${esc(LA('From your coach, not medical advice. Ask a doctor first if you take medicine or have a health condition.', 'من مدربك وليست نصيحة طبية. اسأل طبيبًا أولًا إذا كنت تتناول أدوية أو لديك حالة صحية.'))}</p>`; if (L && L.share && (L.share.supps == null || L.share.recov == null)) h += tgl(esc(LA('Show my coach what I take and do', 'أظهر لمدربي ما آخذه وما أفعله')), p.sh, 'data-a="ccpick" data-f="sh"'); }
  return h;
}
const ccSuppTxt = (x) => [ccAmt(x.a, x.u), x.s.map((q) => trText(q)).join(' + '), ccTime(x.t), x.on ? ccOnTxt(x.on) : '', x.note].filter(Boolean).join(' · ');
/* the coach's list takes the place of the coach's list before it, and of the client's own entry for the same supplement, so nothing is taken twice.
   An entry that stays keeps its id, and with it every day already ticked */
function ccPutSupps(list) {
  const old = S.supps || [], key = (s) => s.k || (suppInfo(s.n) || {}).id, want = new Set(list.map((x) => x.k)), used = new Set(), t = todayS(), out = [];
  list.forEach((x, n) => x.s.forEach((sl, j) => { const same = old.filter((s) => key(s) === x.k && !used.has(s.id)), prev = same.find((s) => s.slot === sl) || (j === 0 ? same[0] : null); if (prev) used.add(prev.id);
    out.push(Object.assign({ id: prev ? prev.id : 'cs' + Date.now().toString(36) + n + j, k: x.k, n: ccSup(x.k).n, d: ccAmtEn(x.a, x.u), slot: sl, note: x.note, c: (prev && prev.c) || HAB_COLORS[(n + 2) % HAB_COLORS.length], from: 'coach', t: x.t, on: x.on }, prev ? (prev.since ? { since: prev.since } : {}) : { since: t })); }));
  S.supps = old.filter((s) => s.from !== 'coach' && !want.has(key(s))).concat(out);
}
/* stored in English, like the rest of the supplement list; the page translates it */
const ccAmtEn = (a, u) => `${ccNum(+a)} ${CC_UNITS[u][0]}${['capsule', 'scoop', 'serving'].includes(u) && +a !== 1 ? 's' : ''}`;
AR_PART.push([/^([\d,.]+) (g|mg|mcg|IU|ml|capsule|scoop|serving)s?$/, (m, n, u) => `${n} ${CC_UNITS[u][1]}`]);
/* sessions that end keep their days: they stop yesterday instead of vanishing */
function ccPutRec(list) {
  rcMakeRoom(list); const t = todayS(), y = addD(t, -1), mine = (S.recov || []).filter((x) => rcMine(x) && (!x.to || x.to >= addD(t, -400))), old = (S.recov || []).filter((x) => !rcMine(x) && (!x.to || x.to >= addD(t, -60))), live = old.filter((x) => !x.to), used = new Set(), out = [];
  list.forEach((x, n) => { const prev = live.find((o) => o.k === x.k && !used.has(o.id)), done = prev && ccRecDone(prev.id, t); if (prev && JSON.stringify([prev.min, prev.c, prev.r, prev.d, prev.w, prev.note]) === JSON.stringify([x.min, x.c, x.r, x.d, x.w, x.note])) { used.add(prev.id); out.push(prev); return; } out.push(Object.assign({}, x, { id: 'cr' + Date.now().toString(36) + n, from: 'coach', since: done ? addD(t, 1) : t })); });
  const keep = new Set(out.map((x) => x.id)); live.filter((x) => !keep.has(x.id)).forEach((x) => { x.to = ccRecDone(x.id, t) ? t : y; });
  S.recov = old.filter((x) => !keep.has(x.id) && x.to >= x.since).concat(out, mine);
}
const ccRecDone = (id, d) => !!(((S.recLog || {})[d] || {})[id]);
const ccRecFor = (d) => (S.recov || []).filter((x) => ccRec(x.k) && x.d.includes(dow(d)) && d >= x.since && (!x.to || d <= x.to) && !(x.skip || []).includes(d));
function ccRecTick(id, d, on) { S.recLog = S.recLog || {}; const m = S.recLog[d] = S.recLog[d] || {}; if (on == null ? m[id] : !on) delete m[id]; else m[id] = 1; if (!Object.keys(m).length) delete S.recLog[d]; }
/* Train: the day's recovery sessions, after the workout */
function ccRecCards(d) {
  const l = ccRecFor(d); if (!l.length) return ''; const ok = d <= todayS();
  return `<div class="sec"><div class="sechead" style="--c:#00B39A"><span class="sq">${ccSvg('<path d="M12 21s-8-4.7-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.3-8 11-8 11z"/>')}</span><h3 class="disp" data-raw>${esc(LA('Recovery', 'التعافي'))}</h3><span class="cnt num">${l.filter((x) => ccRecDone(x.id, d)).length}/${l.length}</span></div></div>${l.map((x) => { const on = ccRecDone(x.id, d), s = ccSafe(x.k);
    return `<div class="actcard ccrec ${on ? 'done' : ''}" style="--c:${ccRecCol(x.k)}"><div class="acthead"><i class="ccic" aria-hidden="true">${ccRecIc(x.k)}</i><div data-raw><b>${esc(ccRecN(x.k))}</b><span class="muted num">${esc(ccRecTxt(x))}</span>${rcMine(x) ? '' : `<small class="rccoach">${esc(LA('Coach', 'المدرب'))}</small>`}</div>${ok ? `<button class="tick ${on ? 'on' : ''}" data-a="ccrec" data-k="${x.id}" data-d="${d}" aria-label="${esc(LA('Mark done: ', 'تم: ') + ccRecN(x.k))}">${IC.check}</button>` : ''}</div>
    ${x.note ? `<div class="cocue" data-raw><span>${esc(x.note)}</span></div>` : ''}${s && !on ? `<p class="ccsafe" data-raw>${esc(s)}</p>` : ''}
    ${on ? '' : `<div class="ccgos" data-raw>${ok ? `<button class="mini play ccgo" data-a="cctimer" data-k="${x.id}" data-d="${d}">${IC.play}<span>${esc(LA('Start timer', 'ابدأ المؤقت'))}</span></button>` : ''}${rcMine(x) ? `<button class="mini" data-a="rcedit" data-k="${x.id}" data-d="${d}" aria-label="${esc(LA('Edit ', 'عدّل ') + ccRecN(x.k))}">${IC.pen}</button>` : ''}<button class="mini" data-a="rcout" data-k="${x.id}" data-d="${d}" aria-label="${esc(LA('Remove ', 'أزل ') + ccRecN(x.k))}">✕</button></div>`}</div>`; }).join('')}`;
}
function ccTimer(id, d) {
  const x = (S.recov || []).find((q) => q.id === id); if (!x) return; const c = ccRecCol(x.k), ph = []; if (ccRec(x.k).r) for (let i = 0; i < x.r; i++) ph.push({ l: LA('Hot', 'ساخن'), s: x.min * 60, c: CC_GRP.heat[2] }, { l: LA('Cold', 'بارد'), s: 60, c: CC_GRP.cold[2] }); else ph.push({ l: ccMin(x.min), s: x.min * 60, c });
  startTimer(ccRecN(x.k), ph, () => { ccRecTick(id, d, 1); save(); rerender(); });
}
/* Home: chips on the session card and lines in Today's checks */
const ccRecChips = (d) => ccRecFor(d).map((x) => `<span class="hg-act" data-raw>${ccRecDone(x.id, d) ? IC.check : '+'} ${esc(ccRecN(x.k))}${ccRec(x.k).r ? '' : ' · ' + ccMin(x.min)}</span>`).join('');
const ccRecItems = (d) => { const l = ccRecFor(d); return l.length ? `<div class="hg-list">${l.map((x) => { const on = ccRecDone(x.id, d); return `<button class="hg-item ${on ? 'on' : ''}" data-a="ccrec" data-k="${x.id}" data-d="${d}" aria-pressed="${on}" data-raw><i>${on ? IC.check : ''}</i><span><b>${esc(ccRecN(x.k))}</b> <em>${esc(ccRecTxt(x))}</em></span><small aria-hidden="true"></small></button>`; }).join('')}</div>` : ''; };

/* ---------- meals on the Nutrition page ---------- */
const ccMyMenu = () => { const n = S.nplan; return n && n.src === 'coach' && n.mode === 'meals' && Array.isArray(n.menu) && n.menu.length ? n.menu : null; };
const ccTraining = (d) => !!isTraining(tplOf(d));
const ccMealLogged = (d, i) => ((S.food || {})[d] || []).some((f) => f.cm === i);
function ccMealBox(d, m) {
  const menu = ccMyMenu(); if (!menu) return '';
  return menu.map((x, i) => [x, i]).filter(([x]) => x.m === m && ccOnDay(x.on, ccTraining(d))).map(([x, i]) => { const op = x.o[Math.min(x.pick || 0, x.o.length - 1)], s = ccSum(op); if (ccMealLogged(d, i)) return '';
    return `<div class="ccmeal"><div class="ccmh" data-raw><span><b>${esc(x.n || LA('Your coach', 'مدربك'))}</b><small class="num">${esc([ccTime(x.t), `${s.kcal} ${LA('kcal', 'سعرة')}`, `${Math.round(s.p)} ${LA('g protein', 'غ بروتين')}`].filter(Boolean).join(' · '))}</small></span><button class="mini p" data-a="ccmeal" data-v="${i}">${esc(LA('Log', 'سجّل'))}</button></div>
    ${x.o.length > 1 ? `<div class="ccopt" role="radiogroup" data-raw>${x.o.map((_, j) => `<button role="radio" aria-checked="${j === (x.pick || 0)}" class="${j === (x.pick || 0) ? 'on' : ''}" data-a="ccopt" data-k="${i}" data-v="${j}">${esc(LA(`Option ${j + 1}`, `خيار ${j + 1}`))}</button>`).join('')}</div>` : ''}
    <ul>${op.map((f) => `<li><span>${esc(f[0])}</span><b class="num" data-raw>${esc(ccQty(f))}</b></li>`).join('')}</ul>${x.note ? `<p data-raw>${esc(x.note)}</p>` : ''}</div>`; }).join('');
}
function ccLogMeal(d, i) { const x = (ccMyMenu() || [])[i]; if (!x) return; x.o[Math.min(x.pick || 0, x.o.length - 1)].forEach((f) => { const m = ccMac(f); foodLog(d, { n: f[0], g: f[3] ? null : f[1], c: m.kcal, p: m.p, cb: m.cb, f: m.f, meal: x.m, src: 'coach', cm: i }); }); }
const ccLogDay = (d, m) => (ccMyMenu() || []).forEach((x, i) => { if ((!m || x.m === m) && ccOnDay(x.on, ccTraining(d)) && !ccMealLogged(d, i)) ccLogMeal(d, i); });
/* the Plan button on Nutrition: the coach's day in place of IRON's generated one */
function ccDayPlan(d) {
  const menu = ccMyMenu(); if (!menu) return null; const plan = []; MEALS.forEach(([m]) => { const items = menu.filter((x) => x.m === m && ccOnDay(x.on, ccTraining(d))).flatMap((x) => x.o[Math.min(x.pick || 0, x.o.length - 1)].map((f) => Object.assign({ n: f[0], g: f[3] ? null : f[1] }, ccMac(f)))); if (items.length) plan.push({ m, items }); });
  if (!plan.length) return null; const tot = plan.flatMap((x) => x.items).reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p, cb: a.cb + x.cb, f: a.f + x.f }), { kcal: 0, p: 0, cb: 0, f: 0 }); return { plan, tot, tg: nutMacros(d), own: 1 };
}

/* ---------- My coach: what else is in the plan ---------- */
function ccMineCard() {
  const menu = ccMyMenu(), s = new Set((S.supps || []).filter((x) => x.from === 'coach').map((x) => x.k)).size, r = (S.recov || []).filter((x) => !x.to && !rcMine(x)).reduce((a, x) => a + x.d.length, 0), l = [];
  if (menu) l.push(['data-a="tab" data-v="food"', '#12B76A', LA('Meals', 'الوجبات'), LA(`${menu.length} planned`, `${menu.length} مخططة`)]);
  if (s) l.push(['data-a="tab" data-v="supps"', 'var(--cardio)', LA('Supplements', 'المكمّلات'), String(s)]);
  if (r) l.push(['data-a="tab" data-v="train"', '#00B39A', LA('Recovery', 'التعافي'), LA(`${r} a week`, `${r} أسبوعيًا`)]);
  return l.length ? `<div class="card"><h4 class="disp" data-raw>${esc(LA('Also from your coach', 'أيضًا من مدربك'))}</h4>${l.map(([a, c, t, n]) => `<button class="cxrow" style="--c:${c}" ${a} data-raw><i aria-hidden="true"></i><span><b>${esc(t)}</b></span><em>${esc(n)} ›</em></button>`).join('')}</div>` : '';
}
/* what goes to the coach, for the days they may see. Today counts once it is done */
function ccShare(sh, days) {
  const t = todayS(), cnt = (l, due, done) => { const q = l.filter((d) => due(d) && (d < t || done(d))); return { done: q.filter(done).length, of: q.length }; };
  return { care: 1, sup: sh.supps ? (S.supps || []).slice(0, 30).map((s) => Object.assign({ n: s.n, d: s.d || '', s: s.slot || '', k: s.k || '', c: s.from === 'coach' ? 1 : 0 }, cnt(days, (d) => suppOn(s, d), (d) => sTaken(s.id, d)))) : null,
    /* one line for each kind, the coach's and the client's own apart */
    rcv: sh.recov ? Object.values((S.recov || []).filter((x) => ccRec(x.k)).reduce((m, x) => { const own = rcMine(x) ? 1 : 0, k = x.k + own, n = cnt(days, (d) => ccRecFor(d).includes(x), (d) => ccRecDone(x.id, d)), o = m[k] = m[k] || { k: x.k, own, on: 0, d: [], done: 0, of: 0 }; if (!x.to) { o.on = 1; o.d = [...new Set(o.d.concat(x.d))].sort(); } o.done += n.done; o.of += n.of; return m; }, {})).filter((x) => x.on || x.of) : null };
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v, k = el.dataset.k, d = el.dataset.d || UI.fday || todayS();
  if (a === 'ccpick' && UI.ccp) { const p = UI.ccp, f = el.dataset.f, pn = document.getElementById('panel'), y = pn.scrollTop; if (f === 'sh') p.sh = p.sh ? 0 : 1; else p[f][+v] = p[f][+v] ? 0 : 1; const open = [...pn.querySelectorAll('details')].map((q) => q.open); cmPlanSheet(); pn.querySelectorAll('details').forEach((q, i) => { q.open = !!open[i]; }); pn.scrollTop = y; }
  else if (a === 'ccrec') { ccRecTick(k, d); save(); rerender(); }
  else if (a === 'cctimer') ccTimer(k, d);
  else if (a === 'ccopt') { const x = (ccMyMenu() || [])[+k]; if (x) { x.pick = +v; save(); rerender(); } }
  else if (a === 'ccmeal') { const i = +v, was = clone((S.food || {})[d] || []); ccLogMeal(d, i); rerender(); toast(LA('Logged', 'سُجلت'), () => { S.food[d] = was; }); }
});
/* everyday words for the foods and supplements people see most; the rest is translated once by the server */
Object.assign(AR, { 'Creatine monohydrate': 'كرياتين أحادي الهيدرات', 'Whey protein': 'بروتين مصل اللبن', 'Casein protein': 'بروتين الكازين', 'Plant protein': 'بروتين نباتي', 'Magnesium': 'مغنيسيوم', 'Omega-3 (fish oil)': 'أوميغا 3 (زيت السمك)', 'Vitamin D3': 'فيتامين د3', 'Vitamin K2 (MK-7)': 'فيتامين ك2', 'Vitamin C': 'فيتامين سي', 'Vitamin B12': 'فيتامين ب12', 'B-complex': 'فيتامين ب المركب', 'Multivitamin': 'فيتامينات متعددة', 'Zinc': 'زنك', 'Iron': 'حديد', 'Calcium': 'كالسيوم', 'Electrolytes': 'أملاح وإلكتروليتات', 'Caffeine': 'كافيين', 'Beta-alanine': 'بيتا ألانين', 'L-Citrulline': 'سيترولين', 'Collagen': 'كولاجين', 'Ashwagandha': 'أشواغاندا', 'Melatonin': 'ميلاتونين', 'Glycine': 'غليسين', 'L-Theanine': 'ثيانين', 'Probiotics': 'بروبيوتيك', 'Psyllium fiber': 'ألياف السيليوم', 'Glutamine': 'غلوتامين', 'Folate (vitamin B9)': 'فولات (فيتامين ب9)',
  'Chicken breast, cooked': 'صدر دجاج مطبوخ', 'Chicken thigh, cooked': 'فخذ دجاج مطبوخ', 'Turkey breast, cooked': 'صدر ديك رومي مطبوخ', 'Lean beef mince 5%, cooked': 'لحم بقري مفروم قليل الدهن', 'Beef steak, cooked': 'ستيك بقري', 'Lamb, cooked': 'لحم غنم مطبوخ', 'Salmon, cooked': 'سلمون مطبوخ', 'White fish (cod), cooked': 'سمك أبيض مطبوخ', 'Tuna, canned in water': 'تونة معلبة بالماء', 'Shrimp, cooked': 'روبيان مطبوخ', 'Egg, whole': 'بيض كامل', 'Egg whites': 'بياض البيض', 'Greek yogurt, 0%': 'زبادي يوناني 0%', 'Greek yogurt, full fat': 'زبادي يوناني كامل الدسم', 'Cottage cheese': 'جبن قريش', 'Milk, semi-skimmed': 'حليب نصف دسم', 'Cheddar cheese': 'جبن شيدر', 'Halloumi': 'حلوم', 'Labneh': 'لبنة', 'Whey protein powder': 'مسحوق بروتين', 'Tofu, firm': 'توفو', 'Lentils, cooked': 'عدس مطبوخ', 'Chickpeas, cooked': 'حمص حب مطبوخ', 'Hummus': 'حمص', 'Falafel': 'فلافل', 'Ful medames': 'فول مدمس', 'White rice, cooked': 'أرز أبيض مطبوخ', 'Brown rice, cooked': 'أرز بني مطبوخ', 'Basmati rice, cooked': 'أرز بسمتي مطبوخ', 'Pasta, cooked': 'معكرونة مطبوخة', 'Oats': 'شوفان', 'Wholemeal bread': 'خبز قمح كامل', 'White bread': 'خبز أبيض', 'Pita / Arabic bread': 'خبز عربي', 'Potato, boiled': 'بطاطس مسلوقة', 'Sweet potato, baked': 'بطاطا حلوة مشوية', 'Quinoa, cooked': 'كينوا مطبوخة', 'Bulgur, cooked': 'برغل مطبوخ', 'Couscous, cooked': 'كسكس مطبوخ', 'Rice cakes': 'كعك الأرز', 'Granola': 'غرانولا', 'Banana': 'موز', 'Apple': 'تفاح', 'Orange': 'برتقال', 'Berries, mixed': 'توت مشكل', 'Dates': 'تمر', 'Grapes': 'عنب', 'Mango': 'مانجو', 'Watermelon': 'بطيخ', 'Broccoli': 'بروكلي', 'Mixed salad': 'سلطة مشكلة', 'Spinach': 'سبانخ', 'Cucumber': 'خيار', 'Tomato': 'طماطم', 'Mixed vegetables, cooked': 'خضار مشكلة مطبوخة', 'Avocado': 'أفوكادو', 'Olive oil': 'زيت زيتون', 'Peanut butter': 'زبدة الفول السوداني', 'Almonds': 'لوز', 'Walnuts': 'جوز', 'Tahini': 'طحينة', 'Dark chocolate 70%': 'شوكولاتة داكنة 70%', 'Protein bar': 'لوح بروتين', 'Honey': 'عسل' });
