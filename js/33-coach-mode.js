"use strict";
/* =====================================================================
   COACH MODE: a private two-way link between a coach and a client (no accounts).
   - The coach makes an invite link. Its #fragment holds the link id, a one-time join secret and the
     encryption key; the key never reaches the server, so the server (/api/coachlink) stores only
     boxes it can't read.
   - The client opens the link, picks what to share, and joins. The coach sees when the invite was opened
     and when they joined. From then on the client's phone sends
     a progress update (at most hourly) and checks for a new plan from the coach.
   - The coach sees every client with flags (missed sessions, red recovery, low adherence, no updates,
     health check), opens a client, and builds a plan: IRON's rules plan or an AI plan from the
     client's own setup answers, then swaps or removes exercises, sets food targets and habits, and sends it.
   - The client sees "Your coach sent a new plan" on Home and chooses when to use it; the previous
     plan is kept so they can go back.
   ===================================================================== */
const CM_INV='iron-coach-invite';
const cmKey=hex=>crypto.subtle.importKey('raw',hex2u8(hex),'AES-GCM',false,['encrypt','decrypt']);
async function cmApi(method,qs,tok,body){
  const h={'Content-Type':'application/json'};if(tok)h['x-cl-tok']=tok;
  const r=await fetch('/api/coachlink'+(qs?'?'+qs:''),{method,headers:h,body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||('http '+r.status));e.status=r.status;throw e}return j}
/* invites always use trainiron.com: only that address opens the iPhone app, and the old one is blocked on some networks */
const cmBaseUrl=()=>NATIVE?SITE+'/':/\.netlify\.app$/.test(location.hostname)?'https://trainiron.com/':location.origin+location.pathname.replace(/[^/]*$/,'');
const cmAgo=t=>{if(!t)return LA('never','أبدًا');const m=Math.round((Date.now()-t)/60000);return m<60?LA(`${Math.max(1,m)} min ago`,`قبل ${Math.max(1,m)} دقيقة`):m<1440?LA(`${Math.round(m/60)} h ago`,`قبل ${Math.round(m/60)} ساعة`):LA(`${Math.round(m/1440)} days ago`,`قبل ${Math.round(m/1440)} يوم`)};

/* ---------- invite link in the address: keep it until the person can answer ---------- */
function cmKeep(hash){const m=/^#coach=([a-f0-9]{24})\.([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(hash||'');if(!m)return false;
  try{localStorage.setItem(CM_INV,JSON.stringify({id:m[1],inv:m[2],key:m[3],at:Date.now()}))}catch(e){}return true}
const cmDrop=()=>{try{localStorage.removeItem(CM_INV)}catch(e){/* nothing kept */}};
function cmFromAddress(){if(!cmKeep(location.hash))return false;history.replaceState(null,'',location.pathname+location.search);return true}
cmFromAddress();
function cmInvite(){try{const v=JSON.parse(localStorage.getItem(CM_INV)||'null');return v&&v.id?v:null}catch(e){return null}}
const CM_SHARE=[['train',LA('Workouts, sets and lifts','التمارين والمجموعات والأوزان')],['whoop',LA('WHOOP recovery and sleep','استشفاء ونوم WHOOP')],['body',LA('Body weight','وزن الجسم')],['food',LA('Food you log','الأكل الذي تسجله')],['habits',LA('Habits','العادات')]];

/* =========================== CLIENT SIDE =========================== */
/* an invite can arrive at any moment: at start, in a page that is already open, from the iPhone app or pasted in */
function cmTake(hash){if(!cmKeep(hash))return false;UI.cmShown=0;cmShow();return true}
window.addEventListener('hashchange',()=>{if(cmFromAddress()){UI.cmShown=0;cmShow()}});
/* show the invite as soon as nothing is in the way. The first screen says a coach is waiting until setup is done */
let CM_WAIT=null;
function cmShow(){clearTimeout(CM_WAIT);const v=cmInvite();if(!v||UI.cmShown)return;
  if(S.coachLink&&S.coachLink.id===v.id&&!S.coachLink.ended){cmDrop();cmClientSheet();return}
  cmOpened(v);const onb=document.getElementById('onb'),setup=onb&&!onb.classList.contains('hide');
  if(setup&&UI.ob&&UI.ob.land&&!document.querySelector('#onb [data-cminv]'))drawOb();
  if(setup||document.getElementById('intro')){CM_WAIT=setTimeout(cmShow,500);return}
  UI.cmShown=1;cmJoinSheet()}
/* tell the coach's phone the invite was opened, once; an invite that no longer works is dropped here */
const cmDead=()=>{cmDrop();if(UI.ob&&UI.ob.land)drawOb();else if(document.querySelector('#panel [data-a="cmjoin"]'))closeSheet();toast(LA('This invite was already used or has expired. Ask your coach for a new one','هذه الدعوة مستخدمة أو منتهية. اطلب دعوة جديدة من مدربك'))};
function cmOpened(v){if(UI.cmTold===v.id)return;UI.cmTold=v.id;
  cmApi('POST','',null,{op:'open',id:v.id,inv:v.inv}).catch(e=>{if([403,404,409].includes(e.status)){const now=cmInvite();if(now&&now.id===v.id)cmDead()}else UI.cmTold=null})}
function cmJoinSheet(){const v=cmInvite();if(!v)return;UI.cmShare=UI.cmShare||{train:1,whoop:1,body:1,food:1,habits:1};const sh=UI.cmShare;
  const own=cmById(v.id),other=S.coachLink&&!S.coachLink.ended;
  openSheet(`<h4 class="disp">${LA('Your coach invited you','دعاك مدربك')}</h4>${own?`<div class="note">${LA('You made this invite yourself. Your client opens it on their own phone. Join only to try it out.','أنت من أنشأ هذه الدعوة. يفتحها عميلك على هاتفه. انضم فقط للتجربة.')}</div>`:other?`<div class="note">${LA('You already have a coach. Joining this one ends that link.','لديك مدرب بالفعل. الانضمام إلى هذا المدرب ينهي ذلك الرابط.')}</div>`:''}
  <p class="muted u-fs-14 u-m-0-0-8">${LA('Your coach can send you plans and see what you choose below, plus your setup answers (goal, schedule, equipment, injuries and health check). It is encrypted; only you and your coach can read it. If your coach builds the plan with AI, your answers go to Anthropic’s Claude without your name. You can leave at any time.','يمكن لمدربك إرسال خطط لك ورؤية ما تختاره أدناه، وإجابات الإعداد (الهدف والجدول والمعدات والإصابات والفحص الصحي). كل شيء مشفّر ولا يقرؤه إلا أنت ومدربك. إذا بنى مدربك الخطة بالذكاء الاصطناعي، تُرسل إجاباتك إلى Claude من Anthropic دون اسمك. يمكنك المغادرة في أي وقت.')}</p>
  <label class="fl2">${LA('Share with your coach','شارك مع مدربك')}</label>${CM_SHARE.map(([k,l])=>tgl(l,sh[k],`data-a="cmsh" data-v="${k}"`)).join('')}
  <button class="cta u-c-ok" data-a="cmjoin">${LA('Join my coach','انضم إلى مدربي')}</button><button class="cta ghost" data-a="cmnojoin">${LA('Not now','ليس الآن')}</button>`)}
