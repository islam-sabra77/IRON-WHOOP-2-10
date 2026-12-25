"use strict";
/* =====================================================================
   COACHING UPGRADES
   Ideas from the strength, running, sport and rehab sources in the
   "IRON: coaching methods review" (Dec 2026):
   1. Weekly sets per muscle: count hard sets per muscle each week, aim for
      about 10 to 20, add sets through the build weeks (Pelland 2026, Israetel).
   2. Injury-prevention block: Nordic curls, Copenhagen planks, calf, shin and
      balance work twice a week for runners and sport players (FIFA 11+).
   3. Heart-rate zones in your own beats per minute, and the weekly 80/20 check
      of easy versus hard cardio (Seiler, 80/20 Running).
   4. Sport-aware weeks: lighter legs the day before and the day of a match,
      and an in-season mode with about a third less volume.
   5. The ramp back after an injury lives in 12-injuries.js (injRamps); its set
      and reps-in-reserve changes are applied here.
   rx() in 02 calls coachAdj(); every change it makes is a code in rx.adj that
   27-why.js explains through coachWhy() and coachDayWhy().
   ===================================================================== */

/* ---------- sports and match days ---------- */
const LEG_SPORT_G = ['racket', 'team'], LEG_SPORT_A = ['running', 'trail'];
const LEG_PATS = ['squat', 'hinge', 'lunge', 'quad', 'ham', 'glute', 'power', 'calf'];
const legSport = (a) => { const x = ACTS[a]; return !!x && (LEG_SPORT_G.includes(x.g) || LEG_SPORT_A.includes(a)); };
function matchOf(d) { if (typeof actsFor !== 'function') return null; return actsFor(d).find((x) => legSport(x.a)) || null; }
const matchOn = (d) => !!matchOf(d);
/* runs or plays a leg-heavy sport: from the survey, the cardio choice, a weekly activity or one in the last 30 days */
function playsSport() {
  const k = 'ps:' + todayS(); if (k in PHC) return PHC[k];
  const a = (S.prof && S.prof.ans) || {}, t = todayS(), from = addD(t, -30);
  const r = (a.sports || []).some((s) => ['run', 'foot', 'pad', 'team', 'mart'].includes(s)) || a.cardio === 'run'
    || (S.actRep || []).some((x) => legSport(x.a) && (!x.to || x.to >= t))
    || Object.keys(S.acts || {}).some((d) => d >= from && (S.acts[d] || []).some((x) => legSport(x.a)));
  return (PHC[k] = r);
}

/* ---------- 1. weekly sets per muscle ---------- */
const MV_MUSC = ['chest', 'delts', 'reardelts', 'upperback', 'lats', 'triceps', 'biceps', 'quads', 'glutes', 'hams', 'calves'];
function mvTarget() { const g = goalOf(); return g === 'muscle' ? [10, 20] : g === 'strength' ? [8, 20] : [6, 20]; }
/* hard sets per muscle the plan gives this week at standard sets: a set counts fully for the main muscles, half for helpers.
   null for a short or paused week, so a partial week never looks like too little work. */
