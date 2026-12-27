"use strict";
/* ---------- AI USAGE: each person's monthly AI allowance, and what happens when it runs out ----------
   The server counts uses (a chat answer, meal photo, InBody read or coach review is 1; an AI plan is 2 and the
   first one is free) for a signed-in account by username, or for a guest by this phone. The phone keeps the last
   answer it got so the meter shows offline too, and every AI answer brings the new count with it.
   For now AI comes only with the paid plan: anyone whose allowance is 0 (guests and free accounts) sees the AI
   features marked Coming soon, and tapping one explains, without any AI call. */
const AIU_LS = 'iron-ai-use';
/* the saved count belongs to whoever was signed in when it came: a sign-in or sign-out asks again */
const aiuWho = () => { const a = typeof acct === 'function' && acct(); return (a && a.username) || ''; };
function aiu() { try { const x = JSON.parse(localStorage.getItem(AIU_LS) || 'null'); return x && x.resets > todayS() && (x.u || '') === aiuWho() ? x : null; } catch (e) { return null; } }
/* AI is open to this person when their plan includes any uses this month */
function aiOn() { const st = aiu(); return !!(st && st.limit > 0); }
function aiuSet(x) {
  if (!x || typeof x.limit !== 'number') return;
  const was = aiOn();
  try { localStorage.setItem(AIU_LS, JSON.stringify(Object.assign({}, x, { t: Date.now(), u: aiuWho() }))); } catch (e) { /* storage full: the meter waits for the next answer */ }
  aiuRedraw();
  if (was !== aiOn() && typeof rerender === 'function') rerender(); // AI buttons appear, or go back to Coming soon
}
/* headers for every AI call: this phone's key, and the account's session when signed in */
function aiHeaders() {
  const h = { 'Content-Type': 'application/json', 'x-iron-key': wKey() }, a = typeof acct === 'function' && acct();
  if (a && a.token) h['x-iron-session'] = a.token;
  return h;
}
/* every AI answer, or limit answer, carries the new count */
function aiuNote(j) { if (j && j.ai) aiuSet(j.ai); }
let AIU_BUSY = false;
async function aiuFetch() {
  if (AIU_BUSY || location.protocol === 'file:' || !navigator.onLine) return;
  AIU_BUSY = true;
  try { const r = await fetch('/api/ai-usage', { headers: aiHeaders(), cache: 'no-store' }); if (r.ok) aiuSet(await r.json()); } catch (e) { /* offline: keep the last count */ }
  AIU_BUSY = false;
}
const aiuLoc = () => (isAr() ? 'ar-EG-u-nu-latn' : 'en');
const aiuDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString(aiuLoc(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
const aiuMonth = () => new Date().toLocaleDateString(aiuLoc(), { month: 'long' });
const aiuPlanName = (p) => ({ guest: LA('Guest, no account', 'ضيف بدون حساب'), free: LA('Free account', 'حساب مجاني'), paid: LA('Paid plan', 'خطة مدفوعة') }[p] || '');

/* the message when the month's uses are spent */
function aiLimitMsg(st) {
  st = st || aiu() || {};
  const n = st.limit != null ? st.limit : '', back = st.resets ? aiuDay(st.resets) : LA('the 1st', 'أول الشهر');
  let m = LA(`You’ve used your ${n} AI uses for ${aiuMonth()}. They come back on ${back}.`, `استخدمت مرات الذكاء الاصطناعي الـ${n} لشهر ${aiuMonth()}. تعود في ${back}.`);
  const t = st.tiers || {};
  if (st.plan === 'guest' && t.free && typeof acctOn === 'function' && acctOn()) m += ' ' + LA(`Create a free account to get ${t.free} a month.`, `أنشئ حسابًا مجانيًا لتحصل على ${t.free} مرات شهريًا.`);
  else if (st.plan === 'free' && t.paid) m += ' ' + LA(`Paid plans with ${t.paid} a month are coming soon.`, `الخطط المدفوعة بـ${t.paid} مرة شهريًا قادمة قريبًا.`);
  return m;
}
/* a small line beside AI buttons: nothing while there's plenty, a count near the end, the limit message at zero */
function aiuHintHTML() {
  const st = aiu();
  if (!st) return '<div class="aihint" hidden></div>';
  if (st.left <= 0) return `<div class="aihint aihint-out note" role="status"><span>${esc(aiLimitMsg(st))}</span>${st.plan === 'guest' && typeof acctOn === 'function' && acctOn() ? `<button class="cta u-c-upper u-m-8-0-0" data-a="acctopen">${esc(LA('Create a free account', 'أنشئ حسابًا مجانيًا'))}</button>` : ''}</div>`;
  if (st.left <= 2) return `<div class="aihint muted u-fs-13" role="status">${esc(st.left === 1 ? LA('1 AI use left this month', 'تبقّت مرة واحدة للذكاء الاصطناعي هذا الشهر') : LA(`${st.left} AI uses left this month`, `تبقّت ${st.left} مرات للذكاء الاصطناعي هذا الشهر`))}</div>`;
  return '<div class="aihint" hidden></div>';
}
/* the short line in the More menu */
function aiuSub() {
  const st = aiu();
  return st ? LA(`${st.used} of ${st.limit} this month`, `${st.used} من ${st.limit} هذا الشهر`) : LA('Your monthly AI allowance', 'حصتك الشهرية من الذكاء الاصطناعي');
}
/* the meter: Settings > Your data, and the sheet from More */
function aiuCardHTML() {
  if (!aiOn()) return '';
  const st = aiu();
  const head = `<div class="card u-mt-12 aimeter" id="set-ai"><h4 class="disp u-fs-22 u-m-0-0-6">${IC.bolt} ${esc(LA('AI usage', 'استخدام الذكاء الاصطناعي'))}</h4>`;
  if (!st) { setTimeout(aiuFetch, 0); return head + `<p class="muted u-fs-14 u-m-0">${esc(navigator.onLine ? LA('Checking your AI uses…', 'أتحقق من استخداماتك…') : LA('Your AI uses show here once you’re online.', 'تظهر استخداماتك هنا عند الاتصال بالإنترنت.'))}</p></div>`; }
  const pct = st.limit > 0 ? Math.min(100, Math.round((st.used / st.limit) * 100)) : 100, tone = st.left <= 0 ? 'bad' : pct >= 80 ? 'warn' : 'ok';
  return head + `<p class="aimnum u-m-0"><b class="num">${st.used}</b> <span>${esc(LA(`of ${st.limit} AI uses this month`, `من ${st.limit} مرات للذكاء الاصطناعي هذا الشهر`))}</span></p>
  <div class="aimbar" role="progressbar" aria-valuemin="0" aria-valuemax="${st.limit}" aria-valuenow="${st.used}" aria-label="${esc(LA('AI uses this month', 'استخدامات هذا الشهر'))}"><i class="t-${tone}" style="width:${pct}%"></i></div>
  <p class="muted u-fs-13 u-m-6-0-0">${esc(aiuPlanName(st.plan))} · ${esc(LA('Resets ', 'تتجدد في ') + aiuDay(st.resets))}</p>
  ${st.left <= 0 ? `<div class="note u-mt-8">${esc(aiLimitMsg(st))}</div>` : ''}
  ${st.plan === 'guest' && typeof acctOn === 'function' && acctOn() && st.tiers && st.tiers.free ? `<button class="cta ghost u-m-8-0-0" data-a="acctopen">${esc(LA(`Create a free account for ${st.tiers.free} a month`, `أنشئ حسابًا مجانيًا لتحصل على ${st.tiers.free} شهريًا`))}</button>` : ''}
  <p class="muted u-fs-12_5 u-m-8-0-0">${esc(LA('A chat answer, meal photo, InBody read or coach review uses 1. An AI plan uses 2', 'إجابة المحادثة أو صورة الوجبة أو قراءة InBody أو مراجعة المدرّب تستخدم مرة واحدة. خطة الذكاء الاصطناعي تستخدم مرتين'))}${st.firstPlanFree ? esc(LA(', and your first one is free', '، وخطتك الأولى مجانية')) : ''}. ${esc(LA('Translations don’t count. Training, logging and WHOOP never use any.', 'الترجمة لا تُحتسب. التمرين والتسجيل وبيانات WHOOP لا تستخدم شيئًا.'))}</p></div>`;
}
function aiuSheet() {
  openSheet(`${aiuCardHTML()}<button class="cta ghost" data-a="close">${esc(LA('Close', 'إغلاق'))}</button>`);
  aiuFetch();
}
/* ---------- Coming soon: what free accounts see in place of AI ---------- */
const AI_SOON = () => LA('Coming soon', 'قريبًا');
const aiSoonLine = () => LA('Coming soon with IRON’s paid plan.', 'قريبًا مع خطة IRON المدفوعة.');
const aiSoonPill = () => `<span class="pill aisoon">${esc(AI_SOON())}</span>`;
function aiSoonSheet() {
  openSheet(`<h4 class="disp">${IC.bolt} ${esc(LA('AI coach is coming soon', 'مدرب الذكاء الاصطناعي قادم قريبًا'))}</h4>
  <p class="u-fs-15">${esc(LA('These come with IRON’s paid plan, launching soon:', 'تأتي هذه مع خطة IRON المدفوعة التي تنطلق قريبًا:'))}</p>
  <ul class="aisoonlist">${[['Ask about your training, answered from your own numbers', 'اسأل عن تمرينك واحصل على إجابات من أرقامك'], ['Meal photos turned into calories and macros', 'صور الوجبات تتحول إلى سعرات وعناصر غذائية'], ['InBody sheets read automatically', 'قراءة أوراق InBody تلقائيًا'], ['A weekly coach review', 'مراجعة أسبوعية من المدرب'], ['Plans built by AI from all your answers', 'خطط يبنيها الذكاء الاصطناعي من كل إجاباتك']].map(([e, a]) => `<li>${esc(LA(e, a))}</li>`).join('')}</ul>
  <p class="muted u-fs-13">${esc(LA('Everything else in IRON works as it does now: your plan, logging, recovery and WHOOP.', 'كل ما عدا ذلك في IRON يعمل كما هو: خطتك والتسجيل والتعافي وبيانات WHOOP.'))}</p>
  <button class="cta ghost" data-a="close">${esc(LA('Close', 'إغلاق'))}</button>`);
}
document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a="aisoon"]'); if (el) aiSoonSheet(); });
/* redraw whatever shows the count, without reopening anything */
function aiuRedraw() {
  document.querySelectorAll('.aimeter').forEach((el) => { el.outerHTML = aiuCardHTML(); });
  document.querySelectorAll('.aihint').forEach((el) => { el.outerHTML = aiuHintHTML(); });
  const sub = document.querySelector('[data-a="aiuse"] small'); if (sub) sub.textContent = aiuSub();
}
document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a="aiuse"]'); if (el) aiuSheet(); });
/* a fresh count once a day, or when the month turns, so the meter is right before anyone opens AI */
setTimeout(() => { const st = aiu(); if (!st || Date.now() - (st.t || 0) > 6 * 3600_000) aiuFetch(); }, 1500);
