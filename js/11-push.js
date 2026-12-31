"use strict";
/* =====================================================================
   BACKGROUND ALERTS (Web Push)
   A web app can't keep its own timer running once the phone locks or the app
   is in the background. So when a rest timer starts, the phone tells your
   server when each alert is due and the server sends a push notification at
   that second. The same channel delivers reminders.
   On iPhone this needs IRON added to the Home Screen and notifications allowed.
   ===================================================================== */
const PUSH_LS='iron-push-sub';
const pushSupported=()=>NATIVE||'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&location.protocol!=='file:';
function b64uToU8(s){const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
let PUSH_SUB=null;
async function pushSub(ask){
  if(!pushSupported()||!prefs().alerts)return null;
  if(NATIVE)return nAlertsOn(ask);
  if(PUSH_SUB)return PUSH_SUB;
  if(Notification.permission==='default'&&ask){try{await Notification.requestPermission()}catch(e){}}
  if(Notification.permission!=='granted')return null;
  try{const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
    if(!sub){const r=await fetch('/api/push?step=key',{cache:'no-store'});if(!r.ok)return null;const{publicKey}=await r.json();sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64uToU8(publicKey)})}
    PUSH_SUB=sub.toJSON();try{localStorage.setItem(PUSH_LS,JSON.stringify(PUSH_SUB))}catch(_){}return PUSH_SUB}catch(e){logError&&logError('push subscribe: '+(e&&e.message),'push');return null}
}
/* ---------- what the alerts say ----------
   Short, modern and motivating, in the phone's language. Each kind has a few versions that take turns. */
const turn=(list,n)=>list[((n%list.length)+list.length)%list.length];
/* the timer's phase i has just ended: say what to do now */
function timerWords(tm,i){
  const p=tm.phases[i]||{l:''},nx=tm.phases[i+1],n=tm.n||0,set=/^Set (\d+)/.exec(p.l),name=x=>trText(String(x||'').replace(/ \(?\d+\/\d+\)?$/,''));
  if(nx){const l=name(nx.l),hard=/^Hard/.test(nx.l),easy=/^(Easy|Cool)/.test(nx.l);
    return hard?{title:LA('Push now.','أقصى جهد الآن.'),body:LA(nx.l.replace(/^Hard (\d+)\/(\d+)/,'Round $1 of $2')+'. Give it everything.',nx.l.replace(/^Hard (\d+)\/(\d+)/,'الجولة $1 من $2')+'. أعطها كل ما لديك.')}
      :easy?{title:LA('Breathe.','خذ نفسًا.'),body:LA('You earned this one.','تستحق هذه الراحة.')}
      :/ side$/.test(nx.l)?{title:LA('Switch sides.','بدّل الجانب.'),body:LA(nx.l+'. Same focus.',(/^Right/.test(nx.l)?'الجانب الأيمن':'الجانب الأيسر')+'. بنفس التركيز.')}
      :{title:LA(l+'. Go.',l+'. يلا.'),body:LA('Keep the rhythm.','حافظ على الإيقاع.')}}
  if(tm.title==='Rest'){const title=turn([LA('Back to it.','يلا نكمّل.'),LA('Your turn.','دورك الآن.'),LA('Rest’s done. You’re not.','انتهت الراحة. وأنت لسه.'),LA('Go again.','مرة ثانية.')],n);
    return{title,body:set?turn([LA(`Set ${set[1]}. Make it count.`,`المجموعة ${set[1]}. خلّها تُحسب.`),LA(`Set ${set[1]} is all yours.`,`المجموعة ${set[1]} لك.`),LA(`Set ${set[1]}. Strong and clean.`,`المجموعة ${set[1]}. بقوة وإتقان.`)],n):LA('Next exercise. Keep the momentum.','التمرين التالي. حافظ على حماسك.')}}
  if(tm.title==='Transition')return{title:LA('Next up.','التالي.'),body:LA(p.l.replace(/^Go to /,'')+'. Let’s go.',name(p.l.replace(/^Go to /,''))+'. يلا.')};
  if(/cardio/i.test(tm.title))return{title:LA('Cardio done.','انتهى الكارديو.'),body:LA('Strong finish. Take the win.','نهاية قوية. فوز جديد لك.')};
  return{title:LA('Time. Nice work.','انتهى الوقت. أحسنت.'),body:name(tm.title)}}
/* items for the current timer, from the phase it is on */
function timerItems(){if(!TM||TM.paused)return[];const out=[];let t=TM.end;for(let i=TM.i;i<TM.phases.length&&out.length<60;i++){if(i>TM.i)t+=TM.phases[i].s*1000;
  out.push(Object.assign({at:t,tag:'iron-rest'},timerWords(TM,i)))}return out}
