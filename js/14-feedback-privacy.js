"use strict";
/* ---------- FEEDBACK and PRIVACY ---------- */
function feedbackSheet(){UI.fb=UI.fb||{kind:'idea'};openSheet(`<h4 class="disp">Send feedback</h4>
  <div class="obrow">${[['idea','Idea'],['problem','Problem'],['love','I like this']].map(([k,l])=>`<button class="obopt ${UI.fb.kind===k?'on':''}" data-a="fbkind" data-v="${k}"><b>${l}</b></button>`).join('')}</div>
  <textarea id="fbtext" rows="5" maxlength="2000" placeholder="${UI.fb.kind==='problem'?'What happened, and what did you expect?':'Tell us more…'}" aria-label="Your feedback" style="width:100%;margin-top:8px">${esc(UI.fb.text||'')}</textarea>
  <p class="muted u-fs-12 u-m-4-0-0">Sent with the screen you were on and your app version, nothing else.</p>
  <button class="cta u-c-upper" data-a="fbsend">Send</button><button class="cta ghost" data-a="close">Cancel</button>`)}
function privacySheet(){const so=typeof syncOn==='function'&&syncOn();openSheet(`<h4 class="disp">Privacy and your data</h4>
  <p class="u-fs-14">Your plan, logs and body data live on this phone. Nothing is sold or shared.</p>
  <ul class="pvl"><li><b>Cloud backup</b> ${so?(typeof acct==='function'&&acct()?'is on. It is encrypted on your phone first. Your account keeps a locked copy of the key so a sign-in or password reset can restore it.':'is on. It is encrypted on your phone first, so the server can’t read it.'):'is off.'}</li>${typeof acct==='function'&&acct()?`<li><b>Your account</b> (${esc(acct().username)}) stores your username, email, a scrambled form of your password and when you last signed in. Delete it from Cloud backup, Account.</li>`:''}
  <li><b>WHOOP</b> ${S.whoop&&S.whoop.connected?'is connected. IRON reads recovery, sleep, strain, workouts and body measurements, and never changes anything in WHOOP.':'is not connected.'}</li>${NATIVE&&HK.on?`<li>${LA('<b>Apple Health</b> is connected. IRON reads HRV, heart rate and sleep and keeps them on this iPhone. They are never sent to AI or used for advertising. A coach sees them only if you switch that on.','<b>تطبيق صحتي</b> متصل. يقرأ IRON تقلب نبض القلب ونبض القلب والنوم ويحفظها على هذا الـ iPhone. لا تُرسل أبدًا إلى الذكاء الاصطناعي ولا تُستخدم للإعلانات. ولا يراها مدرب إلا إذا فعّلت ذلك.')}</li>`:''}
  <li><b>InBody photos</b> are read once to fill in your numbers, then discarded.</li>
  <li><b>Reminders and alerts</b> store only the notification text and time until it is sent.</li></ul>
  <a class="cta ghost" style="text-decoration:none;display:flex;align-items:center;justify-content:center" href="${LA('privacy.html','privacy-ar.html')}" target="_blank" rel="noopener">Read the full privacy policy</a>
  <a class="cta ghost" style="text-decoration:none;display:flex;align-items:center;justify-content:center" href="${LA('terms.html','terms-ar.html')}" target="_blank" rel="noopener">Terms of use</a>
  ${aiPermRow()}
  <button class="cta ghost" data-a="bkfile">Download all my data</button>
  <button class="cta u-c-bad" data-a="wipe1">Delete my data</button>
  <button class="cta ghost" data-a="close">Close</button>`)}