async function cmJoin(){const v=cmInvite();if(!v)return;
  try{const j=await cmApi('POST','',null,{op:'join',id:v.id,inv:v.inv}),old=S.coachLink;
    if(old&&old.tok&&!old.ended)cmApi('DELETE','id='+old.id,old.tok).catch(()=>{});
    S.coachLink={id:v.id,key:v.key,tok:j.tok,share:Object.assign({},UI.cmShare||{}),joined:Date.now(),planAt:0,planV:0,lastPush:0};save();
    cmDrop();rerender();cmPush(true).catch(()=>{});
    openSheet(`<h4 class="disp">${LA('You’re connected','أنت متصل الآن')}</h4><p class="u-fs-15">${LA('Your coach can see your progress. When they send a plan, it shows on Home.','يستطيع مدربك متابعة تقدمك. عندما يرسل خطة ستظهر في الرئيسية.')}</p><button class="cta u-c-ok" data-a="close">${LA('Done','تم')}</button>`)}
  catch(e){if([403,404,409].includes(e.status))cmDead();
    else{const b=document.querySelector('#panel [data-a="cmjoin"]');if(b)b.disabled=false;toast(LA('Couldn’t join. Check your connection and try again','تعذر الانضمام. تحقق من الاتصال وحاول مجددًا'))}}}

/* what the client's phone sends: only what they chose to share, plus setup answers */
function cmClientData(){const L=S.coachLink,sh=L.share||{},t=todayS(),days=[];for(let i=13;i>=0;i--)days.push(addD(t,-i));
  let snap=null;if(sh.train||sh.whoop||sh.body){try{snap=coachSnapshot()}catch(e){snap=null}if(snap){if(!sh.train){snap.sessions=[];snap.lifts=[]}if(!sh.whoop)snap.rec=[];if(!sh.body)snap.wt=[]}}
  const planned=days.filter(d=>d<t&&inPlan(d)&&isTraining(tplOf(d))&&T[tplOf(d)]&&T[tplOf(d)].k!=='long'),done=planned.filter(d=>S.done&&S.done[d]);
  const food=sh.food?days.map(d=>{const n=nutTot(d),g=nutMacros(d);return n.list.length?[d,n.kcal,Math.round(n.p),g.kcal,g.prot]:null}).filter(Boolean):null;
  const habs=sh.habits?(S.habits||[]).map(h=>({n:h.n,e:h.e,coach:h.from==='coach',done:days.filter(d=>habDone(h.id,d)).length,of:days.length})):null;
  let ans=S.prof&&S.prof.ans?clone(S.prof.ans):null;if(ans){delete ans.sq}/* the supplement quiz stays on the phone */
  return{v:1,at:Date.now(),name:(ans&&ans.name)||'',ans,plan:{start:S.start,end:S.end,src:(S.prof&&S.prof.src)||'rules',coachV:L.planV||0},adh14:planned.length?{done:done.length,of:planned.length}:null,missed:planned.length-done.length,snap,food,habs,share:sh}}
async function cmPush(force){const L=S.coachLink;if(!L||!L.tok||L.ended)return;if(!force&&Date.now()-(L.lastPush||0)<3600e3)return;
  const enc=await sealState(cmClientData(),await cmKey(L.key));await cmApi('PUT','id='+L.id+'&box=data',L.tok,{enc});L.lastPush=Date.now();save()}
async function cmPull(){const L=S.coachLink;if(!L||!L.tok||L.ended)return;
  try{const st=await cmApi('GET','id='+L.id,L.tok);
    if(st.planAt&&st.planAt>(L.planAt||0)){const j=await cmApi('GET','id='+L.id+'&box=plan',L.tok),pkg=await openState(j.enc,await cmKey(L.key));L.planAt=j.at;
      if(pkg&&+pkg.v>(L.planV||0)){L.pending=pkg;save();rerender();return}save()}}
  catch(e){if(e.status===404||e.status===403){L.ended=true;save();rerender()}}}
