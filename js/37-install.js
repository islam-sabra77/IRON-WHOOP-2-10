"use strict";
/* ---------- ADD TO HOME SCREEN: step-by-step help to install IRON as an app ----------
   Shown only to people using IRON in a phone's browser tab (never once it runs from the Home Screen):
   a small card on Home (after the first-week guide is done or hidden), right after creating an account,
   from Settings, the first-week guide and the last step of the app tour. Android Chrome gets a one-tap
   Install button when the browser offers it. On iPhone the Home Screen app keeps its own storage, so the
   steps say how to bring data across: sign in to your account, or use cloud backup. */
let INST_EVT = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); INST_EVT = e; });
window.addEventListener('appinstalled', () => { INST_EVT = null; S.inst = Object.assign({}, S.inst, { done: Date.now() }); save(); if (UI.tab === 'home') rerender(); });
function instStandalone() { return !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone); }
function instKind() {
  const ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? 'ios-other' : 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}
/* someone on a phone, in a browser tab */
function instNeeded() { return !instStandalone() && instKind() !== 'desktop'; }
function instCardShow() {
  if (!instNeeded() || !S.start) return false;
  const h = (S.inst || {}).hid; if (h && Date.now() - h < 30 * 86_400_000) return false;
  return !(typeof fwShow === 'function' && fwShow()); // the first-week guide already has this step
}
function instCard() {
  if (!instCardShow()) return '';
  return `<div class="card"><div class="ctop"><div><span class="hlab">${esc(LA('Get the app', 'احصل على التطبيق'))}</span><h4 class="disp u-m-2-0-0">${esc(LA('Add IRON to your Home Screen', 'أضف IRON إلى الشاشة الرئيسية'))}</h4></div><button class="mini" data-a="insthide" aria-label="${esc(LA('Hide', 'إخفاء'))}">${esc(LA('Hide', 'إخفاء'))}</button></div>
  <p class="muted u-fs-14 u-m-4-0-8">${esc(LA('It opens full screen like an app, works offline and can ring the rest timer with the phone locked.', 'يفتح بملء الشاشة مثل التطبيق، ويعمل دون اتصال، ويمكنه تشغيل مؤقت الراحة والهاتف مقفل.'))}</p>
  <button class="cta u-c-upper u-m-0" data-a="instopen">${esc(LA('Show me how', 'أرني كيف'))}</button></div>`;
}
function instSettingsHTML() {
  if (!instNeeded()) return '';
  return `<div class="card u-mt-12" id="set-install"><h4 class="disp u-fs-22">${esc(LA('Add IRON to your Home Screen', 'أضف IRON إلى الشاشة الرئيسية'))}</h4><p class="muted u-fs-14 u-m-0-0-8">${esc(LA('Use IRON like an app: full screen, offline, with alerts.', 'استخدم IRON مثل التطبيق: بملء الشاشة، دون اتصال، ومع التنبيهات.'))}</p><button class="cta ghost u-m-0" data-a="instopen">${esc(LA('Show me how', 'أرني كيف'))}</button></div>`;
}
const instSteps = (list) => `<ol class="instol">${list.map((x) => `<li>${x}</li>`).join('')}</ol>`;
function instSheet() {
  const k = instKind(), signedIn = typeof acct === 'function' && acct(), synced = typeof syncOn === 'function' && syncOn();
  const B = (t) => '<b>' + esc(t) + '</b>';
  const ios = instSteps([
    esc(LA('Tap the Share button: the square with an arrow. On newer iPhones it is in the ', 'اضغط زر المشاركة: المربع مع السهم. في أجهزة iPhone الأحدث تجده في قائمة ')) + B('•••') + esc(LA(' menu at the bottom.', ' في الأسفل.')),
    esc(LA('Scroll down and tap ', 'مرّر للأسفل واضغط ')) + B(LA('Add to Home Screen', 'إضافة إلى الشاشة الرئيسية')) + '.',
    esc(LA('Keep ', 'أبقِ ')) + B(LA('Open as Web App', 'فتح كتطبيق ويب')) + esc(LA(' switched on if you see it, then tap ', ' مفعّلًا إن ظهر، ثم اضغط ')) + B(LA('Add', 'إضافة')) + '.',
    esc(LA('Open IRON from the new icon on your Home Screen.', 'افتح IRON من الأيقونة الجديدة على الشاشة الرئيسية.')),
  ]);
  const iosOther = `<p class="u-fs-14">${esc(LA('This browser may not offer Add to Home Screen. Open trainiron.com in Safari, then:', 'قد لا يتيح هذا المتصفح الإضافة إلى الشاشة الرئيسية. افتح trainiron.com في Safari ثم:'))}</p>` + ios;
  const android = instSteps([
    esc(LA('Tap the ', 'اضغط قائمة ')) + B('⋮') + esc(LA(' menu at the top right of Chrome.', ' في أعلى يمين Chrome.')),
    esc(LA('Tap ', 'اضغط ')) + B(LA('Add to Home screen', 'إضافة إلى الشاشة الرئيسية')) + esc(LA(' or ', ' أو ')) + B(LA('Install app', 'تثبيت التطبيق')) + '.',
    esc(LA('Tap ', 'اضغط ')) + B(LA('Install', 'تثبيت')) + esc(LA(', then open IRON from the new icon.', '، ثم افتح IRON من الأيقونة الجديدة.')),
  ]);
  const main = k === 'android' ? android : k === 'ios-other' ? iosOther : ios;
  const other = k === 'android' ? ['iPhone (Safari)', 'iPhone (Safari)', ios] : ['Android (Chrome)', 'Android (Chrome)', android];
  // iPhone keeps the Home Screen app's data apart from Safari's, so say how to bring it across
  const carry = k === 'android' ? '' : `<div class="note u-mt-8"><b>${esc(LA('Your data:', 'بياناتك:'))}</b> ${esc(signedIn
    ? LA('the Home Screen app starts empty on iPhone. Sign in there with your username and password and everything comes back.', 'يبدأ تطبيق الشاشة الرئيسية فارغًا على iPhone. سجّل الدخول فيه باسم المستخدم وكلمة المرور ليعود كل شيء.')
    : synced ? LA('the Home Screen app starts empty on iPhone. Open Settings there, then Cloud backup, and enter your sync code, or sign in if you made an account.', 'يبدأ تطبيق الشاشة الرئيسية فارغًا على iPhone. افتح الإعدادات فيه ثم النسخ الاحتياطي السحابي وأدخل رمز المزامنة، أو سجّل الدخول إن أنشأت حسابًا.')
      : LA('the Home Screen app starts empty on iPhone. Create an account or turn on cloud backup here first, so you can bring your logs across.', 'يبدأ تطبيق الشاشة الرئيسية فارغًا على iPhone. أنشئ حسابًا أو فعّل النسخ الاحتياطي هنا أولًا لتنقل سجلاتك.'))}</div>
    ${!signedIn && !synced ? `<button class="cta ghost" data-a="${typeof acctOn === 'function' && acctOn() ? 'acctopen' : 'syncopen'}">${esc(typeof acctOn === 'function' && acctOn() ? LA('Create an account first', 'أنشئ حسابًا أولًا') : LA('Turn on cloud backup first', 'فعّل النسخ الاحتياطي أولًا'))}</button>` : ''}`;
  openSheet(`<h4 class="disp">${esc(LA('Add IRON to your Home Screen', 'أضف IRON إلى الشاشة الرئيسية'))}</h4>
  ${INST_EVT ? `<button class="cta u-c-upper" data-a="instnow">${esc(LA('Install IRON', 'ثبّت IRON'))}</button><p class="muted u-fs-13 u-m-4-0-8">${esc(LA('Or do it yourself:', 'أو قم بذلك بنفسك:'))}</p>` : ''}
  ${main}${carry}
  <details class="u-mt-12"><summary class="u-fs-14">${esc(LA('On ' + other[0], 'على ' + other[1]))}</summary>${other[2]}</details>
  <button class="cta ghost" data-a="close">${esc(LA('Got it', 'حسنًا'))}</button>`);
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  if (a === 'instopen') instSheet();
  else if (a === 'insthide') { S.inst = Object.assign({}, S.inst, { hid: Date.now() }); save(); rerender(); toast(LA('Hidden. Find it again in Settings.', 'تم الإخفاء. تجده مجددًا في الإعدادات.')); }
  else if (a === 'instnow' && INST_EVT) { const e = INST_EVT; INST_EVT = null; e.prompt(); e.userChoice.then((c) => { if (c && c.outcome === 'accepted') { closeSheet(); toast(LA('IRON is on your Home Screen', 'أصبح IRON على الشاشة الرئيسية')); } }).catch(() => {}); }
});