function mvBase(ws) {
  const key = 'mv:' + ws; if (key in PHC) return PHC[key];
  const c = {}; MV_MUSC.forEach((m) => { c[m] = 0; });
  const add = (x, n) => { const M = typeof musclesOf === 'function' ? musclesOf(x) : null; if (!M) return; M.p.forEach((m) => { if (m in c) c[m] += n; }); M.s.forEach((m) => { if (m in c) c[m] += n / 2; }); };
  let days = 0;
  for (let i = 0; i < 7; i++) {
    const d = addD(ws, i); if (!inPlan(d) || inPause(d)) continue;
    const t = T[tplOf(d)]; if (!t || !t.blocks) continue;
    const ph = phaseOf(d); if (ph.deload) return (PHC[key] = null);
    days++;
    t.blocks.forEach((b) => b.i.forEach(([id, role]) => { const sc = SCH[ph.s][role]; add(rotated(id, role, d), sc ? sc[0] + (role === 'main' ? ph.mainset : 0) : 2); }));
    prevItems(d, t.blocks).forEach(([id]) => add(id, 2));
  }
  const usual = Object.values(activeMap()).filter((k) => T[k] && T[k].blocks).length;
  return (PHC[key] = days && days >= usual ? c : null);
}
/* what you will actually do this week: every planned set after all of today's adjustments */
function mvWeek(ws) {
  const c = {}; MV_MUSC.forEach((m) => { c[m] = 0; });
  for (let i = 0; i < 7; i++) {
    const d = addD(ws, i); if (!inPlan(d)) continue;
    [...blocksFor(d).flatMap((b) => b.items), ...coreFor(d)].forEach((it) => {
      const M = musclesOf(it.ex); if (!M) return; const n = +it.rx.sets || 0;
      M.p.forEach((m) => { if (m in c) c[m] += n; }); M.s.forEach((m) => { if (m in c) c[m] += n / 2; });
    });
  }
  return c;
}
function muscleWeekCard() {
  const t = todayS(), ws = sunOf(t < S.start ? S.start : t > S.end ? S.end : t), v = mvWeek(ws), [lo, hi] = mvTarget(), top = 26;
  const name = (m) => LA(MUSC_NAME[m], ({ chest: 'الصدر', delts: 'الكتفان', reardelts: 'الكتف الخلفي', upperback: 'أعلى الظهر', lats: 'الظهر العريض', triceps: 'الترايسبس', biceps: 'البايسبس', quads: 'الفخذ الأمامي', glutes: 'الألوية', hams: 'العضلة الخلفية', calves: 'السمانة' })[m]);
  const row = (m) => { const n = Math.round(v[m] * 2) / 2, col = n < lo ? 'var(--warn)' : n > hi ? 'var(--upper)' : 'var(--ok)';
    return `<div class="mvrow2"><span>${esc(name(m))}</span><div class="mvbar"><i class="band" style="left:${lo / top * 100}%;width:${(hi - lo) / top * 100}%"></i><i class="fill" style="width:${Math.min(100, n / top * 100)}%;background:${col}"></i></div><b class="num">${n}</b></div>`; };
  const low = MV_MUSC.filter((m) => v[m] < lo), ph = phaseOf(ws < S.start ? S.start : addD(ws, 1));
  return `<div class="card" id="mvcard">${cardHead('pmv', LA('Weekly sets per muscle', 'المجموعات الأسبوعية لكل عضلة'))}${isCol('pmv') ? '' : `
  <p class="muted u-fs-14 u-m-0-0-8">${esc(LA(`Hard sets each muscle gets this week, as planned today. Muscle growth rises with weekly sets, with most of the benefit between about ${lo} and ${hi}. A set counts fully for the main muscles and half for the helpers.`, `المجموعات الصعبة التي تحصل عليها كل عضلة هذا الأسبوع حسب خطة اليوم. يزداد نمو العضلات مع المجموعات الأسبوعية، ومعظم الفائدة بين ${lo} و${hi} تقريبًا. تُحتسب المجموعة كاملة للعضلات الأساسية ونصفها للمساعدة.`))}</p>
  ${MV_MUSC.map(row).join('')}
  <p class="muted u-fs-13 u-m-8-0-0"><span class="mvkey"></span> ${esc(LA(`Shaded: ${lo} to ${hi} sets.`, `المظلل: من ${lo} إلى ${hi} مجموعة.`))} ${esc(ph.deload ? LA('Deload week: lower on purpose.', 'أسبوع تخفيف: أقل عن قصد.') : low.length ? LA(`Under target: ${low.map(name).join(', ')}. Accessories for these get an extra set, and add a move for them on Train if you want more.`, `أقل من الهدف: ${low.map(name).join('، ')}. تحصل التمارين المساعدة لها على مجموعة إضافية، ويمكنك إضافة تمرين لها من صفحة التمرين إن أردت المزيد.`) : LA('Every muscle is in range this week.', 'كل العضلات ضمن النطاق هذا الأسبوع.'))}</p>`}</div>`;
}