/* a coach's plan is checked before use: unknown exercises are dropped, numbers kept sane */
function cmCheckPlan(pkg){const P=pkg&&pkg.plan;if(!P||!P.tpls||typeof P.tpls!=='object')return null;const tpls={};
  Object.keys(P.tpls).slice(0,8).forEach(k=>{if(!/^[A-Za-z0-9]{1,12}$/.test(k))return;const t=P.tpls[k]||{};
    const blocks=(t.blocks||[]).map(b=>{const i=((b&&b.i)||[]).filter(x=>Array.isArray(x)&&E[x[0]]&&['main','sec','acc','arm','pre'].includes(x[1])).slice(0,3);return i.length?Object.assign({i},b.opt?{opt:1}:{},b.arms?{arms:1}:{}):null}).filter(Boolean);
    if(!blocks.length)return;
    tpls[k]={n:String(t.n||k).slice(0,40),f:String(t.f||'').slice(0,80),k:['upper','lower','full'].includes(t.k)?t.k:'full',mob:String(t.mob||'p_full').slice(0,20),wu:String(t.wu||'p_full').slice(0,20),blocks,
      core:(t.core||[]).filter(x=>Array.isArray(x)&&E[x[0]]).slice(0,3).map(x=>[x[0],E[x[0]].t?'coreT':'coreR']),cardio:{m:String((t.cardio&&t.cardio.m)||'').slice(0,40),z:t.cardio&&t.cardio.z==='int'?'int':'z2'}}});
  if(!Object.keys(tpls).length)return null;
  const lists=o=>{const out={};Object.keys(o||{}).slice(0,8).forEach(k=>{out[k]=(o[k]||[]).filter(x=>Array.isArray(x)&&E[x[0]]).slice(0,8).map(x=>[x[0],Math.max(1,Math.min(600,+x[1]||30))])});return out};
  const map={};for(let i=0;i<7;i++){const v=P.map&&P.map[i];map[i]=v==='rest'||v==='long'||tpls[v]?v:'rest'}
  const keys=new Set(Object.values(map));Object.keys(tpls).forEach(k=>{if(!keys.has(k))delete tpls[k]});
  const mob=lists(P.mob),wu=lists(P.wu);Object.values(tpls).forEach(t=>{if(!mob[t.mob])t.mob=Object.keys(mob)[0]||'upper';if(!wu[t.wu])t.wu=Object.keys(wu)[0]||'upper'});
  const n=pkg.nplan,num=(v,lo,hi,d)=>Math.min(hi,Math.max(lo,Math.round(+v||d)));
  const day=m=>({kcal:num(m&&m.kcal,1000,6000,2200),p:num(m&&m.p,30,400,140),c:num(m&&m.c,0,900,220),f:num(m&&m.f,20,300,70)});
  const names=new Set(FOOD_DB.map(f=>f.name)),meals={};if(n&&n.meals)['b','l','d','s'].forEach(m=>{const o=(n.meals[m]||[]).map(op=>(op||[]).filter(x=>Array.isArray(x)&&names.has(x[0])).map(x=>[x[0],num(x[1],5,600,100)])).filter(op=>op.length);if(o.length)meals[m]=o.slice(0,3)});
  return{v:+pkg.v||1,sent:+pkg.sent||Date.now(),note:String(pkg.note||'').slice(0,600),sc:pkg.sc&&typeof pkg.sc==='object'?pkg.sc:null,
    plan:{tpls,mob,wu,rot:{},map,target:num(P.target,30,150,60),cardioRange:Array.isArray(P.cardioRange)?P.cardioRange.slice(0,2).map(x=>num(x,0,60,10)):[8,14]},
    nplan:n?{mode:['targets','meals','habits'].includes(n.mode)?n.mode:'targets',src:'coach',train:day(n.train),rest:day(n.rest),meals:Object.keys(meals).length===4?meals:null,tips:(n.tips||[]).map(t=>String(t).slice(0,200)).filter(Boolean).slice(0,6),note:String(n.note||'').slice(0,400)}:null,
    habits:(pkg.habits||[]).slice(0,8).map((h,i)=>Object.assign({id:'hc'+Date.now()+i,n:String(h.n||'').slice(0,40),e:String(h.e||'✅').slice(0,4),c:HAB_COLORS[i%HAB_COLORS.length],from:'coach'},h.link&&['steps','sleep'].includes(h.link.k)?{link:{k:h.link.k,t:Math.max(1,+h.link.t||(h.link.k==='steps'?8000:7))}}:{})).filter(h=>h.n)}}
function cmApply(){const L=S.coachLink,pkg=L&&cmCheckPlan(L.pending);if(!pkg){toast(LA('This plan couldn’t be used. Ask your coach to send it again','تعذر استخدام هذه الخطة. اطلب من مدربك إرسالها مجددًا'));return}
  S.coachPrev={prof:clone(S.prof),map:clone(S.map),nplan:clone(S.nplan||null),habits:clone(S.habits||[])};
  S.prof=S.prof||{ans:{},sc:pkg.sc,created:todayS()};S.prof.plan={tpls:pkg.plan.tpls,mob:pkg.plan.mob,wu:pkg.plan.wu,rot:{},target:pkg.plan.target,cardioRange:pkg.plan.cardioRange};S.prof.src='coach';if(pkg.sc&&!S.prof.sc)S.prof.sc=pkg.sc;
  S.map=pkg.plan.map;if(pkg.nplan)S.nplan=pkg.nplan;
  S.habits=(S.habits||[]).filter(h=>h.from!=='coach').concat(pkg.habits);
  L.planV=pkg.v;L.note=pkg.note;L.applied=Date.now();delete L.pending;save();location.reload()}
function cmUndo(){const b=S.coachPrev;if(!b)return;S.prof=b.prof;S.map=b.map;S.nplan=b.nplan;S.habits=b.habits;delete S.coachPrev;save();location.reload()}
function cmPlanSummary(pkg){const P=pkg&&pkg.plan;if(!P||!P.tpls)return'';const ks=Object.keys(P.tpls);
  return ks.map(k=>{const t=P.tpls[k]||{};return`<div class="hrow" style="grid-template-columns:1fr"><span><b>${esc(t.n||k)}</b> · ${esc(t.f||'')}<br><span class="muted u-fs-13">${(t.blocks||[]).map(b=>((b&&b.i)||[]).filter(x=>E[x[0]]).map(x=>esc(E[x[0]].n)).join(' + ')).filter(Boolean).join(' · ')}</span></span></div>`}).join('')+
  (pkg.nplan&&pkg.nplan.train?`<p class="u-fs-13 u-m-0-0-4"><b>${LA('Food','الأكل')}:</b> ${LA('training days','أيام التمرين')} ${Math.round(pkg.nplan.train.kcal)} kcal · ${Math.round(pkg.nplan.train.p)} g ${LA('protein','بروتين')}; ${LA('rest days','أيام الراحة')} ${Math.round(pkg.nplan.rest.kcal)} kcal</p>`:'')+
  ((pkg.habits||[]).length?`<p class="u-fs-13 u-m-0-0-4"><b>${LA('Habits','العادات')}:</b> ${(pkg.habits||[]).map(h=>esc((h.e||'')+' '+(h.n||''))).join(' · ')}</p>`:'')}
function cmPlanSheet(){const L=S.coachLink;if(!L||!L.pending)return;const p=L.pending;
  openSheet(`<h4 class="disp">${LA('Plan from your coach','خطة من مدربك')}</h4>${p.note?`<div class="note">${esc(String(p.note).slice(0,600))}</div>`:''}${cmPlanSummary(p)}
  <p class="muted u-fs-13">${LA('It replaces your sessions from today. Your logs stay, and you can go back in Coaching.','تحل محل جلساتك من اليوم. تبقى سجلاتك ويمكنك العودة من التدريب.')}</p>
  <button class="cta u-c-ok" data-a="cmapply">${LA('Use it from today','استخدمها من اليوم')}</button><button class="cta ghost" data-a="close">${LA('Later','لاحقًا')}</button>`)}
