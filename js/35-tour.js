"use strict";
/* ---------- APP TOUR: a one-minute tutorial of the key features ----------
   Shows once for a first-time user (no finished session yet) after the questionnaire or the sample plan,
   and again any time from Settings ("Show the app tour"), the first-week guide or search.
   Each step has a "Show me" button that closes the tour and opens that part of the app. */
const TOUR = [
  { ic: 'bolt', c: 'var(--upper)', t: ['Welcome to IRON', 'أهلًا بك في IRON'],
    p: ['Your plan adjusts to how recovered you are, every day. This one-minute tour shows the key parts and how to start.', 'تتكيّف خطتك مع درجة تعافيك كل يوم. تعرض هذه الجولة القصيرة الأجزاء الأساسية وكيف تبدأ.'],
    b: [['Swipe or tap Next to move through the steps', 'اسحب أو اضغط التالي للتنقل بين الخطوات'], ['Open this tour again any time in Settings', 'افتح هذه الجولة مرة أخرى في أي وقت من الإعدادات']] },
  { ic: 'home', c: 'var(--ok)', go: 'home', t: ['Home: today at a glance', 'الرئيسية: يومك في لمحة'],
    p: ['See today\u2019s session, your readiness color and what comes next.', 'شاهد جلسة اليوم ولون جاهزيتك وما يأتي بعدها.'],
    b: [['Green: the full session as planned', 'الأخضر: الجلسة كاملة كما خُطط لها'], ['Yellow: one set fewer on the smaller moves', 'الأصفر: مجموعة أقل على التمارين الصغيرة'], ['Red: a recovery day, and the session can move to tomorrow', 'الأحمر: يوم تعافٍ، ويمكن نقل الجلسة إلى الغد']] },
  { ic: 'train', c: 'var(--lower)', go: 'train', t: ['Train: log your session', 'التمرين: سجّل جلستك'],
    p: ['Each session runs warm-up, strength, core and cardio in order.', 'تسير كل جلسة بالترتيب: إحماء، قوة، جذع، ثم كارديو.'],
    b: [['Enter weight and reps, then swipe the set right to finish it', 'أدخل الوزن والتكرارات، ثم اسحب المجموعة يمينًا لإنهائها'], ['The rest timer starts by itself, and Demo shows each move', 'يبدأ مؤقت الراحة تلقائيًا، ويعرض زر العرض طريقة كل تمرين'], ['Replace swaps a move, and Why explains any change from the plan', 'زر الاستبدال يغيّر التمرين، وزر لماذا يشرح أي تغيير عن الخطة']] },
  { ic: 'plan', c: 'var(--upper)', go: 'plan', t: ['Plan: your cycles and week', 'الخطة: دوراتك وأسبوعك'],
    p: ['Training runs in 6-week cycles: build weeks, then a lighter deload week.', 'يسير التمرين في دورات من 6 أسابيع: أسابيع بناء ثم أسبوع تخفيف أخف.'],
    b: [['Move, swap or copy days when your week changes', 'انقل الأيام أو بدّلها أو انسخها عندما يتغير أسبوعك'], ['Weekly sets per muscle shows if a muscle needs more work', 'تُظهر المجموعات الأسبوعية لكل عضلة إن كانت عضلة تحتاج عملًا أكثر'], ['Missed a session? IRON offers to move it or pick up where you left off', 'فاتتك جلسة؟ يعرض IRON نقلها أو المتابعة من حيث توقفت']] },
  { ic: 'body', c: 'var(--cardio)', go: 'whoop', t: ['Body: train with your recovery', 'الجسم: تدرّب حسب تعافيك'],
    p: ['Connect WHOOP in Settings, or use the 10-second morning check-in.', 'اربط WHOOP من الإعدادات، أو استخدم الفحص الصباحي في 10 ثوانٍ.'],
    b: [['Recovery, sleep and strain set each day\u2019s color', 'التعافي والنوم والإجهاد تحدد لون كل يوم'], ['Zone 2 cardio shows in your own heart rate', 'يظهر كارديو المنطقة 2 بنبض قلبك أنت'], ['The weekly report checks easy versus hard cardio', 'يتحقق التقرير الأسبوعي من الكارديو السهل مقابل الصعب']] },
  { ic: 'alert', c: 'var(--warn)', go: 'injuries', t: ['Injuries and sports', 'الإصابات والرياضات'],
    p: ['Tell IRON about an injury or a sport, and the plan works around it.', 'أخبر IRON بإصابة أو رياضة، وستتكيف الخطة معها.'],
    b: [['Add an injury and moves that load it are swapped for safe ones', 'أضف إصابة فتُستبدل التمارين التي تحمّلها بأخرى آمنة'], ['Mark it healed to ease back in over 2 weeks, or 4 after surgery', 'سجّل الشفاء لتعود تدريجيًا خلال أسبوعين، أو 4 بعد الجراحة'], ['Add padel, football or runs as activities: legs get lighter before matches', 'أضف البادل أو كرة القدم أو الجري كأنشطة: تخف تمارين الأرجل قبل المباريات']] },
  { ic: 'prog', c: 'var(--sk,#0891B2)', go: 'progress', t: ['Progress and coaching', 'التقدّم والتدريب'],
    p: ['Every set you log builds your records and next weight suggestions.', 'كل مجموعة تسجلها تبني أرقامك القياسية واقتراحات الوزن التالية.'],
    b: [['Lift charts, records and a weekly report', 'رسوم الرفعات والأرقام القياسية وتقرير أسبوعي'], ['Ask about my training answers from your own numbers', 'اسأل عن تمريني يجيب من أرقامك أنت'], ['Set a goal and see a projected date', 'حدّد هدفًا وشاهد موعدًا متوقعًا']] },
  { ic: 'check', c: 'var(--ok)', last: 1, t: ['You\u2019re ready', 'أنت جاهز'],
    p: ['Three things help most in your first week.', 'ثلاثة أمور تساعد أكثر في أسبوعك الأول.'],
    b: [['Add IRON to your Home Screen: Share, then Add to Home Screen', 'أضف IRON إلى الشاشة الرئيسية: مشاركة ثم إضافة إلى الشاشة الرئيسية'], ['Turn on cloud backup in Settings so you never lose your logs', 'فعّل النسخ الاحتياطي من الإعدادات حتى لا تفقد سجلاتك'], ['Start today\u2019s session and log your first sets', 'ابدأ جلسة اليوم وسجّل مجموعاتك الأولى']] },
];
const tourL = (x) => LA(x[0], x[1]);
function tourDraw() {
  const i = Math.max(0, Math.min(TOUR.length - 1, UI.tour || 0)), s = TOUR[i];
  openSheet(`<div class="tour" data-raw>
  <div class="tourtop"><span class="muted u-fs-13">${esc(LA(`Step ${i + 1} of ${TOUR.length}`, `الخطوة ${i + 1} من ${TOUR.length}`))}</span><button class="mini" data-a="tourdone">${esc(LA('Skip', 'تخطٍّ'))}</button></div>
  <div class="tourart" style="--c:${s.c}">${IC[s.ic] || ''}</div>
  <h4 class="disp">${esc(tourL(s.t))}</h4><p class="u-fs-15">${esc(tourL(s.p))}</p>
  <ul class="tourlist">${s.b.map((x) => `<li>${esc(tourL(x))}</li>`).join('')}</ul>
  ${s.go ? `<button class="cta ghost u-m-0-0-8" data-a="tourgo" data-v="${s.go}">${esc(LA('Show me', 'أرني'))} ›</button>` : ''}
  ${s.last && typeof instNeeded === 'function' && instNeeded() ? `<button class="cta ghost u-m-0-0-8" data-a="instopen">${esc(LA('How to add IRON to your Home Screen', 'كيف تضيف IRON إلى الشاشة الرئيسية'))} ›</button>` : ''}
  <div class="tourdots" aria-hidden="true">${TOUR.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
  <div class="grid2">${i ? `<button class="cta ghost u-m-0" data-a="tourback">‹ ${esc(LA('Back', 'السابق'))}</button>` : '<span></span>'}${s.last ? `<button class="cta u-m-0" data-a="tourstart">${esc(LA('Start today\u2019s session', 'ابدأ جلسة اليوم'))}</button>` : `<button class="cta u-m-0" data-a="tournext">${esc(LA('Next', 'التالي'))} ›</button>`}</div></div>`);
}
function tourOpen(step) { UI.tour = step || 0; if (!S.tourSeen) { S.tourSeen = todayS(); save(); } tourDraw(); }
/* first-time users only: nothing finished yet, no tour seen, onboarding and intro out of the way. Automated browsers skip it unless ?tour=1. */
function tourMaybe(tries) {
  tries = tries || 0;
  try { if (navigator.webdriver && !/[?&]tour=1/.test(location.search)) return; } catch (e) { return; }
  if (S.tourSeen || Object.keys(S.done || {}).some((d) => S.done[d])) return;
  const onb = document.getElementById('onb'), busy = document.getElementById('intro') || (onb && !onb.classList.contains('hide')) || !document.getElementById('sheet').classList.contains('hide');
  if (busy) { if (tries < 40) setTimeout(() => tourMaybe(tries + 1), 1500); return; }
  tourOpen(0);
}
function tourSettingsHTML() {
  return `<div class="card u-mt-12" id="set-layout"><h4 class="disp u-fs-22">${esc(LA('Layout', 'التخطيط'))}</h4><p class="muted u-fs-14 u-m-0-0-8">${esc(LA('Choose the pages in the bottom bar, and whether long pages fold into sections you open with a tap.', 'اختر صفحات الشريط السفلي، وهل تُطوى الصفحات الطويلة إلى أقسام تفتحها بلمسة.'))}</p><button class="cta ghost u-mt-0" data-a="tabsedit">${esc(LA('Choose bottom bar pages', 'اختر صفحات الشريط السفلي'))}</button><button class="cta ghost" data-a="foldpref">${esc(S.prefs && S.prefs.fold === false ? LA('Fold long pages into sections', 'اطوِ الصفحات الطويلة إلى أقسام') : LA('Show long pages fully open', 'اعرض الصفحات الطويلة مفتوحة بالكامل'))}</button></div>` + `<div class="card u-mt-12" id="set-tour"><h4 class="disp u-fs-22">${esc(LA('New to IRON?', 'جديد على IRON؟'))}</h4><p class="muted u-fs-14 u-m-0-0-8">${esc(LA('A one-minute tour of the key features and how to start.', 'جولة قصيرة في الميزات الأساسية وكيف تبدأ.'))}</p><button class="cta u-c-upper u-m-0" data-a="tour">${IC.play} ${esc(LA('Show the app tour', 'اعرض جولة التطبيق'))}</button></div>`;
}
document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  if (a === 'tour') { closeSheet(); setTimeout(() => tourOpen(0), 0); }
  else if (a === 'tournext') { UI.tour = (UI.tour || 0) + 1; tourDraw(); }
  else if (a === 'tourback') { UI.tour = Math.max(0, (UI.tour || 0) - 1); tourDraw(); }
  else if (a === 'tourdone') { closeSheet(); toast(LA('Open the tour again any time in Settings', 'افتح الجولة مرة أخرى في أي وقت من الإعدادات')); }
  else if (a === 'tourstart') { closeSheet(); UI.date = todayS(); UI.tab = 'train'; rerender(); }
  else if (a === 'tourgo') { const v = el.dataset.v; closeSheet();
    if (v === 'injuries') { UI.tab = 'plan'; rerender(); setTimeout(() => { const c = document.getElementById('injcard'); c && c.scrollIntoView({ behavior: 'smooth' }); }, 60); }
    else { if (v === 'train') UI.date = todayS(); UI.tab = v; rerender(); }
    toast(LA('Open the tour again any time in Settings', 'افتح الجولة مرة أخرى في أي وقت من الإعدادات')); } });
/* swipe left or right on a step to move through the tour */
(function tourSwipe() { let x0 = null, y0 = 0;
  document.addEventListener('touchstart', (e) => { x0 = e.target.closest && e.target.closest('.tour') && e.touches.length === 1 ? e.touches[0].clientX : null; y0 = x0 == null ? 0 : e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', (e) => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx)) return; const fwd = isAr() ? dx > 0 : dx < 0;
    if (fwd && (UI.tour || 0) < TOUR.length - 1) { UI.tour = (UI.tour || 0) + 1; tourDraw(); } else if (!fwd && UI.tour > 0) { UI.tour--; tourDraw(); } }, { passive: true }); })();
setTimeout(tourMaybe, 1200);