let PUSH_Q=Promise.resolve();
function timerChanged(){const tm=TM;liveSoon();PUSH_Q=PUSH_Q.then(async()=>{
  /* the iPhone app sets its own alerts: exact to the second, with no server and no connection */
  if(NATIVE){const on=tm&&tm===TM&&!tm.paused&&prefs().alerts&&N_ALERTS==='granted';await nAlertsSet('timer',on?timerItems():[]);if(on)tm.pushOk=true;return}
  if(tm&&tm.pushId){const id=tm.pushId;tm.pushId=null;tm.pushOk=false;fetch('/api/push?step=cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}).catch(()=>{})}
  if(!tm||tm!==TM||tm.paused)return;const sub=await pushSub(false);if(!sub||tm!==TM)return;
  const items=timerItems();if(!items.length)return;const id='t'+Date.now()+Math.random().toString(36).slice(2,8);
  try{const r=await fetch('/api/push?step=schedule',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,sub,items})});if(r.ok&&tm===TM){tm.pushId=id;tm.pushOk=true}}catch(e){}
}).catch(()=>{})}

function pushStatus(){if(NATIVE)return N_ALERTS==='denied'?LA('Notifications are off. Allow them for IRON in iPhone Settings.','الإشعارات متوقفة. فعّلها لتطبيق IRON من إعدادات iPhone.'):N_ALERTS==='granted'?LA('Alerts are on, even with the phone locked','التنبيهات مفعّلة، حتى والهاتف مقفل'):LA('Alerts are off with the phone locked','التنبيهات متوقفة والهاتف مقفل');
  if(!pushSupported())return/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone?'Add IRON to your Home Screen (Share → Add to Home Screen), open it from there, then turn on alerts.':'This browser can’t receive alerts in the background.';
  if(Notification.permission==='denied')return'Notifications are blocked. Allow them for IRON in your phone’s settings.';if(Notification.permission!=='granted')return LA('Alerts are off with the phone locked','التنبيهات متوقفة والهاتف مقفل');
  return LA('Alerts are on, even with the phone locked','التنبيهات مفعّلة، حتى والهاتف مقفل')}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;
  if(el.dataset.a==='pushon'){prefs().alerts=true;save();pushSub(true).then(s=>{if(!s&&NATIVE&&N_ALERTS==='denied'){nQuiet('phoneSettings');return}toast(s?'Background alerts are on':'Alerts couldn’t be turned on here');settingsSheet()})}
  if(el.dataset.a==='pushtest'){pushSub(true).then(async sub=>{if(!sub){toast('Turn on alerts first');return}if(NATIVE){await nAlertsSet('test',[{at:Date.now()+10000,title:LA('You’re all set.','كل شيء جاهز.'),body:LA('This is how IRON calls you back.','هكذا يناديك IRON.')}]);toast('Test alert coming in 10 seconds. Lock your phone or switch apps.');return}const r=await fetch('/api/push?step=schedule',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:'test'+Date.now(),sub,items:[{at:Date.now()+10000,title:LA('You’re all set.','كل شيء جاهز.'),body:LA('This is how IRON calls you back.','هكذا يناديك IRON.'),tag:'iron-test'}]})});toast(r.ok?'Test alert coming in 10 seconds. Lock your phone or switch apps.':'Couldn’t schedule the test')})}
});
navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',ev=>{if(ev.data&&ev.data.type==='push'&&ev.data.m&&ev.data.m.tag!=='iron-rest')toast(ev.data.m.title+(ev.data.m.body?': '+ev.data.m.body:''))});