/* ---------- 2. injury-prevention block ---------- */
function prevOn() { const p = prefs().prev || 'auto'; return p === 'off' ? false : p === 'on' ? true : playsSport(); }
/* two training days a week, lower or full-body first, kept off the day of and the day before a match, and apart */
function prevDays(ws) {
  const key = 'pv:' + ws; if (key in PHC) return PHC[key];
  const days = [...Array(7)].map((_, i) => addD(ws, i)).filter((d) => { const t = T[tplOf(d)]; return inPlan(d) && t && t.blocks; });
  const sc = (d) => ({ lower: 0, full: 1, upper: 2 }[T[tplOf(d)].k] ?? 3) + (matchOn(d) || matchOn(addD(d, 1)) ? 5 : 0);
  const by = days.slice().sort((a, b) => sc(a) - sc(b) || (a < b ? -1 : 1)), out = [];
  if (by.length) { out.push(by[0]); const far = by.find((d) => d !== by[0] && Math.abs(diffD(by[0], d)) >= 2) || by.find((d) => d !== by[0]); if (far) out.push(far); }
  return (PHC[key] = out.sort());
}
/* [move, reps or seconds for level 1, for level 2+] */
const PREV_DOSE = { nordic: ['3', '3-5'], copen: [15, 20], slCalf: ['12', '12-15'], slCalfBW: ['12', '15'], slBalance: [30, 40], tibRaise: ['15', '15-20'] };
function prevItems(d, blocks) {
  if (!prevOn()) return [];
  const ds = prevDays(sunOf(d)), i = ds.indexOf(d); if (i < 0) return [];
  const a = (S.prof && S.prof.ans) || {}, eqs = eqList(a.equip || 'gym'), inj = injOn(d), have = new Set(blocks.flatMap((b) => b.i.map((x) => x[0])));
  const ids = ['nordic', 'copen', eqs.includes('db') ? 'slCalf' : 'slCalfBW', i === 0 ? 'slBalance' : 'tibRaise'];
  return ids.filter((id) => { if (!E[id] || have.has(id)) return false; const m = META[id], xm = typeof XM === 'object' ? XM[id] : null, av = (m && m.av) || (xm && xm.av) || [];
    if (av.some((j) => inj.has(j))) return false; const r = typeof injRampHit === 'function' ? injRampHit(id, d) : null; return !(r && r.frac < 0.5); })
    .map((id) => [id, 'pre', 0]);
}
function prevRx(it, d, r0, ex) {
  const dose = PREV_DOSE[ex]; if (!dose) return r0; const L = Math.max(1, +((S.prof && S.prof.ans && S.prof.ans.exp) || 1));
  const v = dose[L >= 2 ? 1 : 0];
  return Object.assign({}, r0, { reps: E[ex].t ? +v : String(v), rir: '2', rest: 45 });
}

