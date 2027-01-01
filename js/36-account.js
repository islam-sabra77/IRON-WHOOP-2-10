"use strict";
/* ---------- ACCOUNTS: a username and password that bring your IRON to any phone ----------
   An account sits on top of cloud backup. The phone still encrypts everything with its private sync code;
   the account keeps a locked copy of that code so signing in, or a password reset by email, can restore it.
   The password never leaves the phone as typed: it is stretched here (PBKDF2, 600,000 rounds) first.
   The sign-in itself (username, email, session) is kept apart from your training data, in its own key,
   so it never travels inside the backup. Everything stays hidden until the server says accounts are set up. */
const ACCT_LS = 'iron-acct';
let ACCT_ON = null;
function acct() { try { return JSON.parse(localStorage.getItem(ACCT_LS) || 'null'); } catch (e) { return null; } }
function acctSave(a) { try { a ? localStorage.setItem(ACCT_LS, JSON.stringify(a)) : localStorage.removeItem(ACCT_LS); } catch (e) { /* storage full: stays signed in for this visit only */ } }
function acctOn() { return ACCT_ON === true; }
/* whether accounts are switched on: a yes is kept 12 hours between visits, a no only 10 minutes, so turning accounts on shows up fast */
const ACCT_ON_LS = 'iron-acct-on';
try { const c = JSON.parse(localStorage.getItem(ACCT_ON_LS) || 'null'); if (c && typeof c.v === 'boolean') ACCT_ON = c.v; } catch (e) { /* ask the server */ }
async function acctStatus() {
  if (location.protocol === 'file:') { ACCT_ON = false; return; }
  try { const c = JSON.parse(localStorage.getItem(ACCT_ON_LS) || 'null'); if (c && Date.now() - c.t < (c.v ? 12 * 3600_000 : 10 * 60_000)) return; } catch (e) { /* ask the server */ }
  try { const r = await fetch('/api/account?step=status', { method: 'POST', cache: 'no-store' }); const j = await r.json(); ACCT_ON = !!(r.ok && j.enabled); localStorage.setItem(ACCT_ON_LS, JSON.stringify({ v: ACCT_ON, t: Date.now() })); } catch (e) { ACCT_ON = ACCT_ON === true; }
}
async function acctPost(step, body) {
  const a = acct(), h = { 'Content-Type': 'application/json' };
  if (a && a.token) h['x-iron-session'] = a.token;
  const r = await fetch('/api/account?step=' + step, { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ lang: isAr() ? 'ar' : 'en' }, body || {})) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'http ' + r.status), { code: j.error || 'http_' + r.status, info: j });
  return j;
}
async function pwVerifier(username, pw) {
  const k = await crypto.subtle.importKey('raw', TXT.encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return u82hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: TXT.encode('iron-account-v1:' + username.trim().toLowerCase()), iterations: 600000 }, k, 256));
}
const ACCT_COMMON = ['password', 'password1', 'password12', 'password123', '1234567890', '12345678910', 'qwertyuiop', '1q2w3e4r5t', 'iloveyou12', 'football12', 'trainiron1', 'ironiron12', '0123456789', 'abcdefghij', 'qwerty1234', 'aaaaaaaaaa', 'welcome123'];
function pwProblem(pw, username) {
  if (pw.length < 10) return LA('Use at least 10 characters.', 'استخدم 10 أحرف على الأقل.');
  const l = pw.toLowerCase();
  if (ACCT_COMMON.includes(l) || /^(.)\1+$/.test(pw) || (username && l.includes(username.toLowerCase()))) return LA('That password is too easy to guess. Try a short sentence or a few words.', 'كلمة المرور هذه سهلة التخمين. جرّب جملة قصيرة أو بضع كلمات.');
  return null;
}
const ACCT_ERR = {
  bad_username: ['Usernames are 3 to 20 letters or numbers, and can use _ or .', 'اسم المستخدم من 3 إلى 20 حرفًا أو رقمًا، ويمكن أن يحتوي على _ أو .'],
  username_taken: ['That username is taken. Try another.', 'اسم المستخدم هذا مستخدَم. جرّب اسمًا آخر.'],
  bad_email: ['Check the email address.', 'تحقق من البريد الإلكتروني.'],
  email_taken: ['That email already has an IRON account. Sign in instead, or reset the password.', 'هذا البريد لديه حساب IRON. سجّل الدخول أو أعد تعيين كلمة المرور.'],
  mail_failed: ['We couldn’t send the email just now. Try again in a minute.', 'تعذّر إرسال البريد الآن. حاول بعد دقيقة.'],
  wrong: ['That username or password isn’t right.', 'اسم المستخدم أو كلمة المرور غير صحيحة.'],
  locked: ['Too many tries. Wait 15 minutes, or reset your password.', 'محاولات كثيرة. انتظر 15 دقيقة أو أعد تعيين كلمة المرور.'],
  wrong_code: ['That code isn’t right. Check the latest email.', 'الرمز غير صحيح. تحقق من أحدث رسالة.'],
  expired: ['That code has expired. Ask for a new one.', 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.'],
  too_many: ['Too many wrong codes. Ask for a new one.', 'رموز خاطئة كثيرة. اطلب رمزًا جديدًا.'],
  too_many_emails: ['We’ve sent several emails already. Wait an hour and try again.', 'أرسلنا عدة رسائل بالفعل. انتظر ساعة وحاول مجددًا.'],
  rate_limited: ['Too many tries from this phone. Wait a minute.', 'محاولات كثيرة من هذا الهاتف. انتظر دقيقة.'],
  signed_out: ['You were signed out. Sign in again.', 'تم تسجيل خروجك. سجّل الدخول مرة أخرى.'],
  not_set_up: ['Accounts aren’t switched on yet.', 'الحسابات غير مفعّلة بعد.'],
};
const acctErr = (e) => { const m = ACCT_ERR[e && e.code]; return m ? LA(m[0], m[1]) : LA('Something went wrong. Check your connection and try again.', 'حدث خطأ. تحقق من اتصالك وحاول مجددًا.'); };
const aval = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
function acctBusy(on) { document.querySelectorAll('#panel [data-acct-go], #onb [data-acct-go]').forEach((b) => { b.disabled = on; }); }
function acctMsg(t, ok) { const el = document.getElementById('acctmsg'); if (el) { el.textContent = t || ''; el.className = 'note u-mt-8 ' + (ok ? 'u-c-ok' : 'u-c-bad'); el.hidden = !t; } }
const field = (id, label, type, ac, extra) => `<label class="fl2" for="${id}">${esc(label)}</label><input id="${id}" type="${type}" autocomplete="${ac}" autocapitalize="off" spellcheck="false" ${extra || ''}>`;
const acctHasData = () => !!(S.logs && Object.keys(S.logs).length);

/* ---------- the account sheet ---------- */
function acctSheet(view) {
  const a = acct();
  UI.av = view || UI.av || (a ? 'me' : 'signup');
  if (a && !['me', 'pw', 'del', 'out', 'outfail'].includes(UI.av)) UI.av = 'me';
  if (!a && ['me', 'pw', 'del', 'out', 'outfail'].includes(UI.av)) UI.av = 'signup';
  const pg = !!(UI.ob && UI.ob.auth); // drawn as a full page on the first screen, not as a sheet
  if (pg && UI.av === 'me') { obAuthDone(); return; }
  if (pg) UI.ob.auth = UI.av;
  const v = UI.av, msg = '<div id="acctmsg" class="note u-mt-8" hidden></div>', back = `<button class="cta ghost" data-a="syncopen">${esc(LA('Back', 'رجوع'))}</button>`;
  let h = '';
  if (v === 'me') {
    h = `<div class="note u-c-ok"><b>${esc(LA('Signed in as', 'مسجّل باسم'))} ${esc(a.username)}</b><br>${esc(a.email || '')}</div>
    ${!pkSupported() ? '' : S.sync && S.sync.pk && S.sync.pk.u === a.username ? `<p class="muted u-fs-14 u-m-8-0-0">${esc(LA('Passkey added. Use it on the first screen to sign in.', 'أُضيف مفتاح المرور. استخدمه في الشاشة الأولى لتسجيل الدخول.'))}</p>` : `<button class="cta ghost" data-a="pkreg">${esc(LA('Add a passkey', 'إضافة مفتاح مرور'))}</button>`}
    <button class="cta ghost" data-a="acctview" data-v="pw">${esc(LA('Change password', 'تغيير كلمة المرور'))}</button>
    <button class="cta ghost" data-a="acctview" data-v="out">${esc(LA('Sign out on this phone', 'تسجيل الخروج من هذا الهاتف'))}</button>
    <button class="cta ghost u-tc-bad" data-a="acctview" data-v="del">${esc(LA('Delete my account', 'حذف حسابي'))}</button>`;
  } else if (v === 'pw') {
    h = `${field('apwold', LA('Current password', 'كلمة المرور الحالية'), 'password', 'current-password')}${field('apwnew', LA('New password', 'كلمة المرور الجديدة'), 'password', 'new-password', 'minlength="10"')}
    ${msg}<button class="cta u-c-upper" data-a="acctpw" data-acct-go>${esc(LA('Save new password', 'حفظ كلمة المرور الجديدة'))}</button>
    <p class="muted u-fs-12 u-m-4-0-0">${esc(LA('Your other phones will be signed out.', 'سيتم تسجيل خروج هواتفك الأخرى.'))}</p>`;
  } else if (v === 'out') {
    h = `<p class="u-fs-15">${esc(LA('Your training is saved to your account and removed from this phone. Sign in any time to bring it back.', 'يُحفظ تدريبك في حسابك ويُزال من هذا الهاتف. سجّل الدخول في أي وقت لاستعادته.'))}</p>${msg}
    <button class="cta u-c-upper" data-a="acctout" data-acct-go>${esc(LA('Sign out', 'تسجيل الخروج'))}</button>
    <button class="cta ghost" data-a="acctview" data-v="me" data-acct-go>${esc(LA('Stay signed in', 'البقاء مسجّلًا'))}</button>`;
  } else if (v === 'outfail') {
    const at = S.sync && S.sync.at && new Date(S.sync.at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    h = `<p class="u-fs-15">${esc(LA('Your latest training couldn’t be saved to your account, so you’re still signed in and nothing was removed.', 'تعذّر حفظ آخر تدريباتك في حسابك، لذا ما زلت مسجّلًا ولم يُحذف شيء.'))}</p>${msg}
    <button class="cta u-c-upper" data-a="acctout" data-acct-go>${esc(LA('Try again', 'حاول مجددًا'))}</button>
    <button class="cta ghost" data-a="bkfile">${esc(LA('Download my data', 'نزّل بياناتي'))}</button>
    <button class="cta ghost u-tc-bad" data-a="acctoutany" data-acct-go>${esc(LA('Sign out and lose the latest', 'الخروج وفقدان الأحدث'))}</button>
    <p class="muted u-fs-12 u-m-4-0-0">${esc(at ? LA('Last saved ', 'آخر حفظ ') + at : LA('Nothing is saved to your account yet.', 'لم يُحفظ شيء في حسابك بعد.'))}</p>`;
  } else if (v === 'del') {
    h = `<p class="u-fs-15">${esc(LA('This deletes your IRON account and cloud backup, disconnects WHOOP and removes IRON’s data from this phone. It can’t be undone.', 'يحذف هذا حساب IRON والنسخة الاحتياطية السحابية، ويفصل WHOOP، ويزيل بيانات IRON من هذا الهاتف. لا يمكن التراجع عن ذلك.'))}</p>
    <button class="cta ghost" data-a="bkfile">${esc(LA('Download my data first', 'نزّل بياناتي أولًا'))}</button>
    ${field('adelpw', LA('Password', 'كلمة المرور'), 'password', 'current-password')}${msg}
    <button class="cta u-c-bad" data-a="acctdel" data-acct-go>${esc(LA('Delete my account', 'حذف حسابي'))}</button>`;
  } else if (v === 'verify') {
    const p = UI.apend || {};
    h = `<p class="u-fs-15">${esc(LA('We sent a 6-digit code to', 'أرسلنا رمزًا من 6 أرقام إلى'))} <b>${esc(p.email || LA('your email', 'بريدك'))}</b></p>
    ${field('acode', LA('Code', 'الرمز'), 'text', 'one-time-code', 'inputmode="numeric" maxlength="6" class="num"')}${msg}
    <button class="cta u-c-upper" data-a="acctverify" data-acct-go>${esc(LA('Confirm', 'تأكيد'))}</button>
    <button class="cta ghost" data-a="acctresend" data-acct-go>${esc(LA('Send a new code', 'أرسل رمزًا جديدًا'))}</button>
    <p class="muted u-fs-12 u-m-4-0-0">${esc(LA('Not there? Check spam.', 'لم يصلك؟ تحقق من البريد العشوائي.'))}</p>`;
  } else if (v === 'signin') {
    h = `${field('ainuser', LA('Username', 'اسم المستخدم'), 'text', 'username')}${field('ainpw', LA('Password', 'كلمة المرور'), 'password', 'current-password')}${msg}
    <button class="cta u-c-upper" data-a="acctin" data-acct-go>${esc(LA('Sign in', 'تسجيل الدخول'))}</button>
    <button class="linkbtn" style="display:block;margin:8px auto" data-a="acctview" data-v="forgot">${esc(LA('Forgot password?', 'نسيت كلمة المرور؟'))}</button>
    ${pkSupported() ? `<button class="cta ghost" data-a="pksignin">${esc(LA('Use a passkey', 'استخدم مفتاح المرور'))}</button>` : ''}
    ${pg ? '' : `<button class="linkbtn" style="display:block;margin:4px auto" data-a="acctview" data-v="signup">${esc(LA('New here? Create an account', 'جديد هنا؟ أنشئ حسابًا'))}</button>`}`;
  } else if (v === 'forgot') {
    h = `${field('afid', LA('Username or email', 'اسم المستخدم أو البريد'), 'text', 'username')}${msg}
    <button class="cta u-c-upper" data-a="acctforgot" data-acct-go>${esc(LA('Email me a code', 'أرسل لي رمزًا'))}</button>
    <button class="linkbtn" style="display:block;margin:8px auto" data-a="acctview" data-v="signin">${esc(LA('Back to sign in', 'العودة لتسجيل الدخول'))}</button>`;
  } else if (v === 'reset') {
    h = `<p class="u-fs-14">${esc(LA('If there’s an account for', 'إن وُجد حساب لـ'))} <b>${esc((UI.areset || {}).id || '')}</b>, ${esc(LA('a code is on its way.', 'فالرمز في الطريق.'))}</p>
    ${field('arcode', LA('Code', 'الرمز'), 'text', 'one-time-code', 'inputmode="numeric" maxlength="6" class="num"')}${field('arpw', LA('New password', 'كلمة المرور الجديدة'), 'password', 'new-password', `minlength="10" placeholder="${esc(LA('At least 10 characters', '10 أحرف على الأقل'))}"`)}${msg}
    <button class="cta u-c-upper" data-a="acctreset" data-acct-go>${esc(LA('Reset and sign in', 'إعادة التعيين وتسجيل الدخول'))}</button>
    <button class="linkbtn" style="display:block;margin:8px auto" data-a="acctforgot" data-acct-go>${esc(LA('Send a new code', 'أرسل رمزًا جديدًا'))}</button>`;
  } else {
    h = `${pg ? '' : `<p class="u-fs-14">`}${pg ? '' : esc(LA('Pick a username and password to sign in on any phone. Your logs, plan and WHOOP connection come with you.', 'اختر اسم مستخدم وكلمة مرور لتسجيل الدخول من أي هاتف. تنتقل معك سجلاتك وخطتك وربط WHOOP.'))}${pg ? '' : '</p>'}
    ${field('aupuser', LA('Username', 'اسم المستخدم'), 'text', 'username', 'maxlength="20"')}${field('aupemail', pg ? LA('Email', 'البريد الإلكتروني') : LA('Email (for your code and password resets)', 'البريد (للرمز وإعادة تعيين كلمة المرور)'), 'email', 'email', 'maxlength="254"')}
    ${field('auppw', pg ? LA('Password', 'كلمة المرور') : LA('Password (at least 10 characters)', 'كلمة المرور (10 أحرف على الأقل)'), 'password', 'new-password', 'minlength="10"' + (pg ? ` placeholder="${esc(LA('At least 10 characters', '10 أحرف على الأقل'))}"` : ''))}${msg}
    <button class="cta u-c-upper" data-a="acctup" data-acct-go>${esc(LA('Create account', 'إنشاء حساب'))}</button>
    ${pg ? '' : `<p class="muted u-fs-12 u-m-4-0-0">${esc(LA('We’ll email you a code to confirm. Your training is backed up to your account.', 'سنرسل لك رمزًا للتأكيد. وتُحفظ نسخة من تمارينك في حسابك.'))}</p>`}
    ${pg ? '' : `<button class="linkbtn" style="display:block;margin:8px auto" data-a="acctview" data-v="signin">${esc(LA('Already have an account? Sign in', 'لديك حساب؟ سجّل الدخول'))}</button>`}`;
  }
  const title = { me: ['Your account', 'حسابك'], pw: ['Change password', 'تغيير كلمة المرور'], del: ['Delete your account?', 'حذف حسابك؟'], out: ['Sign out?', 'تسجيل الخروج؟'], outfail: ['Not signed out yet', 'لم يتم تسجيل الخروج بعد'], verify: ['Check your email', 'تحقق من بريدك'], signin: ['Sign in', 'تسجيل الدخول'], forgot: ['Reset your password', 'إعادة تعيين كلمة المرور'], reset: ['Reset your password', 'إعادة تعيين كلمة المرور'], signup: ['Create your account', 'أنشئ حسابك'] }[v];
  // on the first screens the tab and the button already say what the form does, so the title doesn't repeat them
  const big = { signup: ['Make it official.', 'خلّيها رسمية.'], signin: ['Back for more.', 'يلا نكمّل.'] }[v] || title;
  if (pg) { obAuthDraw(v, LA(big[0], big[1]), h); return; }
  openSheet(`<h4 class="disp">${esc(LA(title[0], title[1]))}</h4>${h}${back}`);
}
/* the line that goes on the cloud backup sheet and in Settings */
function acctCardHTML() {
  if (!acctOn()) return '';
  const a = acct();
  return `<button class="card setlink u-mt-12" data-a="acctopen"><h4 class="disp u-fs-22 u-m-0">${IC.check} ${esc(a ? LA('Account', 'الحساب') : LA('Create account or sign in', 'إنشاء حساب أو تسجيل الدخول'))} ›</h4><span class="muted u-fs-14">${a ? esc(LA('Signed in as ', 'مسجّل باسم ') + a.username) : esc(LA('Your training on any phone.', 'تدريبك على أي هاتف.'))}</span></button>`;
}

/* ---------- actions ---------- */
async function acctSignUp() {
  const name = aval('aupuser').trim(), email = aval('aupemail').trim(), pw = aval('auppw');
  if (!/^[A-Za-z0-9][A-Za-z0-9_.]{2,19}$/.test(name)) return acctMsg(acctErr({ code: 'bad_username' }));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return acctMsg(acctErr({ code: 'bad_email' }));
  const p = pwProblem(pw, name); if (p) return acctMsg(p);
  acctBusy(true); acctMsg(LA('Creating your account…', 'جارٍ إنشاء حسابك…'), true);
  try {
    if (!syncOn()) { S.sync = Object.assign({ last: 0 }, S.sync, { on: true, key: (S.sync && S.sync.key) || newSyncKey() }); save(); syncNow(false); }
    await acctPost('signup', { username: name, email, verifier: await pwVerifier(name, pw), syncKey: S.sync.key });
    UI.apend = { username: name, email }; acctSheet('verify');
  } catch (e) { acctBusy(false); acctMsg(acctErr(e)); }
}
async function acctVerify() {
  const p = UI.apend || {}, code = aval('acode').replace(/\D/g, '');
  if (code.length !== 6) return acctMsg(LA('Enter the 6-digit code.', 'أدخل الرمز المكوّن من 6 أرقام.'));
  acctBusy(true);
  try {
    const j = await acctPost('verify', { username: p.username, code });
    UI.apend = null; await acctSignedIn(j, null);
    toast(LA('Email confirmed. Your account is ready.', 'تم تأكيد البريد. حسابك جاهز.'));
    if (!UI.ob && typeof instNeeded === 'function' && instNeeded()) setTimeout(instSheet, 600); // next step on a phone: put IRON on the Home Screen
  } catch (e) { acctBusy(false); acctMsg(acctErr(e)); }
}
async function acctResend() {
  const p = UI.apend || {}; acctBusy(true);
  try { await acctPost('resend', { username: p.username }); acctBusy(false); acctMsg(LA('New code sent.', 'تم إرسال رمز جديد.'), true); } catch (e) { acctBusy(false); acctMsg(acctErr(e)); }
}
/* After sign-in on this phone: keep the session, then bring the account's backup here when it isn't already. */
async function acctSignedIn(j, syncKey) {
  acctSave({ token: j.token, username: j.username, email: j.email, fp: syncKey ? (await syncKeys(syncKey)).token.slice(0, 16) : (syncOn() ? (await syncKeys(S.sync.key)).token.slice(0, 16) : '') });
  if (syncKey && !(syncOn() && S.sync.key === syncKey)) {
    let remote = null; try { remote = await syncFetch(syncKey); } catch (e) { /* offline: the backup comes across on the next sync */ }
    if (remote) {
      if (acctHasData() && !window.confirm(LA('Replace the data on this phone with your account’s backup from ', 'استبدال البيانات على هذا الهاتف بنسخة حسابك من ') + new Date(remote.updated).toLocaleString() + '?')) {
        await acctSignOutQuiet(); toast(LA('Not signed in. Nothing changed on this phone.', 'لم يتم تسجيل الدخول. لم يتغير شيء على هذا الهاتف.')); acctSheet('signin'); return;
      }
      await syncLink(syncKey, true); return; // reloads with the backup
    }
    S.sync = { on: true, key: syncKey, last: 0 }; save(); syncNow(true);
  }
  UI.av = 'me'; acctSheet('me');
}
async function acctSignIn() {
  const name = aval('ainuser').trim(), pw = aval('ainpw');
  if (!name || !pw) return acctMsg(LA('Enter your username and password.', 'أدخل اسم المستخدم وكلمة المرور.'));
  acctBusy(true); acctMsg(LA('Signing in…', 'جارٍ تسجيل الدخول…'), true);
  try {
    const j = await acctPost('login', { username: name, verifier: await pwVerifier(name, pw) });
    await acctSignedIn(j, j.syncKey);
  } catch (e) {
    acctBusy(false);
    if (e.code === 'unverified') { UI.apend = { username: name, email: e.info && e.info.email }; acctSheet('verify'); try { await acctPost('resend', { username: name }); } catch (_) { /* the code from sign-up may still work */ } return; }
    acctMsg(acctErr(e));
  }
}
async function acctForgot() {
  const id = (aval('afid') || (UI.areset || {}).id || '').trim();
  if (id.length < 3) return acctMsg(LA('Enter your username or email.', 'أدخل اسم المستخدم أو البريد.'));
  acctBusy(true);
  try { await acctPost('reset-start', { id }); UI.areset = { id }; acctSheet('reset'); } catch (e) { acctBusy(false); acctMsg(acctErr(e)); }
}
async function acctReset() {
  const id = (UI.areset || {}).id || '', code = aval('arcode').replace(/\D/g, ''), pw = aval('arpw');
  if (code.length !== 6) return acctMsg(LA('Enter the 6-digit code.', 'أدخل الرمز المكوّن من 6 أرقام.'));
  acctBusy(true);
  try {
    const c = await acctPost('reset-code', { id, code });
    const p = pwProblem(pw, c.username); if (p) { acctBusy(false); acctMsg(p); return; }
    const j = await acctPost('reset-finish', { ticket: c.ticket, verifier: await pwVerifier(c.username, pw) });
    UI.areset = null; toast(LA('Password changed. You’re signed in.', 'تم تغيير كلمة المرور. أنت مسجّل الدخول.'));
    await acctSignedIn(j, j.syncKey);
  } catch (e) { acctBusy(false); acctMsg(acctErr(e)); }
}
async function acctPassword() {
  const a = acct(), old = aval('apwold'), nw = aval('apwnew');
  const p = pwProblem(nw, a.username); if (p) return acctMsg(p);
  acctBusy(true);
  try { await acctPost('password', { verifier: await pwVerifier(a.username, old), next: await pwVerifier(a.username, nw) }); toast(LA('Password changed', 'تم تغيير كلمة المرور')); acctSheet('me'); }
  catch (e) { acctBusy(false); if (e.code === 'signed_out') { acctSave(null); } acctMsg(acctErr(e)); }
}
async function acctSignOutQuiet() { if (!acct()) return; try { await acctPost('logout'); } catch (e) { /* signed out here either way */ } acctSave(null); }
/* true only when the account can bring back everything that is on this phone right now */
async function acctSaved() {
  if (!syncOn() || !navigator.onLine) return false;
  const pause = (ms) => new Promise((r) => setTimeout(r, ms)), upTo = (p, ms) => Promise.race([p.catch(() => false), pause(ms).then(() => false)]);
  const a = acct(), fp = (await syncKeys(S.sync.key)).token.slice(0, 16);
  if (!a) return false;
  if (fp !== a.fp && !(await upTo(acctPost('synckey', { syncKey: S.sync.key }).then(() => true), 15000))) return false; // the account must hold this backup's key
  for (let go = 0; go < 3; go++) { // something saved while the backup was on its way needs one more round
    for (let i = 0; i < 40 && SYNC_BUSY; i++) await pause(250); // a backup is already on its way
    if (!(await upTo(syncNow(false), 25000))) return false;
    if ((S._u || 0) <= (S.sync.last || 0)) return true;
  }
  return false;
}
/* Signing out empties this phone: first everything goes to the account, and if that fails nothing is removed. */
async function acctSignOut(any) {
  acctBusy(true); acctMsg(LA('Saving your training…', 'جارٍ حفظ تدريبك…'), true);
  if (!any && !(await acctSaved())) { acctSheet('outfail'); return; }
  PHONE_OFF = true; clearTimeout(SYNC_T); // from here the saved copy is the last word
  try { await Promise.race([acctPost('logout'), new Promise((r) => setTimeout(r, 6000))]); } catch (e) { /* signed out here either way */ }
  await phoneClear();
}
/* removes everyone's data from this phone only: the account, its backup and its WHOOP connection stay as they are */
async function phoneClear() {
  PHONE_OFF = true; clearTimeout(SYNC_T); TM = null;
  const lang = prefs().lang, keep = ['iron-acct-on', 'iron-usage-id', 'iron-seen', 'iron-wbye', KEY + '-theme'].map((k) => [k, localStorage.getItem(k)]);
  if (NATIVE) { await nQuiet('alertsClear'); wakeOff(); } else {
    const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 4000))]);
    try { const sub = PUSH_SUB || JSON.parse(localStorage.getItem(PUSH_LS) || 'null'); if (sub) await soon(fetch('/api/push?step=reminders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: remDevice(), sub, items: [] }) })); } catch (e) { /* offline: they stop once the phone's address is gone */ }
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(), s = reg && reg.pushManager && await reg.pushManager.getSubscription(); if (s) await soon(s.unsubscribe()); } catch (e) { /* never had alerts */ }
  }
  await cvClear();
  try { localStorage.clear(); keep.forEach(([k, v]) => { if (v != null) localStorage.setItem(k, v); }); if (lang) localStorage.setItem('iron-lang', lang); sessionStorage.setItem('iron-toast', LA('Signed out', 'تم تسجيل الخروج')); sessionStorage.setItem('iron-intro', '1'); } catch (e) { /* storage blocked: nothing was kept */ }
  location.replace(location.pathname);
}
/* the first screen, opened from Settings by someone without an account */
function acctFirst() { closeSheet(); openOnboarding(); UI.ob.from = 'settings'; UI.ob.land = true; drawOb(); }
/* No guests: someone using IRON without an account, while accounts are switched on, is asked to create one or sign in.
   Only while online (sign-up needs the server), so nobody is locked out of their training offline. */
