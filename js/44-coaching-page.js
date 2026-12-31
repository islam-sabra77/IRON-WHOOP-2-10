"use strict";
/* =====================================================================
   COACHING, A PAGE OF ITS OWN (More → Coaching, and it can sit in the bottom bar)
   Two sides behind one switch: the people you coach, and your own coach. Each side shows one next step first.
   The page keeps its own trail (UI.cp), so Back goes up one level inside Coaching:
     home → client → start → build → sess
   The link, invites and sending are in 33-coach-mode.js, the plan builder in 45, videos in 46.
   ===================================================================== */
const cpTrail = () => (UI.cp && UI.cp.length ? UI.cp : (UI.cp = [{ v: 'home' }]));
const cpAt = () => { const t = cpTrail(); return t[t.length - 1]; };
function cpDraw() { if (UI.tab !== 'coaching') return; const y = window.scrollY; rerender(); window.scrollTo(0, y); }
function cpShow() { UI.tab = 'coaching'; closeSheet(); rerender(); window.scrollTo(0, 0); }
/* home starts the trail again; choosing how to start a plan and building it are one step of the trail */
function cpGo(r, stay) {
  const t = cpTrail(), top = cpAt(), pair = ['start', 'build'];
  if (r.v === 'home') UI.cp = [r]; else if (stay || (pair.includes(r.v) && pair.includes(top.v))) t[t.length - 1] = r; else t.push(r);
  cpShow();
}
const cpSwap = (r) => cpGo(r, true);
function cpHomeTo(r) { UI.cp = [{ v: 'home' }, r]; cpShow(); }
function cpBack() { const t = cpTrail(); if (t.length > 1) t.pop(); cpShow(); }
function cpOpen(role, r) { if (role) UI.cpRole = role; UI.cp = [{ v: 'home' }]; if (r) UI.cp.push(r); cpShow(); }
/* someone is writing in a box on this page: nothing redraws under their fingers */
function cpTyping() { const a = document.activeElement; return UI.tab === 'coaching' && !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !!a.closest('#view'); }
function cpRole() { const L = S.coachLink, on = L && !L.ended; return UI.cpRole || (cmClients().length ? 'clients' : on ? 'me' : ''); }

/* ---------- pieces ---------- */
const cpIni = (n) => [...String(n || '?').trim()][0].toUpperCase();
const cpTint = (id) => ['upper', 'lower', 'mob', 'long', 'cardio', 'travel'][parseInt(String(id).slice(-2), 16) % 6 || 0];
const cpAva = (c) => `<span class="cxava" style="--c:var(--${cpTint(c.id)})" aria-hidden="true">${esc(cpIni(cmName(c)))}</span>`;
const cpHero = (eye, title, btn, a, v, extra) => `<section class="cxhero" data-raw><small>${esc(eye)}</small><b class="disp">${esc(title)}</b>${extra || ''}${btn ? `<button class="cta" data-a="${a}" ${v ? `data-v="${v}"` : ''}>${esc(btn)}</button>` : ''}</section>`;
const cpBox = (v, l, c) => `<div class="stat" data-raw><b class="num" ${c ? `style="color:${c}"` : ''}>${v}</b><span>${esc(l)}</span></div>`;
const cpAvg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const cpRecCol = (r) => (r >= 67 ? 'var(--ok)' : r >= 34 ? 'var(--warn)' : 'var(--bad)');