/* ---------- 3. heart-rate zones in bpm, and the 80/20 check ---------- */
/* max heart rate: WHOOP's own number first, then 208 − 0.7 × age, then the highest one seen in your workouts */
function hrMax() {
  const b = typeof wbody === 'function' ? wbody() : null; if (b && +b.maxhr > 120) return { m: Math.round(+b.maxhr), src: 'whoop' };
  const age = +((S.prof && S.prof.ans && S.prof.ans.age) || 0); if (age >= 14 && age <= 95) return { m: Math.round(208 - 0.7 * age), src: 'age' };
  const seen = Math.max(0, ...Object.values(S.wwk || {}).map((w) => +w.mhr || 0)); return seen >= 150 ? { m: seen, src: 'seen' } : null;
}
const HR_PCT = [[50, 60], [60, 70], [70, 80], [80, 90], [90, 100]];
function hrZone(n, m) { const [a, b] = HR_PCT[n - 1]; return [Math.round(m * a / 100), Math.round(m * b / 100)]; }
function hrZoneTxt(kind) {
  const h = hrMax(); if (!h) return '';
  const src = { whoop: LA('from WHOOP', 'من WHOOP'), age: LA('estimated from your age', 'مقدّر من عمرك'), seen: LA('the highest in your workouts', 'الأعلى في تمارينك') }[h.src];
  const [z2a, z2b] = hrZone(2, h.m), z4 = hrZone(4, h.m)[0];
  if (kind === 'int') return LA(`Hard parts: ${z4} bpm or higher. Easy parts: let it drop below ${z2b}.`, `الأجزاء الصعبة: ${z4} نبضة في الدقيقة أو أكثر. الأجزاء السهلة: اتركه ينخفض تحت ${z2b}.`);
  return LA(`Zone 2 for you: ${z2a}–${z2b} bpm, 60–70% of your max heart rate of ${h.m} (${src}). You can speak in full sentences.`, `المنطقة 2 لك: ${z2a}–${z2b} نبضة في الدقيقة، أي 60–70% من أقصى نبض لك وهو ${h.m} (${src}). تستطيع التحدث بجمل كاملة.`);
}
/* WHOOP heart-rate zones across cardio and sport workouts: easy = zones 1–2, moderate = 3, hard = 4–5. Lifting and yoga are left out. */
function tidData(from, to) {
  const skip = /weight|lift|strength|yoga|pilates|stretch|meditat/i, r = { e: 0, m: 0, h: 0, n: 0 };
  (typeof wkList === 'function' ? wkList(from, to) : []).forEach((w) => { if (skip.test(String(w.sport || '')) || !w.zones) return; const z = w.zones; r.e += (z[1] || 0) + (z[2] || 0); r.m += z[3] || 0; r.h += (z[4] || 0) + (z[5] || 0); r.n++; });
  ['e', 'm', 'h'].forEach((k) => { r[k] = r[k] / 6e4; }); r.tot = r.e + r.m + r.h; return r;
}
function tidCard(ws) {
  const r = tidData(ws, addD(ws, 6)); if (r.tot < 20) return '';
  const p = (x) => Math.round(x / r.tot * 100), e = p(r.e), m = p(r.m), h = 100 - e - m;
  const msg = e >= 75 ? LA('On target: about 80% easy keeps your aerobic base growing and leaves energy for the hard sessions.', 'ضمن الهدف: نحو 80% سهل يبني قاعدتك الهوائية ويترك طاقة للجلسات الصعبة.')
    : m >= h ? LA('A lot of this sat in the moderate middle (zone 3). Slow the easy sessions down so you can talk, and keep the hard ones short and hard.', 'جزء كبير كان في المنطقة المتوسطة (3). أبطئ الجلسات السهلة حتى تستطيع التحدث، واجعل الصعبة قصيرة وقوية.')
      : LA('More than a fifth was hard. Aim for about 80% easy, and keep the hard work to one or two sessions a week.', 'أكثر من الخُمس كان صعبًا. استهدف نحو 80% سهل، واجعل العمل الصعب في جلسة أو جلستين أسبوعيًا.');
  return `<div class="card"><b>${esc(LA('Easy versus hard cardio', 'الكارديو السهل مقابل الصعب'))}</b>
  <div class="tidbar"><i style="width:${e}%;background:var(--ok)"></i><i style="width:${m}%;background:var(--warn)"></i><i style="width:${h}%;background:var(--bad)"></i></div>
  <p class="muted u-fs-13 u-m-4-0-4">${esc(LA(`Easy ${e}% · moderate ${m}% · hard ${h}%, from ${Math.round(r.tot)} minutes in ${r.n} WHOOP workout${r.n === 1 ? '' : 's'}`, `سهل ${e}% · متوسط ${m}% · صعب ${h}%، من ${Math.round(r.tot)} دقيقة في ${r.n} تمرين WHOOP`))}</p>
  <p class="u-fs-14 u-m-0">${esc(msg)}</p></div>`;
}

