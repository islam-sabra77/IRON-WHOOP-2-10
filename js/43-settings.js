"use strict";
/* ---------- WHAT HOME SHOWS ----------
   Today's session is always there; everything else can be switched on or off in Settings, Home page.
   Only choices that differ from the standard are kept (S.prefs.home). */
const HOME_PARTS = {
  recovery: ['Recovery', 'التعافي', 'pulse', 1], week: ['Week', 'الأسبوع', 'plan', 1],
  checks: ['Today’s checks', 'مهام اليوم', 'hab', 1], moves: ['Exercise list', 'قائمة التمارين', 'train', 0],
  goal: ['Weekly goal', 'هدف الأسبوع', 'trophy', 0], lifts: ['Lift progress', 'تقدّم الرفعات', 'prog', 0],
  tips: ['Tips and guides', 'نصائح وإرشادات', 'bolt', 1], glance: ['At a glance', 'لمحة سريعة', 'chart', 0],
};
const homeOn = (k) => { const h = (S.prefs && S.prefs.home) || {}; return k in h ? !!h[k] : !!HOME_PARTS[k][3]; };
function homeSet(k) {
  const p = prefs(), h = Object.assign({}, p.home), on = !homeOn(k);
  if (on === !!HOME_PARTS[k][3]) delete h[k]; else h[k] = on ? 1 : 0;
  if (Object.keys(h).length) p.home = h; else delete p.home;
}

/* ---------- SETTINGS ----------
   One short list of groups; each row opens its own page inside the same sheet, with a way back. */