function cmClientSheet(){const L=S.coachLink;
  if(!L){openSheet(`<h4 class="disp">${LA('Coaching','التدريب مع مدرب')}</h4><p class="muted u-fs-14">${LA('To connect with your coach, open the invite link they send you, or paste it here.','للاتصال بمدربك، افتح رابط الدعوة الذي يرسله لك أو الصقه هنا.')}</p>
  <input id="cmpaste" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(LA('Invite link','رابط الدعوة'))}" aria-label="${esc(LA('Invite link','رابط الدعوة'))}" style="width:100%"><button class="cta u-c-ok" data-a="cmpaste">${LA('Open invite','افتح الدعوة')}</button><button class="cta ghost" data-a="cmhub">${LA('Back','رجوع')}</button>`);return}
  const sh=L.share||{};
  openSheet(`<h4 class="disp">${LA('My coach','مدربي')}</h4>
  ${L.ended?`<div class="note">${LA('Your coach ended this link. Your current plan stays as it is.','أنهى مدربك هذا الرابط. تبقى خطتك الحالية كما هي.')}</div>`:`<p class="muted u-fs-13">${LA('Connected','متصل')} · ${LA('last update sent','آخر تحديث أُرسل')} ${cmAgo(L.lastPush)}${L.applied?' · '+LA('plan in use from','الخطة مستخدمة منذ')+' '+cmAgo(L.applied):''}</p>`}
  ${L.pending?`<button class="cta u-c-ok" data-a="cmplan">${LA('See the new plan','اعرض الخطة الجديدة')}</button>`:''}
  ${L.note&&!L.pending?`<div class="note">${esc(L.note)}</div>`:''}
  ${L.ended?'':`<label class="fl2">${LA('What your coach sees','ما يراه مدربك')}</label>${CM_SHARE.map(([k,l])=>tgl(l,sh[k],`data-a="cmsh2" data-v="${k}"`)).join('')}<button class="cta ghost" data-a="cmpush">${LA('Send an update now','أرسل تحديثًا الآن')}</button>`}
  ${S.coachPrev?`<button class="cta ghost" data-a="cmundo">${LA('Go back to my previous plan','عُد إلى خطتي السابقة')}</button>`:''}
  <button class="cta ghost" data-a="cmleave">${L.ended?LA('Remove this link','احذف هذا الرابط'):LA('Leave my coach','غادر مدربي')}</button><button class="cta ghost" data-a="close">${LA('Close','إغلاق')}</button>`)}

/* =========================== COACH SIDE =========================== */
const cmClients=()=>S.coachClients=S.coachClients||[];
const cmById=id=>cmClients().find(c=>c.id===id);
async function cmNewClient(label){const j=await cmApi('POST','',null,{op:'new'}),key=u82hex(crypto.getRandomValues(new Uint8Array(32)));
  const c={id:j.id,tok:j.tok,key,label:String(label||'').trim().slice(0,40)||LA('New client','عميل جديد'),created:Date.now(),url:cmBaseUrl()+'#coach='+j.id+'.'+j.inv+'.'+key,joined:false,planV:0};
  cmClients().push(c);save();return c}
/* someone was invited in the last few days and hasn't joined yet: look more often */
const cmPending=()=>cmClients().some(c=>!c.joined&&!c.gone&&Date.now()-c.created<3*864e5);
async function cmRefresh(force){const list=cmClients();if(!list.length)return;if(!force&&Date.now()-(UI.cmLast||0)<(cmPending()?45e3:10*60e3))return;UI.cmLast=Date.now();let changed=false;const came=[];
  await Promise.all(list.map(async c=>{try{const st=await cmApi('GET','id='+c.id,c.tok);if(st.joined&&!c.joined){c.joined=true;delete c.url;came.push(c);changed=true}
    if(!c.joined&&st.openedAt&&st.openedAt!==c.opened){c.opened=st.openedAt;changed=true}
    if(st.dataAt&&st.dataAt>(c.dataAt||0)){const j=await cmApi('GET','id='+c.id+'&box=data',c.tok);c.data=await openState(j.enc,await cmKey(c.key));c.dataAt=j.at;changed=true}}
    catch(e){if(e.status===404||e.status===403){if(!c.gone){c.gone=true;changed=true}}}}));
  if(changed){save();if(UI.tab==='home')rerender();cmRedraw()}
  if(came.length)toast(LA(`${came.map(cmName).join(', ')} joined`,`انضم ${came.map(cmName).join('، ')}`))}
/* the coach's open sheet follows the news, but never while they are typing a name */
function cmRedraw(){const pn=document.getElementById('panel'),m=pn&&pn.querySelector('[data-cm]');if(!m||document.getElementById('sheet').classList.contains('hide'))return;
  const inp=document.getElementById('cmlabel');if(inp&&(inp.value||document.activeElement===inp))return;
  const y=pn.scrollTop;if(m.dataset.cm==='list')cmClientsSheet();else cmClientDetail(m.dataset.cm);pn.scrollTop=y}
const cmName=c=>(c.data&&c.data.name)||c.label;
function cmFlags(c){const f=[];if(c.gone)return[LA('Link ended','انتهى الرابط')];if(!c.joined)return[c.opened?LA('Invite opened, not joined yet','فُتحت الدعوة ولم ينضم بعد'):LA('Invite not opened yet','لم تُفتح الدعوة بعد')];const d=c.data;if(!d)return[LA('Joined, first update on its way','انضم، وأول تحديث في الطريق')];
  if(!c.planV)f.push(LA('Ready for a first plan','جاهز لأول خطة'));
  if(d.ans&&(d.ans.health||[]).length&&!d.ans.cleared)f.push(LA('Health check flagged','الفحص الصحي يحتاج انتباهًا'));
  if(d.missed>=2)f.push(LA(`Missed ${d.missed} sessions in 2 weeks`,`فاتته ${d.missed} جلسات خلال أسبوعين`));
  const rec=(d.snap&&d.snap.rec)||[],l3=rec.slice(-3);if(l3.length===3&&l3.every(r=>r[1]!=null&&r[1]<34))f.push(LA('Red recovery 3 days in a row','استشفاء أحمر 3 أيام متتالية'));
  if(d.adh14&&d.adh14.of>=3&&d.adh14.done/d.adh14.of<.7)f.push(LA(`Did ${Math.round(d.adh14.done/d.adh14.of*100)}% of sessions`,`أدّى ${Math.round(d.adh14.done/d.adh14.of*100)}% من الجلسات`));
  if(c.dataAt&&Date.now()-c.dataAt>3*864e5)f.push(LA('No update for 3+ days','لا تحديث منذ 3 أيام أو أكثر'));
  if(d.plan&&c.planV&&(d.plan.coachV||0)<c.planV)f.push(LA('Hasn’t used your latest plan yet','لم يستخدم خطتك الأخيرة بعد'));
  return f}