/* ---------- set and RIR changes, called from rx() in 02 ---------- */
function coachAdj(o) {
  const { role, d, ex, ph, adj } = o; let { sets, rir } = o;
  if (ph.deload) return { sets, rir };
  // 5. easing back after an injury: one set fewer, 3 reps in reserve in the first half, then 2
  const ir = ex && typeof injRampHit === 'function' ? injRampHit(ex, d) : null;
  if (ir) { sets = Math.max(1, sets - 1); const fl = ir.frac < 0.5 ? 3 : 2; if (+rir < fl) rir = String(fl); adj.push('ir'); }
  // 4. a match today or tomorrow: lighter leg lifts
  const m = ex && META[ex];
  if (!ir && (role === 'main' || role === 'sec') && m && LEG_PATS.includes(m.pat) && (matchOn(d) || matchOn(addD(d, 1)))) { sets = Math.max(2, sets - 1); if (+rir < 4) rir = String(+rir + 1); adj.push('mt'); }
  // 4. in-season: main lifts capped at 3 sets, one set fewer on the rest
  if (prefs().inSeason) {
    if (role === 'main' && sets > 3) { sets = 3; adj.push('ins'); } else if (role === 'sec' || role === 'acc' || role === 'arm') { sets = Math.max(1, sets - 1); adj.push('ins'); }
  } else if (!ir && ex && S.prof && (role === 'sec' || role === 'acc' || role === 'arm')) {
    // 1. weekly sets per muscle (personal plans only; the sample plan stays as it is)
    const v = mvBase(sunOf(d)), M = v && musclesOf(ex), ps = M ? M.p.filter((k) => k in v) : [];
    if (ps.length) { const [lo, hi] = mvTarget();
      if (ps.some((k) => v[k] < lo)) { sets++; adj.push('mv+'); }
      else if (goalOf() === 'muscle' && ph.pos >= 2 && ps.some((k) => v[k] < 14)) { sets++; adj.push('mvr'); }
      else if (ps.every((k) => v[k] > hi)) { sets = Math.max(2, sets - 1); adj.push('mv-'); } }
  }
  return { sets, rir };
}