/* the one thing to do next for a client, and how urgent it is */
function cpNext(c) {
  const n = cmName(c), d = c.data, w = cmPlanLeft(c), rec = ((d && d.snap && d.snap.rec) || []).slice(-3), vid = typeof cvNew === 'function' ? cvNew(c) : [];
  if (c.gone) return { p: 5, t: LA(`${n}’s link has ended`, `انتهى رابط ${n}`), b: LA('Remove', 'احذف'), a: 'cmremove', v: c.id };
  if (!c.joined) return { p: 40, t: c.opened ? LA(`${n} opened the invite`, `فتح ${n} الدعوة`) : LA(`Invite ${n}`, `ادعُ ${n}`), b: c.opened ? LA('Send it again', 'أرسلها مجددًا') : LA('Send invite', 'أرسل الدعوة'), a: 'cmsend', v: c.id };
  if (vid.length) return { p: 100, t: LA(`${n} sent a video`, `أرسل ${n} فيديو`), b: LA('Watch', 'شاهد'), a: 'cvopen', v: c.id + '|' + vid[0].id };
  if (!c.planV) return { p: 90, t: LA(`${n} needs a first plan`, `يحتاج ${n} إلى أول خطة`), b: LA('Build a plan', 'ابنِ خطة'), a: 'bxopenb', v: c.id };
  if (w != null && w <= 7) return { p: 80, t: w < 0 ? LA(`${n}’s plan has ended`, `انتهت خطة ${n}`) : LA(`${n}’s plan ends in ${w} ${w === 1 ? 'day' : 'days'}`, `تنتهي خطة ${n} خلال ${w} يوم`), b: LA('Write the next one', 'اكتب التالية'), a: 'bxopenb', v: c.id };
  if (rec.length === 3 && rec.every((r) => r[1] != null && r[1] < 34)) return { p: 70, t: LA(`${n}: 3 red days in a row`, `${n}: 3 أيام حمراء متتالية`), b: LA('Ease the plan', 'خفف الخطة'), a: 'bxopenb', v: c.id };
  if (d && d.missed >= 2 && c.lastPlan && Date.now() - (c.lastPlan.sent || 0) > 5 * 864e5) return { p: 60, t: LA(`${n} missed ${d.missed} sessions`, `فاتت ${n} ${d.missed} جلسات`), b: LA('Adjust the plan', 'عدّل الخطة'), a: 'bxopenb', v: c.id };
  return { p: 0, t: LA(`${n} is on track`, `${n} على المسار`) };
}
const cpClients = () => cmClients().slice().sort((a, b) => cpNext(b).p - cpNext(a).p || cmName(a).localeCompare(cmName(b)));

/* =========================== HOME =========================== */
function cpHomeHTML() {
  const role = cpRole(); if (!role) return cpChooseHTML();
  const add = role === 'clients' ? `<button class="addbtn u-c-upper" data-a="cpadd" data-raw>${IC.plus}${esc(LA('Client', 'عميل'))}</button>` : '';
  return `<div class="phead"><h2 class="pagetitle disp" data-raw>${esc(LA('Coaching', 'التدريب'))}</h2>${add}</div>`
    + bxSeg([['clients', LA('My clients', 'عملائي'), cmClients().length || ''], ['me', LA('My coach', 'مدربي')]], role, 'cprole')
    + (role === 'clients' ? cpClientsHTML() : cpMeHTML());
}
function cpChooseHTML() {
  const o = (v, ic, col, t, s) => `<button class="cxstart" style="--c:${col}" data-a="cprole" data-v="${v}" data-raw><i aria-hidden="true">${ic}</i><b>${esc(t)}</b><span>${esc(s)}</span></button>`;
  return `<h2 class="pagetitle disp" data-raw>${esc(LA('Coaching', 'التدريب'))}</h2><div class="cxstarts">${o('clients', IC.whistle, 'var(--upper)', LA('I coach', 'أنا مدرب'), LA('Plans for other people', 'خطط لأشخاص آخرين'))}${o('me', IC.body, 'var(--lower)', LA('I’m coached', 'لدي مدرب'), LA('Plans from my coach', 'خطط من مدربي'))}</div>`;
}
function cpClientsHTML() {
  const l = cpClients(), sv = bxSaved().length, first = l[0] && cpNext(l[0]);
  if (!l.length) return cpHero(LA('Start here', 'ابدأ هنا'), LA('Add your first client', 'أضف أول عميل'), LA('Add a client', 'أضف عميلًا'), 'cpadd', '', `<ol class="cxsteps"><li>${esc(LA('Invite', 'ادعُ'))}</li><li>${esc(LA('Plan', 'خطّط'))}</li><li>${esc(LA('Coach', 'درّب'))}</li></ol>`);
  return (first.p >= 40 ? cpHero(LA('Next up', 'التالي'), first.t, first.b, first.a, first.v) : cpHero(LA('Today', 'اليوم'), LA('Everyone is on track', 'الجميع على المسار')))
    + `<div class="card cxlist">${l.map(cpRowHTML).join('')}</div>
    <div class="btnrow even"><button class="cta ghost" data-a="cmrefresh" data-raw>${esc(LA('Refresh', 'تحديث'))}</button>${sv ? `<button class="cta ghost" data-a="bxtpls" data-raw>${esc(LA('Saved plans', 'الخطط المحفوظة'))}</button>` : ''}</div>`;
}
function cpRowHTML(c) {
  const d = c.data, a = d && d.adh14, f = cmFlags(c), p = a && a.of ? a.done / a.of : null, need = cpNext(c).p >= 60;
  return `<button class="cxcli" data-a="cmopen" data-v="${c.id}" data-raw>${cpAva(c)}<span><b>${esc(cmName(c))}</b><small class="${need ? 'hot' : ''}">${esc(f[0] || LA('On track', 'على المسار'))}</small></span>${p != null ? ring(p, p >= 0.7 ? 'var(--ok)' : 'var(--warn)', 44, 5, Math.round(p * 100)) : `<i class="lhgo">›</i>`}</button>`;
}
function cpAddSheet() {
  openSheet(`<h4 class="disp" data-raw>${esc(LA('Add a client', 'أضف عميلًا'))}</h4><input type="text" id="cmlabel" maxlength="40" autocomplete="off" placeholder="${esc(LA('Their name', 'اسم العميل'))}" aria-label="${esc(LA('Their name', 'اسم العميل'))}"><button class="cta" data-a="cmnew" data-raw>${esc(LA('Make the invite', 'أنشئ الدعوة'))}</button>`);
}