function cmClientsSheet(){const list=cmClients();UI.cmc=null;
  openSheet(`<h4 class="disp" data-cm="list">${LA('My clients','عملائي')}</h4>
  ${list.length?`<div class="card">${list.map(c=>{const f=cmFlags(c);return`<div class="cmrow"><span><b>${esc(cmName(c))}</b><br>${f.length?f.map(x=>`<span class="cmflag">${esc(x)}</span>`).join(''):`<span class="cmflag ok">${LA('On track','على المسار')}</span>`}<br><span class="muted u-fs-12_5">${LA('Updated','حُدّث')} ${cmAgo(c.dataAt)}</span></span><button class="mini p" data-a="cmopen" data-v="${c.id}">${LA('Open','افتح')}</button></div>`}).join('')}</div>`:''}
  <label class="fl2">${LA('Client’s name (only on your phone)','اسم العميل (على هاتفك فقط)')}</label><input id="cmlabel" maxlength="40" placeholder="${esc(LA('e.g. Omar','مثلًا عمر'))}" style="width:100%">
  <button class="cta u-c-ok" data-a="cmnew">${LA('Make an invite link','أنشئ رابط دعوة')}</button><button class="cta ghost" data-a="cmrefresh">${LA('Check for updates','تحقق من التحديثات')}</button><button class="cta ghost" data-a="cmhub">${LA('Back','رجوع')}</button>`)}
function cmClientDetail(id){const c=cmById(id);if(!c)return;const d=c.data,a=d&&d.ans,f=cmFlags(c);UI.cmc=id;
  const recs=((d&&d.snap&&d.snap.rec)||[]).slice(-7).filter(r=>r[1]!=null),rAvg=recs.length?Math.round(recs.reduce((s,r)=>s+r[1],0)/recs.length):null;
  const wt=(d&&d.snap&&d.snap.wt)||[],food=(d&&d.food)||[],fP=food.length?Math.round(food.reduce((s,x)=>s+x[2],0)/food.length):null,fT=food.length?Math.round(food.reduce((s,x)=>s+x[4],0)/food.length):null;
  const GOAL={muscle:LA('Build muscle','بناء العضلات'),strength:LA('Get stronger','زيادة القوة'),fat:LA('Lose fat','خسارة الدهون'),health:LA('Health','الصحة')};
  openSheet(`<h4 class="disp" data-cm="${c.id}">${esc(cmName(c))}</h4>${f.map(x=>`<span class="cmflag">${esc(x)}</span>`).join('')}
  ${!c.joined&&c.url?`<div class="card"><b>${LA('Invite link','رابط الدعوة')}</b><p class="muted u-fs-13">${LA('Send this to your client. It works once, for 30 days.','أرسله لعميلك. يعمل مرة واحدة لمدة 30 يومًا.')}</p><input readonly id="cminv" value="${esc(c.url)}" style="width:100%;margin:6px 0" aria-label="${esc(LA('Invite link','رابط الدعوة'))}"><button class="cta u-m-0" data-a="cmsend" data-v="${c.id}">${LA('Send invite','أرسل الدعوة')}</button></div>`:''}
  ${a?`<div class="card"><b>${LA('Setup answers','إجابات الإعداد')}</b><p class="u-fs-13 u-m-0-0-4">${esc(GOAL[a.goal]||a.goal||'')} · ${(a.days||[]).length} ${LA('days a week','أيام أسبوعيًا')} · ${esc(String(a.len||60))} min · ${esc(a.equip==='gym'?LA('full gym','نادٍ كامل'):a.equip==='home'?LA('home','المنزل'):LA('bodyweight','وزن الجسم'))}${a.age?' · '+esc(String(a.age))+' '+LA('years','سنة'):''}${a.weight?' · '+esc(String(a.weight))+' kg':''}</p>
    ${(a.inj||[]).length?`<p class="u-fs-13 u-m-0-0-4">${LA('Injuries','الإصابات')}: ${(a.inj||[]).map(j=>esc(INJ[j]||j)).join(', ')}</p>`:''}${(a.health||[]).length?`<p class="u-fs-13 u-m-0-0-4 errtxt">${LA('Health check','الفحص الصحي')}: ${(a.health||[]).map(k=>esc(LA(...((IN_HEALTH.find(x=>x[0]===k)||[k,k,k]).slice(1))))).join(', ')}${a.cleared?' ('+LA('cleared by a doctor','بإذن الطبيب')+')':''}</p>`:''}
    ${a.likes?`<p class="muted u-fs-13 u-m-0-0-4">${LA('Likes','يحب')}: ${esc(a.likes)}</p>`:''}${a.dislikes?`<p class="muted u-fs-13 u-m-0-0-4">${LA('Would rather skip','يفضل تجنب')}: ${esc(a.dislikes)}</p>`:''}</div>`:c.joined&&d?`<p class="muted u-fs-13">${LA('This client hasn’t done the setup survey, so plans start from IRON’s defaults.','لم يُكمل هذا العميل استبيان الإعداد، لذا تبدأ الخطط من إعدادات IRON الافتراضية.')}</p>`:''}
  ${d?`<div class="card"><b>${LA('Last 2 weeks','آخر أسبوعين')}</b>
    <p class="u-fs-13 u-m-0-0-4">${LA('Sessions','الجلسات')}: ${d.adh14?`${d.adh14.done} / ${d.adh14.of}`:LA('none planned','لا شيء مخطط')}${rAvg!=null?` · ${LA('recovery','الاستشفاء')} ${rAvg}%`:''}${wt.length?` · ${LA('weight','الوزن')} ${wt[wt.length-1][1]} kg`:''}</p>
    ${fP!=null?`<p class="u-fs-13 u-m-0-0-4">${LA('Protein','البروتين')}: ${fP} g ${LA('a day vs','يوميًا مقابل')} ${fT} g (${food.length} ${LA('days logged','أيام مسجلة')})</p>`:''}
    ${(d.habs||[]).length?`<p class="u-fs-13 u-m-0-0-4">${LA('Habits','العادات')}: ${d.habs.map(h=>esc((h.e||'')+' '+h.n)+' '+Math.round(h.done/h.of*100)+'%').join(' · ')}</p>`:''}
    ${((d.snap&&d.snap.sessions)||[]).slice(0,4).map(s=>`<p class="muted u-fs-12_5 u-m-0-0-4">${esc(short(s.d))}: ${esc(s.title)} · ${s.ex.length} ${LA('exercises','تمارين')}</p>`).join('')}</div>`:''}
  ${c.joined&&!c.gone?`<button class="cta u-c-ok" data-a="cmedit" data-v="${c.id}">${c.lastPlan?LA('Edit and send the plan','عدّل الخطة وأرسلها'):LA('Build a plan','ابنِ خطة')}</button>`:''}
  <button class="cta ghost" data-a="cmclients">${LA('All clients','كل العملاء')}</button><button class="cta ghost" data-a="cmremove" data-v="${c.id}">${LA('Remove this client','احذف هذا العميل')}</button>`)}