async function wipeAll(){
  const go=(u,o)=>Promise.race([fetch(u,o),new Promise(r=>setTimeout(r,8000))]); // a server that doesn't answer can't stop it
  /* nothing new is saved or backed up from here, and a backup already on its way ends first, so it can't bring the data back */
  PHONE_OFF=true;clearTimeout(SYNC_T);TM=null;toast('Deleting…');for(let i=0;i<40&&SYNC_BUSY;i++)await new Promise(r=>setTimeout(r,250));if(NATIVE)await nQuiet('alertsClear');
  try{if(syncOn())await Promise.race([pkPost('drop'),new Promise(r=>setTimeout(r,8000))])}catch(e){/* none to delete, or no connection */}
  try{if(syncOn()){const{token}=await syncKeys(S.sync.key);await go('/api/sync',{method:'DELETE',headers:{'x-iron-sync':token}})}}catch(e){}
  try{const sub=PUSH_SUB||JSON.parse(localStorage.getItem(PUSH_LS)||'null');if(sub)await go('/api/push?step=reminders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({device:remDevice(),sub,items:[]})})}catch(e){}
  try{if(S.whoop&&S.whoop.connected)await Promise.race([whoopLeave(S.whoop.key),new Promise(r=>setTimeout(r,8000))])}catch(e){}
  try{if(S.oura&&S.oura.connected)await go('/api/oura-data',{method:'DELETE',headers:{'x-iron-key':wKey()}})}catch(e){}
  try{if(S.coach)await go('/api/share?id='+S.coach.id,{method:'DELETE',headers:{'x-share-del':S.coach.del}})}catch(e){}
  for(const L of[S.coachLink,...(typeof cmClients==='function'?cmClients():[])])if(L&&L.id&&L.tok)try{await cmApi('DELETE','id='+L.id,L.tok)}catch(e){/* already ended */}
  try{const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(reg){const s=await reg.pushManager.getSubscription();s&&await s.unsubscribe()}}catch(e){}
  await cvClear();try{const wb=localStorage.getItem(WBYE);localStorage.clear();sessionStorage.clear();if(wb)localStorage.setItem(WBYE,wb)/* only when WHOOP couldn't be told yet; it goes once it has been */}catch(e){}
  try{if(window.caches)for(const k of await caches.keys())await caches.delete(k)}catch(e){}
  location.replace(location.pathname)}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
  if(a==='feedback')feedbackSheet();
  if(a==='privacy')privacySheet();
  if(a==='fbkind'){const t=document.getElementById('fbtext');UI.fb={kind:el.dataset.v,text:t?t.value:''};feedbackSheet()}
  if(a==='fbsend'){const t=document.getElementById('fbtext'),text=(t&&t.value||'').trim();if(text.length<3){toast('Write a few words first');return}
    el.disabled=true;fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:UI.fb.kind,text,tab:UI.tab,v:typeof SW_VERSION!=='undefined'?SW_VERSION:'',ua:navigator.userAgent})})
      .then(r=>{if(!r.ok)throw 0;UI.fb=null;closeSheet();toast('Thanks! Feedback sent')}).catch(()=>{el.disabled=false;toast('Couldn’t send. Check your connection and try again')})}
  if(a==='wipe1'){openSheet(`<h4 class="disp">Delete everything?</h4><p class="u-fs-15">This removes your plan, every logged workout, body data, supplements and habits from this phone${syncOn()?', deletes your cloud backup':''}${S.whoop&&S.whoop.connected?', disconnects WHOOP':''} and stops reminders. It can’t be undone.</p>${syncOn()&&pkSupported()?`<p class="u-fs-15">${esc(typeof acct==='function'&&acct()?LA('IRON passkeys stop working too, so remove them from your phone’s saved passwords. Your account stays, and you can sign in with your password.','تتوقف مفاتيح مرور IRON أيضًا، فاحذفها من كلمات السر المحفوظة على هاتفك. يبقى حسابك، ويمكنك تسجيل الدخول بكلمة المرور.'):LA('IRON passkeys stop working too, so remove them from your phone’s saved passwords.','تتوقف مفاتيح مرور IRON أيضًا، فاحذفها من كلمات السر المحفوظة على هاتفك.'))}</p>`:''}<p class="muted u-fs-14">Tip: download your data first.</p><button class="cta ghost" data-a="bkfile">Download my data</button><button class="cta u-c-bad" data-a="wipe2">Yes, delete everything</button><button class="cta ghost" data-a="close">Keep my data</button>`)}
  if(a==='wipe2')wipeAll();
});
/* ---------- TERMS: agreed on the first setup screen; existing users are asked once ---------- */
const TERMS_V=1;
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el||!el.closest('#onb'))return;
  if(['obnext','obquick','obskip','obfinish','pksignin','oblink','obstart','acctsignup','acctsignin'].includes(el.dataset.a)&&!(S.terms&&S.terms.v>=TERMS_V)){S.terms={v:TERMS_V,at:todayS()};save()}});
function termsCheck(){if(FRESH||(S.terms&&S.terms.v>=TERMS_V))return;
  openSheet(`<h4 class="disp">Before you train</h4><p class="u-fs-15">IRON gives general fitness, recovery and supplement guidance. It is <b>not medical advice</b>. Check with a doctor before a new program or supplement, and stop if you feel chest pain, dizziness or sharp pain.</p>
  <p class="muted u-fs-14">Please read and agree to the <a href="${LA('terms.html','terms-ar.html')}" target="_blank" rel="noopener">Terms of use</a> and <a href="${LA('privacy.html','privacy-ar.html')}" target="_blank" rel="noopener">Privacy policy</a>. You must be 16 or older.</p>
  <button class="cta u-c-upper" data-a="termsok">I agree</button>`)}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a="termsok"]');if(!el)return;S.terms={v:TERMS_V,at:todayS()};save();closeSheet()});
/* ---------- DATA SAFETY ----------
   Everything lives on the phone, and browsers can clear website storage (Safari after weeks unused,
   or when space is low). So: ask the browser to keep IRON's storage, warn loudly if a save fails,
   and keep nudging until encrypted cloud backup is on. */
(async function(){try{if(navigator.storage&&navigator.storage.persist&&!(await navigator.storage.persisted()))await navigator.storage.persist()}catch(e){}})();
let SAVE_WARNED=0;
function saveFailed(e){if(Date.now()-SAVE_WARNED<60000)return;SAVE_WARNED=Date.now();
  if(typeof logError==='function')logError('save failed: '+(e&&e.name),'storage');
  if(typeof toast==='function')toast(syncOn()?'This phone is out of storage. Your cloud backup has your latest data':'This phone is out of storage and IRON couldn’t save. Turn on cloud backup or download your data now')}
function protectCard(){
  if(typeof syncOn!=='function'||syncOn())return'';const t=todayS(),days=Object.keys(S.logs||{}).length;
  if(!days&&!S.prof)return'';if(S.bkNag&&diffD(S.bkNag,t)<14)return'';
  return`<section class="card protect"><div><b>${IC.cloud||''} Your data is only on this phone</b></div>
  <div class="grid2"><button class="cta u-m-0 u-c-upper" data-a="syncopen">Turn on backup</button><button class="cta ghost u-m-0" data-a="bklater">${LA('Later','لاحقًا')}</button></div></section>`}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a="bklater"]');if(!el)return;S.bkNag=todayS();save();rerender()});