/* =========================== ONE CLIENT =========================== */
const CP_GOAL = { muscle: ['Build muscle', 'بناء العضلات'], strength: ['Get stronger', 'زيادة القوة'], fat: ['Lose fat', 'خسارة الدهون'], health: ['Health', 'الصحة'] };
const CP_EXP = { 1: ['Beginner', 'مبتدئ'], 2: ['Intermediate', 'متوسط'], 3: ['Advanced', 'متقدم'] };
const CP_EQ = { gym: ['Full gym', 'نادٍ كامل'], home: ['Home', 'المنزل'], bw: ['Bodyweight', 'وزن الجسم'] };
function cpClientHTML(c) {
  const d = c.data, a = d && d.ans, snap = (d && d.snap) || {}, nx = cpNext(c), rec = (snap.rec || []).slice(-7).filter((r) => r[1] != null).map((r) => r[1]), rA = cpAvg(rec), wt = snap.wt || [], food = (d && d.food) || [], fP = cpAvg(food.map((x) => x[2])), adh = d && d.adh14, pl = c.lastPlan && c.lastPlan.plan;
  const head = `<div class="phead cxhead" data-cm="${c.id}" data-raw>${cpAva(c)}<h2 class="pagetitle disp">${esc(cmName(c))}</h2></div>`;
  let h = head;
  if (!c.joined && !c.gone) {
    const at = c.opened ? 2 : 1, st = (i, t) => `<li class="${i <= at ? 'on' : ''}">${esc(t)}</li>`;
    return h + cpHero(LA('Next step', 'الخطوة التالية'), nx.t, nx.b, nx.a, nx.v, `<ol class="cxsteps">${st(1, LA('Made', 'أُنشئت'))}${st(2, LA('Opened', 'فُتحت'))}${st(3, LA('Joined', 'انضم'))}</ol>`)
      + (c.url ? `<div class="card"><h4 class="disp" data-raw>${esc(LA('Invite link', 'رابط الدعوة'))}</h4><input type="text" readonly id="cminv" value="${esc(c.url)}" aria-label="${esc(LA('Invite link', 'رابط الدعوة'))}"><p class="muted u-fs-13 u-m-8-0-0" data-raw>${esc(LA('Works once, for 30 days.', 'يعمل مرة واحدة لمدة 30 يومًا.'))}</p></div>` : '')
      + cpRemoveBtn(c);
  }
  h += cpHero(nx.p ? LA('Next step', 'الخطوة التالية') : LA('Today', 'اليوم'), nx.t, nx.b, nx.a, nx.v);
  const fl = cmFlags(c).slice(nx.p ? 1 : 0); if (fl.length) h += `<div class="cxflags" data-raw>${fl.map((x) => `<span class="cmflag">${esc(x)}</span>`).join('')}</div>`;
  if (d) h += `<div class="grid2 cxgrid">${cpBox(adh ? `${adh.done}/${adh.of}` : '–', LA('Sessions, 2 weeks', 'الجلسات، أسبوعان'))}${cpBox(rA == null ? '–' : Math.round(rA) + '%', LA('Recovery, 7 days', 'الاستشفاء، 7 أيام'), rA == null ? '' : cpRecCol(rA))}${cpBox(wt.length ? `${toDisp(wt[wt.length - 1][1])} ${unitW()}` : '–', LA('Weight', 'الوزن'))}${cpBox(fP == null ? '–' : `${Math.round(fP)} ${LA('g', 'غ')}`, LA('Protein a day', 'البروتين يوميًا'))}</div>`;
  if (pl && pl.map) { const w = cpWeekOf(c); h += `<div class="card"><div class="cxtop" data-raw><h4 class="disp">${esc(cxPlanName(c.lastPlan))}</h4>${w ? `<span class="cxpill">${esc(w)}</span>` : ''}</div>${bxWeek(pl)}<div class="btnrow even"><button class="cta ghost" data-a="bxopenb" data-v="${c.id}" data-raw>${esc(LA('Edit', 'عدّل'))}</button><button class="cta ghost" data-a="bxnewplan" data-v="${c.id}" data-raw>${esc(LA('New plan', 'خطة جديدة'))}</button></div></div>`; }
  if (typeof cvCoachCard === 'function') h += cvCoachCard(c);
  const ses = (snap.sessions || []).slice(0, 5); if (ses.length) h += `<div class="card"><h4 class="disp" data-raw>${esc(LA('Last sessions', 'آخر الجلسات'))}</h4>${ses.map((s) => `<details class="cxsess" style="--c:var(--upper)" data-raw><summary><i aria-hidden="true"></i><span><b>${esc(trText(s.title))}</b><small>${esc(trText(short(s.d)))} · ${esc(LA(`${s.ex.length} exercises`, `${s.ex.length} تمارين`))}</small></span><span class="chev">${CHEV}</span></summary><ul>${s.ex.map((x) => `<li><span>${esc(trText(x.n))}</span><b class="num">${esc(cpSets(x))}</b></li>`).join('')}</ul></details>`).join('')}</div>`;
  const lf = (snap.lifts || []).filter((x) => x.pts.length > 1).slice(0, 5); if (lf.length) h += `<div class="card"><h4 class="disp" data-raw>${esc(LA('Lifts', 'الرفعات'))}</h4>${lf.map((x) => `<div class="cxlift" data-raw><span><b>${esc(trText(x.n))}</b><small class="num">${toDisp(x.pts[x.pts.length - 1][1])} ${unitW()} ${esc(LA('best single, estimated', 'أفضل رفعة تقديرية'))}</small></span>${spark(x.pts.map((q) => q[1]))}</div>`).join('')}</div>`;
  if (d && (d.habs || []).length) h += `<div class="card"><h4 class="disp" data-raw>${esc(LA('Habits', 'العادات'))}</h4>${d.habs.map((x) => `<div class="mvrow2 cxhab" data-raw><span>${esc((x.e || '') + ' ' + x.n)}</span><div class="mvbar"><i class="fill" style="width:${Math.round(x.done / x.of * 100)}%;background:var(--ok)"></i></div><b class="num">${Math.round(x.done / x.of * 100)}%</b></div>`).join('')}</div>`;
  if (a) h += cpAboutHTML(a);
  return h + cpRemoveBtn(c);
}
const cpSets = (x) => x.sets.slice(0, 4).map((q) => (x.t ? `${q[1] || 0} ${LA('s', 'ث')}` : (q[0] ? toDisp(q[0]) + '×' : '') + (q[1] || 0))).join(', ') + (x.sets.length > 4 ? ' …' : '');
function cpWeekOf(c) { const p = c.lastPlan, co = p && p.plan && p.plan.co; if (!co || !co.weeks || !p.sent) return ''; const w = Math.floor(diffD(sunOf(ds(new Date(p.sent))), sunOf(todayS())) / 7) + 1; return w > co.weeks ? LA('Ended', 'انتهت') : LA(`Week ${w} of ${co.weeks}`, `الأسبوع ${w} من ${co.weeks}`); }
const cpRemoveBtn = (c) => `<button class="cta ghost u-tc-bad" data-a="cmremove" data-v="${c.id}" data-raw>${esc(LA('Remove client', 'احذف العميل'))}</button>`;
function cpAboutHTML(a) {
  const two = (m, k) => (m[k] ? LA(m[k][0], m[k][1]) : ''), row = (l, v, bad) => (v ? `<div class="cxkv" data-raw><span>${esc(l)}</span><b class="${bad ? 'errtxt' : ''}">${esc(v)}</b></div>` : ''), sep = LA(', ', '، ');
  return `<div class="card"><h4 class="disp" data-raw>${esc(LA('About', 'نبذة'))}</h4>${row(LA('Goal', 'الهدف'), two(CP_GOAL, a.goal))}${row(LA('Level', 'المستوى'), two(CP_EXP, a.exp))}${row(LA('Days', 'الأيام'), (a.days || []).length ? LA(`${a.days.length} a week, ${a.len || 60} min`, `${a.days.length} أسبوعيًا، ${a.len || 60} د`) : '')}${row(LA('Equipment', 'المعدات'), two(CP_EQ, a.equip) || LA(...CP_EQ.bw))}${row(LA('Age', 'العمر'), a.age ? String(a.age) : '')}${row(LA('Injuries', 'الإصابات'), (a.inj || []).map((j) => LA(INJ_SHORT[j] || j, INJ_SHORT_AR[j] || j)).join(sep))}${row(LA('Health check', 'الفحص الصحي'), (a.health || []).map((k) => LA(...((IN_HEALTH.find((x) => x[0] === k) || [k, k, k]).slice(1)))).join(sep) + ((a.health || []).length && a.cleared ? ' ' + LA('(cleared by a doctor)', '(بإذن الطبيب)') : ''), !a.cleared)}${row(LA('Likes', 'يحب'), a.likes)}${row(LA('Would skip', 'يفضل تجنب'), a.dislikes)}</div>`;
}