/* ---------- the plan editor ---------- */
const CM_ANS={goal:'muscle',exp:1,days:[0,1,3,4],longDay:6,len:60,weeks:12,equip:'gym',cardio:'walk',inj:[],skills:[],side:'none',toe:2,overhead:3,deepsq:3};
function cmAns(c){return inFill(Object.assign(clone(CM_ANS),(c.data&&c.data.ans)||{}))}
function cmBase(c){const a=cmAns(c),P=buildPlan(a);
  return{src:'coach',sc:P.sc,keys:[...new Set(P.keys)],plan:{tpls:P.tpls,mob:P.mob,wu:P.wu,rot:{},map:P.map,target:P.target,cardioRange:P.cardioRange},
    nplan:{mode:['targets','meals','habits'].includes(a.nmode)?a.nmode:'targets',src:'coach',train:inTargets(a,true),rest:inTargets(a,false),meals:null,tips:[]},habits:[],note:''}}
function cmEditStart(id){const c=cmById(id);if(!c)return;const base=cmBase(c);
  UI.cm={cid:id,pkg:c.lastPlan&&c.lastPlan.plan&&JSON.stringify(Object.keys(c.lastPlan.plan.tpls).sort())===JSON.stringify(base.keys.slice().sort())?clone(c.lastPlan):base};
  if(!UI.cm.pkg.keys)UI.cm.pkg.keys=base.keys;cmEditor()}
function cmAlts(c,id,used){const a=cmAns(c),al=inAllowed(a,assess(a)).lift,pat=META[id]&&META[id].pat;return al.filter(x=>META[x].pat===pat&&x!==id&&!used.has(x))}
function cmEditor(){const st=UI.cm;if(!st)return;const c=cmById(st.cid),p=st.pkg,n=p.nplan;
  const sess=p.keys.map(k=>{const t=p.plan.tpls[k];if(!t)return'';return`<div class="card"><b>${esc(t.n)}</b> <span class="muted u-fs-13">${esc(t.f)}</span>
    ${t.blocks.map((b,bi)=>b.i.map((it,ii)=>`<div class="cmrow"><span class="u-fs-14">${esc(E[it[0]].n)} <span class="muted u-fs-12_5">${esc(it[1])}</span></span><span><button class="mini" data-a="cmswap" data-k="${k}" data-b="${bi}" data-i="${ii}" aria-label="${esc(LA('Swap','بدّل'))}">${IC.swap}</button> <button class="mini" data-a="cmdel" data-k="${k}" data-b="${bi}" data-i="${ii}" aria-label="${esc(LA('Remove','احذف'))}">✕</button></span></div>`).join('')).join('')}</div>`}).join('');
  openSheet(`<h4 class="disp">${LA('Plan for','خطة')} ${esc(cmName(c))}</h4>
  <div class="obrow"><button class="obopt" data-a="cmrules"><b>${LA('Start from IRON’s plan','ابدأ من خطة IRON')}</b><span>${LA('Built from their answers','مبنية من إجاباته')}</span></button>${aiHidden()?'':typeof aiOn==='function'&&!aiOn()?`<button class="obopt" data-a="aisoon"><b>${LA('Build with AI','ابنِ بالذكاء الاصطناعي')} ${aiSoonPill()}</b><span>${esc(aiSoonLine())}</span></button>`:`<button class="obopt" data-a="cmai" ${st.busy?'disabled':''}><b>${st.busy?LA('Building…','جارٍ البناء…'):LA('Build with AI','ابنِ بالذكاء الاصطناعي')}</b><span>${LA('About half a minute','نحو نصف دقيقة')}</span></button>`}</div>${st.err?`<p class="u-fs-13 errtxt">${esc(st.err)}</p>`:''}
  <label class="fl2">${LA('Training','التمرين')}</label>${sess}
  <label class="fl2">${LA('Food','الأكل')}</label><div class="obrow">${[['targets',LA('Targets','أهداف')],['meals',LA('Meal plan','خطة وجبات')],['habits',LA('Habits only','عادات فقط')]].map(([v,l])=>`<button class="obopt ${n.mode===v?'on':''}" data-a="cmnmode" data-v="${v}"><b>${l}</b></button>`).join('')}</div>
  <div class="grid2"><div><label class="fl2">${LA('Training day kcal','سعرات يوم التمرين')}</label><input type="number" inputmode="numeric" data-in="cm" data-f="tk" value="${n.train.kcal}"></div><div><label class="fl2">${LA('Protein g','بروتين غ')}</label><input type="number" inputmode="numeric" data-in="cm" data-f="tp" value="${n.train.p}"></div>
  <div><label class="fl2">${LA('Rest day kcal','سعرات يوم الراحة')}</label><input type="number" inputmode="numeric" data-in="cm" data-f="rk" value="${n.rest.kcal}"></div><div><label class="fl2">${LA('Protein g','بروتين غ')}</label><input type="number" inputmode="numeric" data-in="cm" data-f="rp" value="${n.rest.p}"></div></div>
  <label class="fl2">${LA('Eating tips, one per line','نصائح الأكل، واحدة في كل سطر')}</label><textarea data-in="cm" data-f="tips" rows="3" style="width:100%">${esc((n.tips||[]).join('\n'))}</textarea>
  <label class="fl2">${LA('Habits to track','عادات للمتابعة')}</label>${(p.habits||[]).map((h,i)=>`<div class="cmrow"><span>${esc((h.e||'')+' '+h.n)}</span><button class="mini" data-a="cmhdel" data-v="${i}" aria-label="${esc(LA('Remove','احذف'))}">✕</button></div>`).join('')}
  <div class="grid2"><input id="cmhab" maxlength="40" placeholder="${esc(LA('e.g. 10 min walk after dinner','مثلًا مشي 10 دقائق بعد العشاء'))}"><button class="cta ghost u-m-0" data-a="cmhadd">${LA('Add habit','أضف عادة')}</button></div>
  <label class="fl2">${LA('Note to your client','ملاحظة لعميلك')}</label><textarea data-in="cm" data-f="note" rows="2" maxlength="600" style="width:100%">${esc(p.note||'')}</textarea>
  <button class="cta u-c-ok" data-a="cmsendplan">${LA('Send plan','أرسل الخطة')}</button><button class="cta ghost" data-a="cmopen" data-v="${st.cid}">${LA('Back','رجوع')}</button>`)}