/* ---------- reasons, for 27-why.js ---------- */
function coachWhy(code, d) {
  const [lo, hi] = mvTarget();
  switch (code) {
    case 'ir': { const r = injRamps(d)[0]; if (!r) return null; const nm = LA(INJ_SHORT[r.j], INJ_SHORT_AR[r.j] || INJ_SHORT[r.j]);
      return { dl: LA('−1 set, more in reserve', '−1 مجموعة، احتياط أكثر'), t: LA('Easing back after an injury', 'عودة تدريجية بعد إصابة'), s: LA(`your ${nm}, day ${r.day + 1} of ${r.len}`, `${nm}، اليوم ${r.day + 1} من ${r.len}`),
        why: LA(`You marked your ${nm} healed ${r.day ? r.day + ' days ago' : 'today'}. For ${r.len} days, moves that load it keep one set fewer and stop further from failure, weights start about 30% lighter than before the injury and climb back, and jumping or running comes back in the second half. If a physio is guiding you, their limits come first.`, `سجّلت شفاء ${nm} ${r.day ? 'منذ ' + r.day + ' يوم' : 'اليوم'}. لمدة ${r.len} يومًا، تحتفظ التمارين التي تحمّلها بمجموعة أقل وتتوقف أبعد عن الفشل، وتبدأ الأوزان أخف بنحو 30% مما قبل الإصابة ثم ترتفع، ويعود القفز والجري في النصف الثاني. إذا كان أخصائي علاج طبيعي يتابعك، فحدوده أولًا.`) }; }
    case 'mv+': return { dl: '+1 set', t: LA('Weekly sets per muscle', 'المجموعات الأسبوعية لكل عضلة'), s: LA(`under ${lo} sets this week`, `أقل من ${lo} مجموعات هذا الأسبوع`),
      why: LA(`Muscle growth rises with hard sets per muscle per week, with most of the benefit between about ${lo} and ${hi}. The main muscle here gets fewer than ${lo} in your plan, so this move gets one extra set.`, `يزداد نمو العضلات مع المجموعات الصعبة لكل عضلة أسبوعيًا، ومعظم الفائدة بين ${lo} و${hi} تقريبًا. العضلة الأساسية هنا تحصل على أقل من ${lo} في خطتك، لذا يحصل هذا التمرين على مجموعة إضافية.`) };
    case 'mvr': return { dl: '+1 set', t: LA('Volume builds through the cycle', 'الحجم يزداد خلال الدورة'), s: LA('later build weeks', 'أسابيع البناء المتأخرة'),
      why: LA('Good programs start each cycle with fewer sets and add more as the weeks go on, then the deload clears the fatigue. In weeks 3 to 5, muscles under 14 sets a week get one extra accessory set.', 'تبدأ البرامج الجيدة كل دورة بمجموعات أقل وتضيف المزيد مع مرور الأسابيع، ثم يزيل أسبوع التخفيف الإرهاق. في الأسابيع 3 إلى 5، تحصل العضلات التي لديها أقل من 14 مجموعة أسبوعيًا على مجموعة مساعدة إضافية.') };
    case 'mv-': return { dl: '−1 set', t: LA('Weekly sets per muscle', 'المجموعات الأسبوعية لكل عضلة'), s: LA(`over ${hi} sets this week`, `أكثر من ${hi} مجموعة هذا الأسبوع`),
      why: LA(`Past about ${hi} hard sets a week, extra sets add more fatigue than growth. The muscles this move works already get more than that, so it loses one set.`, `بعد نحو ${hi} مجموعة صعبة أسبوعيًا، تضيف المجموعات الإضافية إرهاقًا أكثر من النمو. العضلات التي يعمل عليها هذا التمرين تحصل على أكثر من ذلك، لذا يخسر مجموعة.`) };
    case 'mt': { const x = matchOf(d) || matchOf(addD(d, 1)), nm = x ? actName(x.a) : LA('Match', 'مباراة'), today = matchOn(d);
      return { dl: LA('−1 set, +1 in reserve', '−1 مجموعة، +1 احتياط'), t: LA(`${nm} ${today ? 'today' : 'tomorrow'}`, `${nm} ${today ? 'اليوم' : 'غدًا'}`), s: LA('lighter legs', 'أرجل أخف'),
        why: LA('Heavy leg work within a day of playing leaves your legs tired on court or pitch and raises the risk of a strain. Squats, hinges and lunges get one set fewer and one more rep in reserve.', 'التمرين الثقيل للأرجل قبل اللعب بيوم يترك أرجلك متعبة في الملعب ويرفع خطر الشد العضلي. تحصل تمارين القرفصاء والمفصلة والطعنات على مجموعة أقل وتكرار إضافي في الاحتياط.') }; }
    case 'ins': return { dl: LA('Less volume', 'حجم أقل'), t: LA('In-season mode', 'وضع الموسم'), s: LA('you turned it on in Settings', 'فعّلته من الإعدادات'),
      why: LA('While you play a sport regularly, strength work keeps you strong without leaving you tired for games. Main lifts are capped at 3 sets and other moves lose one set, about a third less volume.', 'أثناء ممارستك رياضة بانتظام، يحافظ تمرين القوة على قوتك دون أن يتعبك قبل المباريات. تُحدد الرفعات الأساسية بثلاث مجموعات وتخسر التمارين الأخرى مجموعة، أي حجم أقل بنحو الثلث.') };
  }
  return null;
}
function coachDayWhy(d, items) {
  const out = [], has = (c) => items.some((it) => ((it.rx && it.rx.adj) || []).includes(c));
  if (has('ir')) { const w = coachWhy('ir', d); if (w) out.push({ c: 'var(--warn)', t: w.t, fx: LA('Moves that load it: one set fewer, lighter weights and more reps in reserve.', 'التمارين التي تحمّلها: مجموعة أقل وأوزان أخف واحتياط أكبر.'), why: w.why }); }
  if (has('mt')) { const w = coachWhy('mt', d); out.push({ c: 'var(--warn)', t: w.t + LA(': lighter legs', ': أرجل أخف'), fx: LA('Squats, hinges and lunges get one set fewer and one more rep in reserve.', 'تحصل تمارين القرفصاء والمفصلة والطعنات على مجموعة أقل وتكرار إضافي في الاحتياط.'), why: LA('Heavy legs are kept at least a day away from playing, so you play fresh', 'تُبعد الأرجل الثقيلة يومًا على الأقل عن اللعب، لتلعب بنشاط') }); }
  if (has('ins')) { const w = coachWhy('ins', d); out.push({ c: 'var(--upper)', t: w.t, fx: LA('Main lifts capped at 3 sets, one set fewer on the other moves.', 'الرفعات الأساسية بحد أقصى 3 مجموعات، ومجموعة أقل على التمارين الأخرى.'), why: w.why }); }
  const mv = items.filter((it) => ((it.rx && it.rx.adj) || []).some((c) => c === 'mv+' || c === 'mvr'));
  if (mv.length) out.push({ c: 'var(--upper)', t: LA('Weekly sets per muscle', 'المجموعات الأسبوعية لكل عضلة'), fx: LA(`One extra set on ${mv.map((it) => E[it.ex].n).join(', ')}.`, `مجموعة إضافية على ${mv.map((it) => E[it.ex].n).join('، ')}.`), why: LA('These muscles get fewer hard sets this week than the 10 to 20 that grow muscle best', 'تحصل هذه العضلات على مجموعات صعبة أقل من 10 إلى 20 التي تنمّي العضلات أفضل') });
  const pv = items.filter((it) => String(it.slot).startsWith('sp-'));
  if (pv.length) out.push({ c: 'var(--ok)', t: LA('Injury-prevention block', 'تمارين الوقاية من الإصابات'), fx: pv.map((it) => E[it.ex].n).join(', ') + '.', why: LA('Nordic curls cut hamstring injuries by about half in runners and sport players, and Copenhagen planks, calf and balance work protect the groin, Achilles and ankles. Twice a week is enough. Turn it off in Settings, Workouts', 'تقلل تمارين نورديك إصابات العضلة الخلفية بنحو النصف لدى العدائين والرياضيين، وتحمي تمارين كوبنهاغن والسمانة والتوازن الفخذ الداخلي ووتر أخيل والكاحل. مرتان أسبوعيًا تكفي. أوقفها من الإعدادات، التمارين') });
  return out;
}