function acctGateNeeded() { return !(NATIVE && NAPP.guests) && acctOn() && !acct() && !UI.fresh && navigator.onLine && location.protocol !== 'file:'; }
function acctGate() {
  if (UI.ob || !acctGateNeeded() || typeof openOnboarding !== 'function') return;
  openOnboarding(); UI.ob.gate = true; UI.ob.land = true; drawOb();
}
window.addEventListener('online', () => setTimeout(acctGate, 500));
async function acctDelete() {
  const a = acct(), pw = aval('adelpw');
  if (!pw) return acctMsg(LA('Enter your password.', 'أدخل كلمة المرور.'));
  acctBusy(true);
  try { await acctPost('delete', { verifier: await pwVerifier(a.username, pw) }); acctSave(null); await wipeAll(); }
  catch (e) { acctBusy(false); acctMsg(acctErr(e)); }
}
/* If this phone's backup code changed while signed in (for example a sync code was linked), update the account. */
async function acctKeepInStep() {
  const a = acct(); if (!a || !syncOn()) return;
  const fp = (await syncKeys(S.sync.key)).token.slice(0, 16); if (fp === a.fp) return;
  try { await acctPost('synckey', { syncKey: S.sync.key }); a.fp = fp; acctSave(a); } catch (e) { if (e.code === 'signed_out') acctSave(null); }
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  if (a === 'acctopen') { if (acct()) acctSheet('me'); else acctFirst(); }
  else if (a === 'acctsignin') { if (UI.ob && (UI.fresh || UI.ob.gate || UI.ob.from) && typeof obAuth === 'function') obAuth('signin'); else { if (typeof closeOnboarding === 'function') closeOnboarding(); acctSheet('signin'); } }
  else if (a === 'acctsignup') { if (UI.ob && typeof obAuth === 'function') obAuth('signup'); else acctSheet('signup'); }
  else if (a === 'acctview') acctSheet(el.dataset.v);
  else if (a === 'acctup') acctSignUp();
  else if (a === 'acctverify') acctVerify();
  else if (a === 'acctresend') acctResend();
  else if (a === 'acctin') acctSignIn();
  else if (a === 'acctforgot') acctForgot();
  else if (a === 'acctreset') acctReset();
  else if (a === 'acctpw') acctPassword();
  else if (a === 'acctout') acctSignOut();
  else if (a === 'acctoutany') acctSignOut(true);
  else if (a === 'acctdel') acctDelete();
});
acctStatus().then(() => { if (!acctOn()) return; setTimeout(acctKeepInStep, 3000); setTimeout(acctGate, 600);
  // the first questionnaire screen may have been drawn before the server answered: draw it again with the sign-in link
  if (UI.ob && UI.ob.land && typeof drawOb === 'function' && !document.querySelector('#onb [data-a="acctsignin"]')) drawOb(); });