const cmMac=(kcal,p)=>{kcal=Math.max(1000,Math.min(6000,Math.round(+kcal||0)));p=Math.max(30,Math.min(400,Math.round(+p||0)));const f=Math.round(kcal*.27/9);return{kcal,p,f,c:Math.max(0,Math.round((kcal-p*4-f*9)/4))}};
async function cmAiBuild(){const st=UI.cm;if(!st||st.busy)return;const c=cmById(st.cid),a=cmAns(c),P=buildPlan(a);st.busy=true;st.err='';cmEditor();
  try{if(inHealthFlag(a)||inMinor(a))throw new Error('health');
    const r=await aiFetch('/api/plan-ai',{method:'POST',headers:aiHeaders(),body:JSON.stringify({req:aiPlanReq(a,P)})}),j=await r.json().catch(()=>({}));aiuNote(j);
    if(!r.ok)throw new Error(j.error==='allowance'?'allowance':j.error==='consent'?'consent':r.status===501?'off':r.status===429?'limit':'fail');
    const pk=aiToPkg(j.plan||{},a,P);if(!pk)throw new Error('fail');
    st.pkg.plan.tpls=pk.tpls;st.pkg.nplan=Object.assign({},pk.nplan,{src:'coach'});st.pkg.habits=pk.habits.map(h=>({n:h.n,e:h.e,link:h.link}));if(!st.pkg.note&&pk.summary)st.pkg.note=pk.summary}
  catch(e){st.err=e.message==='consent'?aiNoMsg():e.message==='allowance'?aiLimitMsg():e.message==='health'?LA('AI plans aren’t built for clients under 18 or with a health check flag that a doctor hasn’t cleared.','لا تُبنى خطط الذكاء الاصطناعي لمن هم دون 18 أو لمن لديه علامة في الفحص الصحي لم يسمح بها الطبيب.'):e.message==='off'?LA('AI plans aren’t switched on yet.','خطط الذكاء الاصطناعي غير مفعلة بعد.'):e.message==='limit'?LA('Today’s AI plan limit is reached on this phone.','وصلت إلى حد خطط الذكاء الاصطناعي اليوم على هذا الهاتف.'):LA('Couldn’t build an AI plan just now.','تعذر بناء خطة بالذكاء الاصطناعي الآن.')}
  st.busy=false;if(UI.cm===st)cmEditor()}
async function cmSendPlan(){const st=UI.cm;if(!st)return;const c=cmById(st.cid);if(!c)return;const p=st.pkg;
  p.v=(c.planV||0)+1;p.sent=Date.now();const out={v:p.v,sent:p.sent,src:'coach',sc:p.sc,note:p.note||'',plan:p.plan,nplan:p.nplan,habits:p.habits};
  const enc=await sealState(out,await cmKey(c.key));await cmApi('PUT','id='+c.id+'&box=plan',c.tok,{enc});
  c.planV=p.v;c.lastPlan=clone(p);save()}

/* ---------- Coaching hub (More menu) and Home cards ---------- */
function cmHub(){const L=S.coachLink,n=cmClients().length;
  openSheet(`<h4 class="disp">${LA('Coaching','التدريب مع مدرب')}</h4>
  <button class="obopt" data-a="cmme"><b>${LA('I have a coach','لدي مدرب')}</b><span>${L?(L.ended?LA('Link ended','انتهى الرابط'):LA('Connected','متصل')):LA('Open their invite link','افتح رابط دعوته')}</span></button>
  <button class="obopt" data-a="cmclients"><b>${LA('I coach clients','أدرّب عملاء')}</b><span>${n?LA(`${n} clients`,`${n} عملاء`):LA('Invite clients and send plans','ادعُ العملاء وأرسل الخطط')}</span></button>
  <button class="obopt" data-a="coach"><b>${LA('Share a read-only link','شارك رابطًا للقراءة فقط')}</b><span>${LA('Your last 6 weeks','آخر 6 أسابيع')}</span></button>
  <button class="cta ghost" data-a="close">${LA('Close','إغلاق')}</button>`)}
function cmCard(){let h='';const L=S.coachLink;
  if(L&&L.pending)h+=`<section class="card cmcard" aria-label="${esc(LA('Coach','المدرب'))}"><h3 class="disp">${LA('Your coach sent a new plan','أرسل مدربك خطة جديدة')}</h3><button class="cta u-m-0" data-a="cmplan">${LA('See the plan','اعرض الخطة')}</button></section>`;
  const need=cmClients().filter(c=>c.joined&&!c.gone&&cmFlags(c).length);
  if(need.length)h+=`<section class="card cmcard" aria-label="${esc(LA('Clients','العملاء'))}"><h3 class="disp">${LA(`${need.length} ${need.length===1?'client needs':'clients need'} a look`,`${need.length} من العملاء بحاجة إلى نظرة`)}</h3><p>${need.slice(0,3).map(c=>esc(cmName(c)+': '+cmFlags(c)[0])).join('<br>')}</p><button class="cta u-m-0" data-a="cmclients">${LA('Open clients','افتح العملاء')}</button></section>`;
  return h}
function cmSub(){const L=S.coachLink,n=cmClients().length;return L&&!L.ended?(L.pending?LA('New plan from your coach','خطة جديدة من مدربك'):LA('Connected to your coach','متصل بمدربك')):n?LA(`${n} clients`,`${n} عملاء`):LA('Work with a coach, or coach clients','اعمل مع مدرب، أو درّب عملاء')}

function cmTick(){if(document.visibilityState!=='visible')return;
  if(S.coachLink&&!S.coachLink.ended){cmPull();cmPush(false).catch(()=>{})}
  if(cmClients().length)cmRefresh(false).catch(()=>{})}
setTimeout(()=>{cmShow();cmTick()},900);
/* while IRON is open: a coach waiting for someone to join, and a client waiting for a first plan, hear soon */
setInterval(()=>{if(document.visibilityState!=='visible')return;const L=S.coachLink,open=!!document.querySelector('#panel [data-cm]');
  if(cmPending()&&(open||Date.now()-(UI.cmLast||0)>6e4))cmRefresh(true).catch(()=>{});
  if(L&&!L.ended&&!L.pending&&Date.now()-(UI.cmPulled||0)>(L.planV||Date.now()-L.joined>7*864e5?6e5:6e4)){UI.cmPulled=Date.now();cmPull()}},15e3);
document.addEventListener('visibilitychange',cmTick);