/* ---------- Settings, Workouts ---------- */
function coachPrefsHTML() {
  const p = prefs(), pv = p.prev || 'auto';
  return `<button class="obopt ${p.inSeason ? 'on' : ''}" data-a="preftog" data-f="inSeason"><b>${p.inSeason ? '✓ ' : ''}${esc(LA('In-season: I play a sport regularly', 'وضع الموسم: أمارس رياضة بانتظام'))}</b><span>${esc(LA('About a third less volume, so you stay strong without being tired for games', 'حجم أقل بنحو الثلث، لتبقى قويًا دون تعب قبل المباريات'))}</span></button>
  <label class="fl2">${esc(LA('Injury-prevention block', 'تمارين الوقاية من الإصابات'))}</label>
  <p class="muted u-fs-13 u-m-0-0-6">${esc(LA('Nordic curls, Copenhagen planks, calf, shin and balance work, twice a week, about 8 minutes.', 'نورديك، كوبنهاغن، السمانة والساق والتوازن، مرتين أسبوعيًا، نحو 8 دقائق.'))}</p>
  <div class="obrow">${[['auto', LA('When I run or play sports', 'عندما أجري أو ألعب رياضة')], ['on', LA('Always', 'دائمًا')], ['off', LA('Off', 'إيقاف')]].map(([k, l]) => `<button class="obopt ${pv === k ? 'on' : ''}" data-a="prefset" data-f="prev" data-v="${k}"><b>${esc(l)}</b></button>`).join('')}</div>
  <p class="muted u-fs-13 u-m-6-0-8">${esc(LA('Match days: leg lifts are lighter the day before and the day of padel, football, running and other leg-heavy sports you add as activities.', 'أيام المباريات: تمارين الأرجل أخف قبل يوم ويوم البادل وكرة القدم والجري والرياضات الأخرى التي تضيفها كأنشطة.'))}</p>`;
}