/* ---------- daily reminders: the next 8 days are sent to the server, which pushes them on time ---------- */
const REM_KINDS=[['work','Workout','17:30','A reminder on training days with the session name'],['supp','Supplements','08:00','What to take today'],['bed','Bedtime','22:30','Wind down for 7+ hours of sleep']];
function remPrefs(){const p=prefs();p.rem=p.rem||{};REM_KINDS.forEach(([k,,t])=>{p.rem[k]=p.rem[k]||{on:false,t}});return p.rem}
function remDevice(){let id='';try{id=localStorage.getItem('iron-dev')||''}catch(e){}if(!id){id='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);try{localStorage.setItem('iron-dev',id)}catch(e){}}return id}
/* the words of one day's reminder; the versions change from day to day */
function remWords(kind,d){
  const n=Math.floor(pd(d).getTime()/864e5),k=tplOf(d),t=k&&T[k],name=t&&trText(t.n),focus=t&&trText(t.f);
  if(kind==='work'){if(readyOf(d)==='r')return{title:LA('Go light today.','خفّفها اليوم.'),body:LA(`${name}, at recovery pace. It still counts.`,`${name} بإيقاع التعافي. وما زال يُحسب.`)};
    if(t.k==='long')return{title:turn([LA('Time to move.','وقت الحركة.'),LA('Easy pace. Big engine.','إيقاع هادئ. لياقة أعلى.')],n),body:`${name}. ${focus}.`};
    return{title:turn([LA('It’s go time.','حان الوقت.'),LA(`${name} day.`,`يوم ${name}.`),LA('Your session is waiting.','جلستك بانتظارك.'),LA('Show up. Lift. Repeat.','احضر. ارفع. كرّر.'),LA('Just start. The rest follows.','ابدأ فقط. والباقي يأتي.'),LA('Make today count.','خلّ اليوم يُحسب.'),LA('Future you says thanks.','نسختك القادمة تشكرك.')],n),body:`${name}. ${focus}.`}}
  if(kind==='supp')return{title:turn([LA('Fuel up.','وقت الوقود.'),LA('Easy win, right here.','فوز سهل، هنا.'),LA('Small habit. Every day.','عادة صغيرة. كل يوم.'),LA('Stack time.','وقت المكملات.')],n),body:S.supps.slice(0,6).map(s=>s.n+(s.d?' '+s.d:'')).join(', ').slice(0,150)};
  const nd=addD(d,1),nk=tplOf(nd),nt=nk&&T[nk];
  if(nt&&nt.k!=='rest'&&n%2)return{title:LA('Big day tomorrow.','غدًا يوم مهم.'),body:LA(`${nt.n}. Get your sleep in.`,`${trText(nt.n)}. خذ كفايتك من النوم.`)};
  return turn([{title:LA('Gains are made tonight.','النتائج تُبنى الليلة.'),body:LA('Phone down. Lights out soon.','اترك الهاتف. وأطفئ الأنوار قريبًا.')},{title:LA('Power down.','وقت الهدوء.'),body:LA('Recovery is part of the plan.','التعافي جزء من الخطة.')},{title:LA('Sleep is your best set.','النوم أفضل مجموعاتك.'),body:LA('Wind down and finish strong.','اهدأ واختم يومك بقوة.')}],Math.floor(n/2))}
function remItems(){
  const R=remPrefs(),out=[],now=Date.now(),t0=todayS();
  for(let i=0;i<8;i++){const d=addD(t0,i),at=hm=>{const[h,m]=hm.split(':').map(Number);const x=pd(d);x.setHours(h,m,0,0);return x.getTime()},add=(kind,hm)=>{const a=at(hm);if(a>now)out.push(Object.assign({at:a,tag:'iron-'+kind},remWords(kind,d)))};
    if(R.work.on){const k=tplOf(d),t=k&&T[k];if(t&&t.k!=='rest'&&!S.done[d])add('work',R.work.t)}
    if(R.supp.on&&(S.supps||[]).length)add('supp',R.supp.t);
    if(R.bed.on)add('bed',R.bed.t)}
  return out}
let REM_T=null;
function remSync(ask){clearTimeout(REM_T);REM_T=setTimeout(async()=>{
  const R=remPrefs(),any=REM_KINDS.some(([k])=>R[k].on);if(!any&&!prefs().remSent)return;
  const sub=await pushSub(!!ask);if(!sub)return;
  if(NATIVE){try{await nAlertsSet('rem',remItems());prefs().remSent=any?Date.now():0;save()}catch(e){}return}
  try{const r=await fetch('/api/push?step=reminders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({device:remDevice(),sub,items:remItems()})});if(r.ok){prefs().remSent=any?Date.now():0;save()}}catch(e){}
},ask?0:1500)}
function remCard(){const R=remPrefs();return`<div class="card u-mt-12" id="remcard"><h4 class="disp u-fs-22">Reminders</h4>
  ${REM_KINDS.map(([k,l])=>`<div class="remrow">${tgl(l,R[k].on,`data-a="remtog" data-f="${k}"`)}<input type="time" data-in="remt" data-k="${k}" value="${R[k].t}" aria-label="${l} time"></div>`).join('')}</div>`}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a="remtog"]');if(!el)return;const R=remPrefs(),k=el.dataset.f;R[k].on=!R[k].on;save();
  if(R[k].on&&!pushSupported()){toast(pushStatus())}remSync(true);const c=document.getElementById('remcard');if(c)c.outerHTML=remCard()});
document.addEventListener('change',ev=>{const el=ev.target;if(el.dataset&&el.dataset.in==='remt'&&el.value){remPrefs()[el.dataset.k].t=el.value;save();remSync(false)}});