/* =========================== MY COACH =========================== */
function cpMeHTML() {
  const L = S.coachLink, on = L && !L.ended, using = S.prof && S.prof.src === 'coach' && S.prof.plan && S.prof.plan.co;
  let h = '';
  if (on && L.pending) h += cpHero(LA('Next step', 'الخطوة التالية'), LA('Your coach sent a plan', 'أرسل مدربك خطة'), LA('See the plan', 'اعرض الخطة'), 'cmplan');
  else if (on) h += cpHero(LA('Connected', 'متصل'), L.planV ? LA('Your coach’s plan is on', 'خطة مدربك مفعّلة') : LA('Waiting for your first plan', 'بانتظار خطتك الأولى'), '', '', '', `<span class="cxsub">${esc(LA('Last update ', 'آخر تحديث ') + cmAgo(L.lastPush))}</span>`);
  else h += `<div class="card"><h4 class="disp" data-raw>${esc(L && L.ended ? LA('Your coach ended the link', 'أنهى مدربك الرابط') : LA('Join your coach', 'انضم إلى مدربك'))}</h4><div class="cxadd"><input type="text" id="cmpaste" autocomplete="off" placeholder="${esc(LA('Paste your invite link', 'ألصق رابط الدعوة'))}" aria-label="${esc(LA('Invite link', 'رابط الدعوة'))}"><button class="mini" data-a="cmpaste" data-raw>${esc(LA('Join', 'انضم'))}</button></div></div>`;
  if (on && L.note) h += `<div class="note" data-raw><b>${esc(LA('From your coach', 'من مدربك'))}</b> ${esc(L.note)}</div>`;
  if (using) { const co = using, m = {}, ks = S.prof.plan.tpls; for (let i = 0; i < 7; i++) m[i] = S.map[i]; h += `<div class="card"><div class="cxtop" data-raw><h4 class="disp">${esc(co.n || LA('Coach’s plan', 'خطة المدرب'))}</h4><span class="cxpill">${esc(todayS() < co.from ? LA('Starts tomorrow', 'تبدأ غدًا') : coWeekTag(todayS()))}</span></div>${bxWeek({ map: m, tpls: ks })}${S.coachPrev ? `<button class="cta ghost" data-a="cmundo" data-raw>${esc(LA('Go back to my previous plan', 'العودة إلى خطتي السابقة'))}</button>` : ''}</div>`; }
  if (on && typeof cvMineCard === 'function') h += cvMineCard(L);
  if (on) { const sh = L.share || {}; h += `<details class="card cxmore" ${UI.cpShare ? 'open' : ''}><summary data-a="cpshare" data-raw><b class="disp">${esc(LA('What your coach sees', 'ما يراه مدربك'))}</b><span class="chev">${CHEV}</span></summary>${CM_SHARE.map(([k, l]) => tgl(l, sh[k], `data-a="cmsh2" data-v="${k}"`)).join('')}</details>
    <div class="btnrow even"><button class="cta ghost" data-a="cmpush" data-raw>${esc(LA('Send update', 'أرسل تحديثًا'))}</button><button class="cta ghost u-tc-bad" data-a="cmleave" data-raw>${esc(LA('Leave coach', 'غادر المدرب'))}</button></div>`; }
  else h += `<button class="cta ghost" data-a="coach" data-raw>${esc(LA('Share a read-only link', 'شارك رابطًا للقراءة فقط'))}</button>`;
  return h;
}
/* =========================== DRAWING =========================== */
function renderCoaching() {
  let r = cpAt(); const c = r.id ? cmById(r.id) : null;
  /* a client who was removed, or a draft that is gone: back to the start */
  if (r.v !== 'home' && (!c || (['build', 'sess'].includes(r.v) && !(UI.cm && UI.cm.cid === r.id && UI.cm.pkg)) || (r.v === 'sess' && !UI.cm.pkg.plan.tpls[r.k]))) { UI.cp = [{ v: 'home' }]; r = cpAt(); }
  const h = r.v === 'client' ? cpClientHTML(c) : r.v === 'start' ? bxStartHTML(c) : r.v === 'build' ? bxBuildHTML(c) : r.v === 'sess' ? bxSessHTML() : cpHomeHTML();
  document.getElementById('view').innerHTML = `<div class="cxpage" data-cp="${r.v}">${h}</div>`;
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v;
  if (a === 'cpback') cpBack();
  else if (a === 'cprole') { UI.cpRole = v; cpDraw(); if (v === 'clients') cmRefresh(false).catch(() => {}); }
  else if (a === 'cpadd') cpAddSheet();
  else if (a === 'cpshare') { ev.preventDefault(); UI.cpShare = !UI.cpShare; cpDraw(); }
  else if (a === 'tab' && v === 'coaching') { UI.cp = null; cmRefresh(false).catch(() => {}); }
});
/* the page is opened from More or the bottom bar at its first level */
document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a="tab"][data-v="coaching"]'); if (el) UI.cp = null; }, true);
document.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' || !['cmlabel', 'cmpaste'].includes(ev.target.id)) return; ev.preventDefault(); const b = document.querySelector(ev.target.id === 'cmlabel' ? '[data-a="cmnew"]' : '[data-a="cmpaste"]'); if (b) b.click(); });