document.addEventListener('input',ev=>{const el=ev.target;if(!el.dataset||el.dataset.in!=='cm'||!UI.cm)return;const p=UI.cm.pkg,n=p.nplan,f=el.dataset.f;
  if(f==='tk'||f==='tp')n.train=cmMac(f==='tk'?el.value:n.train.kcal,f==='tp'?el.value:n.train.p);
  if(f==='rk'||f==='rp')n.rest=cmMac(f==='rk'?el.value:n.rest.kcal,f==='rp'?el.value:n.rest.p);
  if(f==='tips')n.tips=el.value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,6).map(x=>x.slice(0,200));
  if(f==='note')p.note=el.value.slice(0,600)});
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,v=el.dataset.v;
  if(a==='cmhub')cmHub();
  else if(a==='cmme')cmClientSheet();
  else if(a==='cmsh'){UI.cmShare[v]=UI.cmShare[v]?0:1;cmJoinSheet()}
  else if(a==='cmjoin'){el.disabled=true;cmJoin()}
  else if(a==='cmnojoin'){cmDrop();closeSheet();toast(LA('Invite closed. Open the link again any time','أُغلقت الدعوة. افتح الرابط مجددًا في أي وقت'))}
  else if(a==='cmsh2'&&S.coachLink){const sh=S.coachLink.share=S.coachLink.share||{};sh[v]=sh[v]?0:1;save();cmClientSheet()}
  else if(a==='cmpush'){el.disabled=true;cmPush(true).then(()=>{toast(LA('Update sent to your coach','أُرسل التحديث إلى مدربك'));cmClientSheet()}).catch(()=>{el.disabled=false;toast(LA('Couldn’t send. Check your connection','تعذر الإرسال. تحقق من الاتصال'))})}
  else if(a==='cmplan')cmPlanSheet();
  else if(a==='cmapply')cmApply();
  else if(a==='cmundo')cmUndo();
  else if(a==='cmleave'&&S.coachLink){const L=S.coachLink;if(!confirm(LA('Leave your coach? They will no longer see your progress. Your current plan stays.','مغادرة مدربك؟ لن يرى تقدمك بعد الآن. تبقى خطتك الحالية.')))return;
    cmApi('DELETE','id='+L.id,L.tok).catch(()=>{}).then(()=>{delete S.coachLink;save();closeSheet();rerender();toast(LA('You left your coach','غادرت مدربك'))})}
  else if(a==='cmclients'){cmClientsSheet();cmRefresh(true).catch(()=>{})}
  else if(a==='cmpaste'){const m=/#coach=[a-f0-9.]+/.exec((document.getElementById('cmpaste')||{}).value||'');if(!m||!cmTake(m[0]))toast(LA('That isn’t an IRON invite link','هذا ليس رابط دعوة من IRON'))}
  else if(a==='cmrefresh'){el.disabled=true;cmRefresh(true).then(()=>{cmClientsSheet();if(document.getElementById('toast').classList.contains('hide'))toast(LA('Up to date','كل شيء محدّث'))}).catch(()=>{el.disabled=false})}
  else if(a==='cmnew'){el.disabled=true;cmNewClient((document.getElementById('cmlabel')||{}).value).then(c=>cmClientDetail(c.id)).catch(()=>{el.disabled=false;toast(LA('Couldn’t make an invite. Check your connection','تعذر إنشاء الدعوة. تحقق من الاتصال'))})}
  else if(a==='cmopen'){UI.cm=null;cmClientDetail(v)}
  else if(a==='cmsend'){const c=cmById(v);if(!c||!c.url)return;if(navigator.share)navigator.share({title:LA('Join me on IRON','انضم إليّ على IRON'),url:c.url}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(c.url).then(()=>toast(LA('Link copied','نُسخ الرابط'))).catch(()=>{})}
  else if(a==='cmremove'){const c=cmById(v);if(!c||!confirm(LA('Remove this client? Their link ends for both of you.','حذف هذا العميل؟ ينتهي الرابط لكما معًا.')))return;cmApi('DELETE','id='+c.id,c.tok).catch(()=>{});S.coachClients=cmClients().filter(x=>x.id!==v);save();UI.cmc=null;cmClientsSheet()}
  else if(a==='cmedit')cmEditStart(v);
  else if(a==='cmrules'&&UI.cm){const c=cmById(UI.cm.cid),b=cmBase(c);UI.cm.pkg.plan=b.plan;UI.cm.pkg.keys=b.keys;UI.cm.pkg.sc=b.sc;cmEditor()}
  else if(a==='cmai'){const st=UI.cm,P=st&&buildPlan(cmAns(cmById(st.cid)));if(st)planAiScene(cmAiBuild,P.map,P.tpls,()=>UI.cm===st&&!st.err?st.pkg.plan.tpls:null,true)}
  else if(a==='cmnmode'&&UI.cm){UI.cm.pkg.nplan.mode=v;cmEditor()}
  else if((a==='cmswap'||a==='cmdel')&&UI.cm){const c=cmById(UI.cm.cid),t=UI.cm.pkg.plan.tpls[el.dataset.k],b=t&&t.blocks[+el.dataset.b];if(!b)return;const i=+el.dataset.i;
    if(a==='cmdel'){b.i.splice(i,1);if(!b.i.length)t.blocks.splice(+el.dataset.b,1)}
    else{const used=new Set(t.blocks.flatMap(x=>x.i.map(y=>y[0]))),alt=cmAlts(c,b.i[i][0],used);if(!alt.length){toast(LA('No other exercise of this kind fits their equipment and injuries','لا يوجد تمرين آخر من هذا النوع يناسب معداته وإصاباته'));return}const cur=UI.cm.swapIx=(UI.cm.swapIx||0)+1;b.i[i]=[alt[cur%alt.length],b.i[i][1]]}
    const pn=document.getElementById('panel'),y=pn?pn.scrollTop:0;cmEditor();if(pn)pn.scrollTop=y}
  else if(a==='cmhadd'&&UI.cm){const inp=document.getElementById('cmhab'),t=inp&&inp.value.trim();if(!t)return;(UI.cm.pkg.habits=UI.cm.pkg.habits||[]).push({n:t.slice(0,40),e:'✅'});cmEditor()}
  else if(a==='cmhdel'&&UI.cm){UI.cm.pkg.habits.splice(+v,1);cmEditor()}
  else if(a==='cmsendplan'&&UI.cm){const st=UI.cm;if(!Object.values(st.pkg.plan.tpls).every(t=>t.blocks.length)){toast(LA('Every session needs at least one exercise','كل جلسة تحتاج تمرينًا واحدًا على الأقل'));return}el.disabled=true;
    cmSendPlan().then(()=>{const id=st.cid;UI.cm=null;cmClientDetail(id);toast(LA('Plan sent. Your client sees it next time they open IRON','أُرسلت الخطة. سيراها عميلك عند فتح IRON'))}).catch(()=>{el.disabled=false;toast(LA('Couldn’t send the plan. Check your connection','تعذر إرسال الخطة. تحقق من الاتصال'))})}});
