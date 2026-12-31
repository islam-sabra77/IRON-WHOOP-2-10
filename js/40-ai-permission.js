"use strict";
/* ---------- PERMISSION FOR AI ----------
   Before anything about a person goes to an AI model, IRON says what is sent and to whom, and asks. One clear
   yes covers the AI features on this phone, and it can be taken back in Privacy and your data. Every AI request
   goes through aiFetch, so nothing can be sent without it. (Apple guideline 5.1.2(i) asks for exactly this.) */
const AI_PERM_LS = 'iron-ai-perm';
function aiAllowed() { try { return !!localStorage.getItem(AI_PERM_LS); } catch (e) { return false; } }
function aiPermSet(on) { try { on ? localStorage.setItem(AI_PERM_LS, todayS()) : localStorage.removeItem(AI_PERM_LS); } catch (e) { /* storage full: asked again next time */ } }
let AI_PERM_ASK = null;
function aiAsk() {
  if (aiAllowed()) return Promise.resolve(true);
  if (AI_PERM_ASK) return AI_PERM_ASK;
  return AI_PERM_ASK = new Promise((done) => {
    const el = document.createElement('div'); el.id = 'aiperm'; el.className = 'aiperm'; el.dataset.raw = '';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'aipermh');
    el.innerHTML = `<div class="aipermbox"><h4 class="disp" id="aipermh">${esc(LA('Send this to AI?', 'إرسال هذا إلى الذكاء الاصطناعي؟'))}</h4>
    <p class="u-fs-15">${esc(LA('IRON’s AI answers come from Claude, made by Anthropic. When you use an AI feature, IRON sends Anthropic only what that answer needs:', 'تأتي إجابات الذكاء الاصطناعي في IRON من Claude التابع لشركة Anthropic. عند استخدام ميزة ذكاء اصطناعي، يرسل IRON إلى Anthropic ما تحتاجه الإجابة فقط:'))}</p>
    <ul class="aisoonlist"><li>${esc(LA('your training, recovery, body and food numbers', 'أرقام تمرينك وتعافيك وجسمك وطعامك'))}</li><li>${esc(LA('the question you type or the photo you pick', 'السؤال الذي تكتبه أو الصورة التي تختارها'))}</li><li>${esc(LA('your setup answers, if you ask for an AI plan', 'إجابات الإعداد إذا طلبت خطة بالذكاء الاصطناعي'))}</li></ul>
    <p class="muted u-fs-14">${esc(NATIVE && HK.on ? LA('Never your name, email, password or anything from Apple Health.', 'لا يُرسل اسمك أو بريدك أو كلمة مرورك أو أي شيء من تطبيق صحتي أبدًا.') : LA('Never your name, email or password.', 'لا يُرسل اسمك أو بريدك أو كلمة مرورك أبدًا.'))} <a href="${LA('privacy.html', 'privacy-ar.html')}" target="_blank" rel="noopener">${esc(LA('Privacy policy', 'سياسة الخصوصية'))}</a></p>
    <div class="grid2"><button class="cta ghost u-m-0" data-aiperm="0">${esc(LA('Not now', 'ليس الآن'))}</button><button class="cta u-m-0" data-aiperm="1">${esc(LA('Allow', 'أسمح'))}</button></div></div>`;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-aiperm]'); if (!b) return; ev.stopPropagation(); const yes = b.dataset.aiperm === '1'; if (yes) aiPermSet(true); el.remove(); AI_PERM_ASK = null; done(yes); });
    document.body.appendChild(el); const go = el.querySelector('[data-aiperm="1"]'); if (go) go.focus({ preventScroll: true });
  });
}
async function aiFetch(url, opts) {
  if (!(await aiAsk())) return new Response(JSON.stringify({ error: 'consent' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  return fetch(url, opts);
}
const aiNoMsg = () => LA('Nothing was sent. Try again if you change your mind.', 'لم يُرسل شيء. حاول مجددًا إن غيّرت رأيك.');
/* the switch in Privacy and your data */
const aiPermRow = () => (aiAllowed() ? tgl(LA('AI may use my numbers', 'السماح للذكاء الاصطناعي باستخدام أرقامي'), true, 'data-a="aipermoff"') : '');
document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a="aipermoff"]'); if (!el) return; aiPermSet(false); privacySheet(); toast(LA('AI permission removed', 'أُلغي إذن الذكاء الاصطناعي')); });