const setIc = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const SET_IC = {
  user: setIc('<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.2-3.6 4.2-5.5 8-5.5s6.8 1.9 8 5.5"/>'),
  bell: setIc('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/>'),
  look: setIc('<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>'),
  bar: setIc('<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M3.5 15h17"/>'),
  lock: setIc('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  help: setIc('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.3M12 17v.01"/>'),
};
const SET_PAGE = {
  home: ['Home page', 'الصفحة الرئيسية'], bar: ['Bottom bar', 'الشريط السفلي'], display: ['Display and language', 'العرض واللغة'],
  workouts: ['Workouts', 'التمارين'], plan: ['Your plan', 'خطتك'], injuries: ['Injuries', 'الإصابات'],
  recovery: ['WHOOP and recovery', 'بيانات WHOOP والتعافي'], alerts: ['Reminders and alerts', 'التذكيرات والتنبيهات'],
};
/* Arabic for these pages; anything not here falls back to the lists in 08 and 19 */
Object.assign(AR, {
  'Disconnect': 'فصل', 'Connect': 'ربط', 'Connected': 'متصل', 'Coming': 'قريبًا', 'Check in': 'ابدأ', 'Recovery source': 'مصدر التعافي',
  'Morning check-in': 'الفحص الصباحي', 'morning check-in (no wearable)': 'الفحص الصباحي (بدون جهاز)', 'Use WHOOP in Claude chats': 'استخدم WHOOP في محادثات Claude',
  'Build my personal plan': 'أنشئ خطتي الشخصية', 'Retake the questionnaire': 'أعد الاستبيان', 'Restore my previous plan': 'استعد خطتي السابقة',
  'This browser can’t receive alerts in the background.': 'لا يمكن لهذا المتصفح استقبال التنبيهات في الخلفية.',
  'Add IRON to your Home Screen (Share → Add to Home Screen), open it from there, then turn on alerts.': 'أضف IRON إلى الشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية)، ثم افتحه منها وفعّل التنبيهات.',
  'Using the sample plan. Build your own anytime in Settings.': 'تستخدم الخطة النموذجية. يمكنك إنشاء خطتك في أي وقت من الإعدادات.',
  'IRON adapts training around an injury but is not medical advice. If pain is sharp, getting worse, or follows a fall or a pop, see a doctor or physical therapist first.': 'يكيّف IRON التمرين حول الإصابة لكنه ليس نصيحة طبية. إذا كان الألم حادًا أو يزداد، أو جاء بعد سقوط أو سماع طقطقة، فاستشر طبيبًا أو أخصائي علاج طبيعي أولًا.',
});
{ const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  AR_PART.push([new RegExp(`^(\\d{1,2}) (${MS.join('|')})$`), (m, d, mo) => `${d} ${AR_MON[MS.indexOf(mo)]}`],
    [/^(\d+) × (\d+) s( \/ side)?( · .*)?$/, (m, n, s, side, rest) => `${n} × ${s} ث${side ? ' / جانب' : ''}${rest || ''}`]); }
const setOpts = (label, list) => `<div class="setf"><label class="fl2">${esc(label)}</label><div class="obrow">${list.map(([on, attrs, t]) => `<button class="obopt ${on ? 'on' : ''}" aria-pressed="${!!on}" ${attrs}><b>${esc(t)}</b></button>`).join('')}</div></div>`;
const SET_HTML = {
  home: () => `<div class="tbpick">${Object.keys(HOME_PARTS).map((k) => { const x = HOME_PARTS[k], on = homeOn(k); return `<button class="tbopt ${on ? 'on' : ''}" data-a="homepart" data-v="${k}" aria-pressed="${on}"><i aria-hidden="true">${IC[x[2]] || ''}</i><b>${esc(LA(x[0], x[1]))}</b><em aria-hidden="true">${on ? IC.check : ''}</em></button>`; }).join('')}</div>
  <div class="btnrow"><button class="cta ghost" data-a="homereset">${LA('Reset', 'إعادة ضبط')}</button><button class="cta u-c-upper" data-a="close">${LA('Done', 'تم')}</button></div>`,
  bar: () => tabsHTML(),
  display: () => {
    const th = document.documentElement.getAttribute('data-theme') || 'auto', ts = prefs().ts || 'n';
    return `<div class="card">${setOpts(LA('Theme', 'المظهر'), [['auto', LA('Automatic', 'تلقائي')], ['light', LA('Light', 'فاتح')], ['dark', LA('Dark', 'داكن')]].map(([v, l]) => [th === v, `data-a="setheme" data-v="${v}"`, l]))}
    ${setOpts(LA('Language', 'اللغة'), [[!isAr(), 'data-a="prefset" data-f="lang" data-v="en"', 'English'], [isAr(), 'data-a="prefset" data-f="lang" data-v="ar"', 'العربية']])}
    ${setOpts(LA('Units', 'الوحدات'), [[!imperial(), 'data-a="prefset" data-f="unit" data-v="kg"', LA('Metric (kg, cm)', 'متري (كجم، سم)')], [imperial(), 'data-a="prefset" data-f="unit" data-v="lb"', LA('Imperial (lb, in)', 'إمبراطوري (رطل، بوصة)')]])}
    ${setOpts(LA('Text size', 'حجم النص'), [['n', LA('Normal', 'عادي')], ['l', LA('Large', 'كبير')], ['xl', LA('Larger', 'أكبر')]].map(([v, l]) => [ts === v, `data-a="prefset" data-f="ts" data-v="${v}"`, l]))}</div>
    <div class="card settog">${tgl(esc(LA('Fold long pages', 'طي الصفحات الطويلة')), !(S.prefs && S.prefs.fold === false), 'data-a="foldpref"')}</div>`;
  },
  workouts: () => `<div class="card settog">${[['rpe', LA('Rate each set (RPE)', 'تقييم كل مجموعة (RPE)')], ['wake', LA('Keep the screen on', 'إبقاء الشاشة مضاءة')], ['mauto', LA('Move missed workouts', 'نقل التمارين الفائتة')]].map(([f, l]) => tgl(l, prefs()[f], `data-a="preftog" data-f="${f}"`)).join('')}${tgl(LA('Show today’s adjustments', 'إظهار تعديلات اليوم'), !prefs().whyHide, 'data-a="preftog" data-f="whyHide"')}${typeof coachPrefsHTML === 'function' ? coachPrefsHTML() : ''}</div>
  <button class="cta ghost" data-a="plates" data-e="">${IC.plate} ${LA('Plate calculator', 'حاسبة الأقراص')}</button>`,
  plan: () => `<div class="card" id="set-plan"><p class="muted u-fs-14 u-m-0-0-8">${S.prof ? `${LA('Built on', 'بُنيت في')} ${trText(nice(S.prof.created))}` : LA('No personal plan yet', 'لا توجد خطة شخصية بعد')}</p><button class="cta u-c-upper u-m-0" data-a="obopen">${S.prof ? 'Retake the questionnaire' : 'Build my personal plan'}</button>${S.planBackup ? '<button class="cta ghost" data-a="obrestore">Restore my previous plan</button>' : ''}</div>`,
  injuries: () => injCard(),
  recovery: () => `<div class="card" id="set-whoop"><h4 class="disp">WHOOP</h4>
  ${!WH_ON ? '<p class="muted u-fs-14 u-m-0">WHOOP works once IRON is online on your Netlify site.</p>' : S.whoop.connected ? `<p class="u-fs-14 u-m-0-0-8">Connected. Last sync ${S.whoop.last ? new Date(S.whoop.last).toLocaleString(isAr() ? 'ar-u-nu-latn' : [], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'never'}.</p>
  ${tgl(LA('Workouts follow WHOOP', 'التمارين تتبع WHOOP'), S.whoop.auto, 'data-a="wauto"')}
  <div class="grid2 u-mt-8"><button class="cta ghost u-m-0" data-a="wsync">Sync now</button><button class="cta ghost u-m-0 u-tc-bad" data-a="wdisconnect">Disconnect</button></div>
  <button class="cta ghost u-m-8-0-0" data-a="wclaude">Use WHOOP in Claude chats</button>` : `${S.whoop.pending ? '<p class="u-fs-14 u-m-0-0-8"><b>Waiting for WHOOP approval.</b> If the login finished in Safari, come back here and tap Check connection.</p><button class="cta ghost u-m-0-0-8" data-a="wsync">Check connection</button>' : ''}<button class="cta u-c-ink u-tc-bg u-m-0" data-a="wconnect">Connect WHOOP</button>`}
  ${infoTap(LA('What the colors mean', 'معنى الألوان'), LA('The score has WHOOP’s own colors: green 67% and up, yellow 34–66%, red 33% and below. Green is a full session, yellow a lighter one, red recovery only. A green day is also lighter when HRV is 10% or more below your 30-day average or resting HR is 5 bpm or more above it.', 'للدرجة ألوان WHOOP نفسها: أخضر من 67%، وأصفر 34–66%، وأحمر 33% أو أقل. الأخضر جلسة كاملة، والأصفر جلسة أخف، والأحمر تعافٍ فقط. ويصبح اليوم الأخضر أخف أيضًا إذا انخفض HRV بنسبة 10% أو أكثر عن متوسط 30 يومًا، أو ارتفع نبض الراحة 5 نبضات أو أكثر.'))}</div>
  ${typeof recSourceCard === 'function' ? recSourceCard() : ''}`,
  alerts: () => `<div class="card" id="set-alerts"><h4 class="disp">${LA('Rest timer', 'مؤقت الراحة')}</h4>${tgl(LA('Rest timer alerts', 'تنبيهات الراحة'), prefs().alerts, 'data-a="preftog" data-f="alerts"')}
  <p class="muted u-fs-14 u-m-8-0-0">${pushStatus()}</p><div class="grid2 u-mt-8"><button class="cta ghost u-m-0" data-a="pushon">Turn on alerts</button><button class="cta ghost u-m-0" data-a="pushtest">${LA('Test alert', 'جرّب التنبيه')}</button></div>${NATIVE ? bellPick() : ''}</div>
  ${NATIVE ? liveCard() : ''}${remCard()}`,
};
function setMain() {
  const row = (attrs, ic, c, t, v) => `<button class="mitem" style="--c:${c}" ${attrs}><span class="mic">${ic}</span><span class="mtx"><b>${esc(t)}</b><small>${esc(v || '')}</small></span><span class="lhgo" aria-hidden="true">›</span></button>`;
  const pg = (k, ic, c, v) => row(`data-a="setpage" data-v="${k}"`, ic, c, LA(...SET_PAGE[k]), v), grp = (t, rows) => { const r = rows.filter(Boolean); return r.length ? `<section class="setg"><h5>${esc(t)}</h5><div class="mgroup">${r.join('')}</div></section>` : ''; };
  const on = LA('On', 'مفعّل'), off = LA('Off', 'متوقف'), a = typeof acctOn === 'function' && acctOn() && acct(), t = todayS(), inj = injList().filter((x) => (!x.from || x.from <= t) && (!x.to || x.to > t)).length, R = remPrefs(), rem = REM_KINDS.filter(([k]) => R[k].on).length;
  const ai = typeof aiu === 'function' && aiu(), errs = typeof errList === 'function' ? errList().length : 0, src = recName();
  return grp(LA('You', 'أنت'), [
    typeof acctOn === 'function' && acctOn() ? row('data-a="acctopen"', SET_IC.user, 'var(--upper)', LA('Account', 'الحساب'), a ? a.username : LA('Sign in', 'تسجيل الدخول')) : '',
    row('data-a="syncopen"', IC.cloud, 'var(--ok)', LA('Cloud backup', 'النسخ الاحتياطي السحابي'), syncOn() ? on : off),
    typeof aiOn === 'function' && aiOn() ? row('data-a="aiuse" id="set-ai"', IC.bolt, 'var(--lower)', LA('AI usage', 'استخدام الذكاء الاصطناعي'), ai ? LA(`${ai.used} of ${ai.limit}`, `${ai.used} من ${ai.limit}`) : '') : '',
  ]) + grp(LA('App', 'التطبيق'), [
    pg('home', IC.home, 'var(--upper)', LA(`${Object.keys(HOME_PARTS).filter(homeOn).length} of ${Object.keys(HOME_PARTS).length}`, `${Object.keys(HOME_PARTS).filter(homeOn).length} من ${Object.keys(HOME_PARTS).length}`)),
    pg('bar', SET_IC.bar, 'var(--long)', ''),
    pg('display', SET_IC.look, 'var(--travel)', (isAr() ? 'العربية' : 'English') + ' · ' + unitW()),
    typeof instNeeded === 'function' && instNeeded() ? row('data-a="instopen" id="set-install"', IC.plus, 'var(--ok)', LA('Add to Home Screen', 'أضف إلى الشاشة الرئيسية'), '') : '',
  ]) + grp(LA('Training', 'التمرين'), [
    pg('workouts', IC.train, 'var(--upper)', ''),
    pg('plan', IC.plan, 'var(--lower)', LA('Ends ', 'تنتهي ') + trText(short(S.end))),
    pg('injuries', IC.body, 'var(--cardio)', inj ? LA(`${inj} active`, `${inj} نشطة`) : LA('None', 'لا يوجد')),
  ]) + grp(LA('Health and alerts', 'الصحة والتنبيهات'), [
    pg('recovery', IC.pulse, 'var(--mob)', src === 'Check-in' ? LA('Check-in', 'تسجيل صباحي') : src),
    pg('alerts', SET_IC.bell, 'var(--core)', rem ? LA(`${rem} on`, `${rem} مفعّلة`) : off),
  ]) + grp(LA('Help', 'المساعدة'), [
    row('data-a="tour" id="set-tour"', SET_IC.help, 'var(--upper)', LA('App tour', 'جولة التطبيق'), ''),
    row('data-a="feedback"', IC.pen, 'var(--lower)', LA('Feedback', 'ملاحظات'), ''),
    row('data-a="privacy"', SET_IC.lock, 'var(--ok)', LA('Privacy', 'الخصوصية'), ''),
  ]) + `<div class="grid2 setend"><button class="cta ghost u-m-0" data-a="errlog">${LA('Error log', 'سجل الأخطاء')}${errs ? ` (${errs})` : ''}</button><button class="cta ghost u-m-0 u-tc-bad" data-a="reset">${LA('Reset all', 'إعادة ضبط الكل')}</button></div>
  <p class="muted u-fs-12 u-ta-center u-m-10-0-0">IRON <span data-raw>${typeof SW_VERSION !== 'undefined' ? SW_VERSION : ''}</span></p>`;
}
/* settingsSheet('') = the list, settingsSheet('home') = one page, settingsSheet() = redraw whatever is open */
function settingsSheet(p) {
  const pn = document.getElementById('panel'), cur = pn.querySelector('.sethead'), was = cur ? cur.dataset.p : null;
  if (p === undefined) p = was || '';
  const page = SET_HTML[p] ? p : '', y = was === page ? pn.scrollTop : page ? 0 : UI.setY || 0;
  if (was === '' && page) UI.setY = pn.scrollTop; else if (was === null) UI.setY = 0;
  const title = page ? LA(...SET_PAGE[page]) : LA('Settings', 'الإعدادات');
  openSheet(`<header class="sethead" data-p="${page}">${page ? `<button class="backlink" data-a="setpage" data-v="" aria-label="${esc(LA('Back to settings', 'العودة إلى الإعدادات'))}">${IC.back}</button>` : '<span></span>'}<h4 class="disp">${esc(title)}</h4><button class="backlink setx" data-a="close" aria-label="${esc(LA('Close', 'إغلاق'))}">${setIc('<path d="M6 6l12 12M18 6L6 18"/>')}</button></header><div class="setbody">${page ? SET_HTML[page]() : setMain()}</div>`);
  pn.scrollTop = y;
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v;
  if (a === 'setpage') settingsSheet(v || '');
  else if (a === 'setheme') { applyTheme(v); try { localStorage.setItem(KEY + '-theme', v); } catch (e) { /* private mode */ } settingsSheet(); }
  else if (a === 'homepart' && HOME_PARTS[v]) { homeSet(v); save(); rerender(); settingsSheet('home'); }
  else if (a === 'homereset') { delete prefs().home; save(); rerender(); settingsSheet('home'); }
  else if (a === 'homechk') { const p = prefs(); if (p.homeChk) delete p.homeChk; else p.homeChk = 1; save(); rerender(); }
});
