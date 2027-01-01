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
     health check) and builds a plan. The screens are in 44-coaching-page.js, the plan builder in
     45-plan-builder.js and the client's movement videos in 46-coach-video.js.
   - The client sees "Your coach sent a new plan" on Home and chooses when to use it; the previous
     plan is kept so they can go back.
   ===================================================================== */
const CM_INV='iron-coach-invite';
const cmKey=hex=>crypto.subtle.importKey('raw',hex2u8(hex),'AES-GCM',false,['encrypt','decrypt']);
async function cmApi(method,qs,tok,body){
  const h={'Content-Type':'application/json'};if(tok)h['x-cl-tok']=tok;const me=typeof acct==='function'&&acct();if(me&&me.token)h['x-iron-session']=me.token;/* only so the server can tell which plan this side is on */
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
const CM_SHARE=[['train',LA('Workouts, sets and lifts','التمارين والمجموعات والأوزان')],['whoop',LA('WHOOP recovery and sleep','استشفاء ونوم WHOOP')],['body',LA('Weight and body composition','الوزن وتكوين الجسم')],['food',LA('Food you log','الأكل الذي تسجله')],['habits',LA('Habits','العادات')],['supps',LA('Supplements you take','المكمّلات التي تتناولها')],['recov',LA('Recovery sessions','جلسات التعافي')]];
/* Apple Health has a switch of its own, off until the person turns it on */
const cmShareList=()=>hkOn()?[...CM_SHARE,['health',LA('Apple Health recovery and sleep','التعافي والنوم من تطبيق صحتي')]]:CM_SHARE;

/* =========================== CLIENT SIDE =========================== */
/* an invite can arrive at any moment: at start, in a page that is already open, from the iPhone app or pasted in */
function cmTake(hash){if(!cmKeep(hash))return false;UI.cmShown=0;cmShow();return true}
window.addEventListener('hashchange',()=>{if(cmFromAddress()){UI.cmShown=0;cmShow()}});
/* show the invite as soon as nothing is in the way. The first screen says a coach is waiting until setup is done */
let CM_WAIT=null;
function cmShow(){clearTimeout(CM_WAIT);const v=cmInvite();if(!v||UI.cmShown)return;
  if(S.coachLink&&S.coachLink.id===v.id&&!S.coachLink.ended){cmDrop();closeSheet();cpOpen('me');return}
  cmOpened(v);const onb=document.getElementById('onb'),setup=onb&&!onb.classList.contains('hide');
  if(setup&&UI.ob&&UI.ob.land&&!document.querySelector('#onb [data-cminv]'))drawOb();
  if(setup||document.getElementById('intro')){CM_WAIT=setTimeout(cmShow,500);return}
  UI.cmShown=1;cmJoinSheet()}
/* tell the coach's phone the invite was opened, once; an invite that no longer works is dropped here */
const cmDead=()=>{cmDrop();if(UI.ob&&UI.ob.land)drawOb();else if(document.querySelector('#panel [data-a="cmjoin"]'))closeSheet();toast(LA('This invite was already used or has expired. Ask your coach for a new one','هذه الدعوة مستخدمة أو منتهية. اطلب دعوة جديدة من مدربك'))};
function cmOpened(v){if(UI.cmTold===v.id)return;UI.cmTold=v.id;
  cmApi('POST','',null,{op:'open',id:v.id,inv:v.inv}).catch(e=>{if([403,404,409].includes(e.status)){const now=cmInvite();if(now&&now.id===v.id)cmDead()}else UI.cmTold=null})}
function cmJoinSheet(){const v=cmInvite();if(!v)return;if(!UI.chj)UI.chs=null;UI.chj=1;UI.chs=UI.chs||{k:'w6'};UI.cmShare=UI.cmShare||{train:1,whoop:1,body:1,food:1,habits:1,supps:1,recov:1};const sh=UI.cmShare;
  const own=cmById(v.id),other=S.coachLink&&!S.coachLink.ended;
  openSheet(`<h4 class="disp">${LA('Your coach invited you','دعاك مدربك')}</h4>${own?`<div class="note">${LA('You made this invite yourself. Your client opens it on their own phone. Join only to try it out.','أنت من أنشأ هذه الدعوة. يفتحها عميلك على هاتفه. انضم فقط للتجربة.')}</div>`:other?`<div class="note">${LA('You already have a coach. Joining this one ends that link.','لديك مدرب بالفعل. الانضمام إلى هذا المدرب ينهي ذلك الرابط.')}</div>`:''}
  <p class="muted u-fs-14 u-m-0-0-8">${LA('Your coach can send you plans and see what you choose below, plus your setup answers (goal, schedule, equipment, injuries and health check). It is encrypted; only you and your coach can read it. If your coach builds the plan with AI, your answers go to Anthropic’s Claude without your name. You can leave at any time.','يمكن لمدربك إرسال خطط لك ورؤية ما تختاره أدناه، وإجابات الإعداد (الهدف والجدول والمعدات والإصابات والفحص الصحي). كل شيء مشفّر ولا يقرؤه إلا أنت ومدربك. إذا بنى مدربك الخطة بالذكاء الاصطناعي، تُرسل إجاباتك إلى Claude من Anthropic دون اسمك. يمكنك المغادرة في أي وقت.')}</p>
  <label class="fl2">${LA('How far back','إلى أي مدى')}</label>${chPickHTML(UI.chs)}<label class="fl2">${LA('Share with your coach','شارك مع مدربك')}</label>${cmShareList().map(([k,l])=>tgl(l,sh[k],`data-a="cmsh" data-v="${k}"`)).join('')}
  <button class="cta u-c-ok" data-a="cmjoin">${LA('Join my coach','انضم إلى مدربي')}</button><button class="cta ghost" data-a="cmnojoin">${LA('Not now','ليس الآن')}</button>`)}
async function cmJoin(){const v=cmInvite();if(!v)return;const sp=clone(UI.chs)||{k:'w6'},r=chDays(sp);if(r.a&&r.b&&r.a>r.b||sp.k==='dates'&&!r.a&&!r.b){toast(LA('Check the dates','تحقق من التواريخ'));const b=document.querySelector('#panel [data-a="cmjoin"]');if(b)b.disabled=false;return}
  try{const j=await cmApi('POST','',null,{op:'join',id:v.id,inv:v.inv}),old=S.coachLink;
    if(old&&old.tok&&!old.ended)cmApi('DELETE','id='+old.id,old.tok).catch(()=>{});
    S.coachLink={id:v.id,key:v.key,tok:j.tok,share:Object.assign({},UI.cmShare||{}),span:sp,joined:Date.now(),planAt:0,planV:0,lastPush:0};save();
    UI.chs=null;UI.chj=0;S.coachLink.histDue=1;save();cmDrop();rerender();chSendAll().catch(()=>{});
    openSheet(`<h4 class="disp">${LA('You’re connected','أنت متصل الآن')}</h4><p class="u-fs-15">${LA('Your coach can see your progress. When they send a plan, it shows on Home.','يستطيع مدربك متابعة تقدمك. عندما يرسل خطة ستظهر في الرئيسية.')}</p><button class="cta u-c-ok" data-a="close">${LA('Done','تم')}</button>`)}
  catch(e){if([403,404,409].includes(e.status))cmDead();
    else{const b=document.querySelector('#panel [data-a="cmjoin"]');if(b)b.disabled=false;toast(LA('Couldn’t join. Check your connection and try again','تعذر الانضمام. تحقق من الاتصال وحاول مجددًا'))}}}

/* what the client's phone sends: only what they chose to share, plus setup answers */
function cmClientData(){const L=S.coachLink,sh=L.share||{},t=todayS(),R=chDays(L.span),days=[];for(let i=13;i>=0;i--)if(chIn(R,addD(t,-i)))days.push(addD(t,-i));/* only days inside the period the client picked */
  let snap=null;if(sh.train||sh.whoop||sh.body||sh.health){try{snap=coachSnapshot(sh)}catch(e){snap=null}if(snap){if(!sh.train){snap.sessions=[];snap.lifts=[]}if(!sh.body)snap.wt=[];if(R){const f=l=>l.filter(x=>chIn(R,x[0]));delete snap.adh;snap.sessions=snap.sessions.filter(x=>chIn(R,x.d));snap.rec=f(snap.rec);snap.wt=f(snap.wt);snap.lifts=snap.lifts.map(x=>({n:x.n,pts:f(x.pts)})).filter(x=>x.pts.length)}}}
  const planned=days.filter(d=>d<t&&inPlan(d)&&isTraining(tplOf(d))&&T[tplOf(d)]&&T[tplOf(d)].k!=='long'),done=planned.filter(d=>S.done&&S.done[d]);
  const food=sh.food?days.map(d=>{const n=nutTot(d),g=nutMacros(d);return n.list.length?[d,n.kcal,Math.round(n.p),g.kcal,g.prot]:null}).filter(Boolean):null;
  const habs=sh.habits?(S.habits||[]).map(h=>({n:h.n,e:h.e,coach:h.from==='coach',done:days.filter(d=>habDone(h.id,d)).length,of:days.length})).filter(h=>h.of):null;
  let ans=S.prof&&S.prof.ans?clone(S.prof.ans):null;if(ans){delete ans.sq}/* the supplement quiz stays on the phone */
  return Object.assign({v:1,at:Date.now(),name:(ans&&ans.name)||'',ans,plan:{start:S.start,end:S.end,src:(S.prof&&S.prof.src)||'rules',coachV:L.planV||0,on:L.applied&&S.prof&&S.prof.src==='coach'?1:0},adh14:planned.length?{done:done.length,of:planned.length}:null,missed:planned.length-done.length,snap,food,habs,vfull:L.vfull||'',vids:typeof cvList==='function'?cvList(L):[],share:sh,span:L.span||null},ccShare(sh,days))}
async function cmPush(force){const L=S.coachLink;if(!L||!L.tok||L.ended)return;if(!force&&Date.now()-(L.lastPush||0)<3600e3)return;
  const enc=await sealState(cmClientData(),await cmKey(L.key));await cmApi('PUT','id='+L.id+'&box=data',L.tok,{enc});L.lastPush=Date.now();save()}
async function cmPull(){const L=S.coachLink;if(!L||!L.tok||L.ended)return;
  try{const st=await cmApi('GET','id='+L.id,L.tok),key=await cmKey(L.key);let changed=false;
    if((st.video||'off')!==(L.video||'off')){L.video=st.video;changed=true}
    if(st.replyAt&&st.replyAt>(L.replyAt||0)){const j=await cmApi('GET','id='+L.id+'&box=reply',L.tok),r=await openState(j.enc,key);L.replyAt=j.at;if(typeof cvTakeReplies==='function')cvTakeReplies(L,r);changed=true}
    if(st.planAt&&st.planAt>(L.planAt||0)){const j=await cmApi('GET','id='+L.id+'&box=plan',L.tok),pkg=await openState(j.enc,key);L.planAt=j.at;changed=true;
      if(pkg&&+pkg.v>(L.planV||0))L.pending=pkg}
    if(changed){save();if(!cpTyping())rerender()}}
  catch(e){if(e.status===404||e.status===403){L.ended=true;save();rerender()}}}
/* the coach's own numbers for one exercise: sets, reps (or seconds), reps in reserve, rest, tempo, weight (kg or % of best), a note, and a video asked for */
function cmNums(p,ex){if(!p||typeof p!=='object'||!E[ex])return null;const n=(v,lo,hi)=>v===''||v==null||!isFinite(+v)?null:Math.min(hi,Math.max(lo,+v)),o={s:Math.round(n(p.s,1,10)||3)};
  const r=String(p.r==null?'':p.r).match(/^\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?/);
  if(E[ex].t)o.r=Math.round(Math.min(900,Math.max(5,r?+r[1]:E[ex].s||30)));else{const a=r?Math.max(1,Math.min(100,+r[1])):8,b=r&&r[2]?Math.max(a,Math.min(100,+r[2])):r?a:12;o.r=a===b?String(a):a+'-'+b}
  const i=n(p.i,0,6),q=n(p.q,0,600),w=n(p.w,0,500),pc=n(p.pc,20,110);if(i!=null)o.i=Math.round(i);if(q!=null)o.q=Math.round(q);
  if(w&&!E[ex].bw&&!E[ex].t)o.w=Math.round(w*10)/10;else if(pc&&!E[ex].bw&&!E[ex].t)o.pc=Math.round(pc);
  const t=String(p.t||'').match(/^\s*([0-9x])[-\s/]?([0-9x])[-\s/]?([0-9x])[-\s/]?([0-9x])\s*$/i);if(t)o.t=t.slice(1).join('-').toLowerCase();
  const note=String(p.n||'').trim().slice(0,240);if(note)o.n=note;if(p.v)o.v=1;return o}
const cmItem=(x,role)=>{const p=cmNums(x[3],x[0]);return p?[x[0],role,0,p]:[x[0],role]};
/* a coach's plan is checked before use: unknown exercises are dropped, numbers kept sane */
function cmCheckPlan(pkg){const P=pkg&&pkg.plan;if(!P||!P.tpls||typeof P.tpls!=='object')return null;const tpls={},num=(v,lo,hi,d)=>Math.min(hi,Math.max(lo,Math.round(+v||d)));
  Object.keys(P.tpls).slice(0,8).forEach(k=>{if(!/^[A-Za-z0-9]{1,12}$/.test(k))return;const t=P.tpls[k]||{};
    const blocks=(t.blocks||[]).map(b=>{const i=((b&&b.i)||[]).filter(x=>Array.isArray(x)&&E[x[0]]&&['main','sec','acc','arm','pre'].includes(x[1])).slice(0,3).map(x=>cmItem(x,x[1]));return i.length?Object.assign({i},b.opt?{opt:1}:{},b.arms?{arms:1}:{}):null}).filter(Boolean);
    if(!blocks.length)return;
    tpls[k]={n:String(t.n||k).slice(0,40),f:String(t.f||'').slice(0,80),k:['upper','lower','full'].includes(t.k)?t.k:'full',mob:String(t.mob||'p_full').slice(0,20),wu:String(t.wu||'p_full').slice(0,20),blocks,
      core:(t.core||[]).filter(x=>Array.isArray(x)&&E[x[0]]).slice(0,4).map(x=>cmItem(x,E[x[0]].t?'coreT':'coreR')),cardio:Object.assign({m:String((t.cardio&&t.cardio.m)||'').slice(0,40),z:t.cardio&&t.cardio.z==='int'?'int':'z2'},t.cardio&&+t.cardio.min>0?{min:num(t.cardio.min,5,180,20)}:{},t.cardio&&t.cardio.none?{none:1}:{})}});
  if(!Object.keys(tpls).length)return null;
  const lists=o=>{const out={};Object.keys(o||{}).slice(0,8).forEach(k=>{out[k]=(o[k]||[]).filter(x=>Array.isArray(x)&&E[x[0]]).slice(0,8).map(x=>[x[0],Math.max(1,Math.min(600,+x[1]||30))])});return out};
  const map={};for(let i=0;i<7;i++){const v=P.map&&P.map[i];map[i]=v==='rest'||v==='long'||tpls[v]?v:'rest'}
  const keys=new Set(Object.values(map));Object.keys(tpls).forEach(k=>{if(!keys.has(k))delete tpls[k]});
  const mob=lists(P.mob),wu=lists(P.wu);Object.values(tpls).forEach(t=>{if(!mob[t.mob])t.mob=Object.keys(mob)[0]||'upper';if(!wu[t.wu])t.wu=Object.keys(wu)[0]||'upper'});
  const n=pkg.nplan,co=P.co&&typeof P.co==='object'?P.co:null;
  const day=m=>({kcal:num(m&&m.kcal,1000,6000,2200),p:num(m&&m.p,30,400,140),c:num(m&&m.c,0,900,220),f:num(m&&m.f,20,300,70)});
  const names=new Set(FOOD_DB.map(f=>f.name)),meals={};if(n&&n.meals)['b','l','d','s'].forEach(m=>{const o=(n.meals[m]||[]).map(op=>(op||[]).filter(x=>Array.isArray(x)&&names.has(x[0])).map(x=>[x[0],num(x[1],5,600,100)])).filter(op=>op.length);if(o.length)meals[m]=o.slice(0,3)});
  return{v:+pkg.v||1,sent:+pkg.sent||Date.now(),note:String(pkg.note||'').slice(0,600),sc:pkg.sc&&typeof pkg.sc==='object'?pkg.sc:null,care:Array.isArray(pkg.supps)?1:0,supps:ccSuppsIn(pkg.supps),recov:ccRecIn(pkg.recov),/* care: this coach's IRON sends supplements and recovery */
    plan:{tpls,mob,wu,rot:{},map,target:num(P.target,30,150,60),cardioRange:Array.isArray(P.cardioRange)?P.cardioRange.slice(0,2).map(x=>num(x,0,60,10)):[8,14],co:co?{n:String(co.n||'').slice(0,40),weeks:num(co.weeks,1,52,8),prog:['same','reps','sets'].includes(co.prog)?co.prog:'same',deload:[0,4,5,6,8].includes(+co.deload)?+co.deload:0,auto:co.auto?1:0}:null},
    nplan:n?{mode:['targets','meals','habits'].includes(n.mode)?n.mode:'targets',src:'coach',train:day(n.train),rest:day(n.rest),meals:Object.keys(meals).length===4?meals:null,menu:n.mode==='meals'?ccMenu(n.menu):[],tips:(n.tips||[]).map(t=>String(t).slice(0,200)).filter(Boolean).slice(0,6),note:String(n.note||'').slice(0,400)}:null,
    habits:(pkg.habits||[]).slice(0,8).map((h,i)=>Object.assign({id:'hc'+Date.now()+i,n:String(h.n||'').slice(0,40),e:String(h.e||'✅').slice(0,4),c:HAB_COLORS[i%HAB_COLORS.length],from:'coach'},h.link&&['steps','sleep'].includes(h.link.k)?{link:{k:h.link.k,t:Math.max(1,+h.link.t||(h.link.k==='steps'?8000:7))}}:{})).filter(h=>h.n)}}
function cmApply(){const L=S.coachLink,pkg=L&&cmCheckPlan(L.pending);if(!pkg){toast(LA('This plan couldn’t be used. Ask your coach to send it again','تعذر استخدام هذه الخطة. اطلب من مدربك إرسالها مجددًا'));return}
  const take=ccTake(pkg);if(take.sh)L.share=Object.assign({},L.share,{supps:1,recov:1});
  cmUse(pkg,take);L.planV=pkg.v;L.note=pkg.note;L.applied=Date.now();delete L.pending;save();location.reload()}
/* puts a checked plan in place from today (tomorrow when today is already logged). Earlier days keep their sessions (S.prof.was, S.prof.oldT) */
function cmUse(pkg,take){const t=todayS(),P=pkg.plan,co=P.co||{},old=S.prof||{};
  S.coachPrev={prof:clone(S.prof),map:clone(S.map),nplan:clone(S.nplan||null),habits:clone(S.habits||[]),custom:clone(S.custom||null),end:S.end,start:S.start,moves:clone(S.moves||{}),swaps:clone(S.swaps||{}),supps:clone(S.supps||[]),recov:clone(S.recov||[])};
  if(pkg.nplan)S.nplan=pkg.nplan;S.habits=(S.habits||[]).filter(h=>h.from!=='coach').concat(pkg.habits);
  if(pkg.care){ccPutSupps((take||pkg).supps);ccPutRec((take||pkg).recov)}
  if(ccSameTraining(P))return;/* only food, supplements or recovery changed: the workouts and the week they are in go on */
  const over=t>S.end,weeks=co.weeks||(over?12:0);if(over){S.start=t;S.end=t}/* the old plan had run out: this one starts the calendar again */
  let from=t<S.start?S.start:t;if(from===t&&(S.done&&S.done[t]||typeof msLogged==='function'&&msLogged(t)))from=addD(t,1);
  const was={},oldT={};for(let d=S.start;d<from;d=addD(d,1)){const k=(old.was&&old.was[d])||baseTpl(d);if(k&&T[k]&&!TRAVEL.includes(k)){was[d]=k;if(!['rest','long'].includes(k))oldT[k]=clone(T[k])}}
  Object.keys(S.moves||{}).forEach(d=>{const k=S.moves[d];if(d>=from)delete S.moves[d];else if(T[k]&&!['rest','long'].includes(k)&&!TRAVEL.includes(k))oldT[k]=clone(T[k])});
  Object.keys(S.swaps||{}).forEach(d=>{if(d>=from)delete S.swaps[d]});
  /* new names for the new sessions, so a past day never picks up a new one */
  const tag='c'+Date.now().toString(36)+'_',tpls={},map={};Object.keys(P.tpls).forEach(k=>{tpls[tag+k]=P.tpls[k]});for(let i=0;i<7;i++)map[i]=P.tpls[P.map[i]]?tag+P.map[i]:P.map[i];
  S.prof=S.prof||{ans:{},sc:pkg.sc,created:t};S.prof.was=was;S.prof.oldT=oldT;S.prof.src='coach';if(pkg.sc&&!S.prof.sc)S.prof.sc=pkg.sc;
  S.prof.plan={tpls,mob:P.mob,wu:P.wu,rot:{},target:P.target,cardioRange:P.cardioRange};
  if(P.co)S.prof.plan.co=Object.assign({},co,{from});S.prof.plan.sig=ccSig(P);
  S.map=map;if(S.custom)S.custom=Object.assign({},S.custom,{maps:[],target:0});/* a week set in the Plan builder gives way to this one */
  const end=addD(sunOf(from),weeks*7-1);if(weeks&&S.end<end)S.end=end}
function cmUndo(){const b=S.coachPrev;if(!b)return;if(b.supps)b.supps=b.supps.concat((S.supps||[]).filter(s=>s.from!=='coach'&&!b.supps.some(q=>q.id===s.id)));/* one the client added since stays */S.prof=b.prof;S.map=b.map;S.nplan=b.nplan;S.habits=b.habits;if('custom'in b)S.custom=b.custom;if(b.recov)b.recov=rcBack(b.recov);['end','start','moves','swaps','supps','recov'].forEach(k=>{if(b[k])S[k]=b[k]});delete S.coachPrev;save();location.reload()}
function cmPlanSheet(){const L=S.coachLink;if(!L||!L.pending)return;const p=L.pending,q=cmCheckPlan(p),same=q&&ccSameTraining(q.plan);
  openSheet(`<h4 class="disp">${LA('Plan from your coach','خطة من مدربك')}</h4>${p.note?`<div class="note">${esc(String(p.note).slice(0,600))}</div>`:''}<div class="cxprev">${cxPlanPreview(p)}${q?ccPreview(q):''}</div>
  <p class="muted u-fs-13">${same?LA('Your workouts stay as they are. You can go back in Coaching.','تبقى تمارينك كما هي. يمكنك العودة من التدريب.'):LA('It replaces your sessions from today. Your logs stay, and you can go back in Coaching.','تحل محل جلساتك من اليوم. تبقى سجلاتك ويمكنك العودة من التدريب.')}</p>
  <button class="cta u-c-ok" data-a="cmapply">${LA('Use it from today','استخدمها من اليوم')}</button><button class="cta ghost" data-a="close">${LA('Later','لاحقًا')}</button>`)}
/* =========================== COACH SIDE =========================== */
const cmClients=()=>S.coachClients=S.coachClients||[];
const cmById=id=>cmClients().find(c=>c.id===id);
async function cmNewClient(label){const j=await cmApi('POST','',null,{op:'new'}),key=u82hex(crypto.getRandomValues(new Uint8Array(32)));
  const c={id:j.id,tok:j.tok,key,label:String(label||'').trim().slice(0,40)||LA('New client','عميل جديد'),created:Date.now(),url:cmBaseUrl()+'#coach='+j.id+'.'+j.inv+'.'+key,joined:false,planV:0};
  cmClients().push(c);save();return c}
/* someone was invited in the last few days and hasn't joined yet: look more often */
const cmPending=()=>cmClients().some(c=>!c.joined&&!c.gone&&Date.now()-c.created<3*864e5);
async function cmRefresh(force){const list=cmClients();if(!list.length)return;if(!force&&Date.now()-(UI.cmLast||0)<(cmPending()?45e3:10*60e3))return;UI.cmLast=Date.now();let changed=false;const came=[];
  await Promise.all(list.map(async c=>{try{const st=await cmApi('GET','id='+c.id,c.tok);if((st.video||'off')!==(c.video||'off')){c.video=st.video;changed=true}if(st.joined&&!c.joined){c.joined=true;delete c.url;came.push(c);changed=true}
    if((st.histAt||0)!==(c.histAt||0)){c.histAt=st.histAt||0;changed=true;if(UI.tab==='coaching'&&['client','prog'].includes(cpAt().v)&&cpAt().id===c.id)chLoad(c)}
    if(!c.joined&&st.openedAt&&st.openedAt!==c.opened){c.opened=st.openedAt;changed=true}
    if(st.dataAt&&st.dataAt>(c.dataAt||0)){const j=await cmApi('GET','id='+c.id+'&box=data',c.tok);c.data=await openState(j.enc,await cmKey(c.key));if(Array.isArray(c.data.vids))cvPics(c.data.vids,v=>(c.vs||{})[v.id]);c.dataAt=j.at;changed=true}}
    catch(e){if(e.status===404||e.status===403){if(!c.gone){c.gone=true;changed=true}}}}));
  if(changed){save();if(UI.tab==='home')rerender();else cmRedraw()}
  if(came.length)toast(LA(`${came.map(cmName).join(', ')} joined`,`انضم ${came.map(cmName).join('، ')}`))}
/* the open coaching page follows the news, but never while they are typing or building */
function cmRedraw(){if(UI.tab!=='coaching'||cpTyping()||!['home','client','prog'].includes(cpAt().v))return;const y=window.scrollY;rerender();window.scrollTo(0,y)}
const cmName=c=>(c.data&&c.data.name)||c.label;
function cmFlags(c){const f=[];if(c.gone)return[LA('Link ended','انتهى الرابط')];if(!c.joined)return[c.opened?LA('Invite opened, not joined yet','فُتحت الدعوة ولم ينضم بعد'):LA('Invite not opened yet','لم تُفتح الدعوة بعد')];const d=c.data;if(!d)return[LA('Joined, first update on its way','انضم، وأول تحديث في الطريق')];
  if(typeof cvNew==='function'&&cvNew(c).length)f.push(cvNew(c).length>1?LA(`${cvNew(c).length} new videos`,`جديد: ${chArN(cvNew(c).length,'فيديوهان','فيديوهات','فيديو')}`):LA('New video','فيديو جديد'));
  if(!c.planV)f.push(LA('Ready for a first plan','جاهز لأول خطة'));
  if(d.ans&&(d.ans.health||[]).length&&!d.ans.cleared)f.push(LA('Health check flagged','الفحص الصحي يحتاج انتباهًا'));
  {const w=cmPlanLeft(c);if(w!=null&&w<=7)f.push(w<0?LA('Plan has ended','انتهت الخطة'):LA(`Plan ends in ${w} ${w===1?'day':'days'}`,`تنتهي الخطة خلال ${w} يوم`))}
  if(d.missed>=2)f.push(LA(`Missed ${d.missed} sessions in 2 weeks`,`فاتته ${d.missed} جلسات خلال أسبوعين`));
  const rec=(d.snap&&d.snap.rec)||[],l3=rec.slice(-3);if(l3.length===3&&l3.every(r=>r[1]!=null&&r[1]<34))f.push(LA('Red recovery 3 days in a row','استشفاء أحمر 3 أيام متتالية'));
  if(d.adh14&&d.adh14.of>=3&&d.adh14.done/d.adh14.of<.7)f.push(LA(`Did ${Math.round(d.adh14.done/d.adh14.of*100)}% of sessions`,`أدّى ${Math.round(d.adh14.done/d.adh14.of*100)}% من الجلسات`));
  if(c.dataAt&&Date.now()-c.dataAt>3*864e5)f.push(LA('No update for 3+ days','لا تحديث منذ 3 أيام أو أكثر'));
  if(d.plan&&c.planV&&(d.plan.coachV||0)<c.planV)f.push(LA('Hasn’t used your latest plan yet','لم يستخدم خطتك الأخيرة بعد'));
  return f}
/* days until the plan the client is using runs out; null while it can't be known */
function cmPlanLeft(c){const p=c.lastPlan&&c.lastPlan.plan,co=p&&p.co;if(!co||!co.weeks||!c.lastPlan.sent)return null;return diffD(todayS(),addD(sunOf(ds(new Date(c.lastPlan.since||c.lastPlan.sent))),co.weeks*7-1))}

/* ---------- the plan editor ---------- */
const CM_ANS={goal:'muscle',exp:1,days:[0,1,3,4],longDay:6,len:60,weeks:12,equip:'gym',cardio:'walk',inj:[],skills:[],side:'none',toe:2,overhead:3,deepsq:3};
function cmAns(c){return inFill(Object.assign(clone(CM_ANS),(c.data&&c.data.ans)||{}))}
function cmBase(c){const a=cmAns(c),P=buildPlan(a);
  return{src:'coach',sc:P.sc,keys:[...new Set(P.keys)],plan:{tpls:P.tpls,mob:P.mob,wu:P.wu,rot:{},map:P.map,target:P.target,cardioRange:P.cardioRange},
    nplan:{mode:['targets','meals','habits'].includes(a.nmode)?a.nmode:'targets',src:'coach',train:inTargets(a,true),rest:inTargets(a,false),meals:null,menu:[],tips:[]},habits:[],supps:[],recov:[],note:''}}
const cmMac=(kcal,p)=>{kcal=Math.max(1000,Math.min(6000,Math.round(+kcal||0)));p=Math.max(30,Math.min(400,Math.round(+p||0)));const f=Math.round(kcal*.27/9);return{kcal,p,f,c:Math.max(0,Math.round((kcal-p*4-f*9)/4))}};
async function cmAiBuild(){const st=UI.cm;if(!st||st.busy)return;const c=cmById(st.cid),a=cmAns(c),P=buildPlan(a);st.busy=true;st.err='';
  try{if(inHealthFlag(a)||inMinor(a))throw new Error('health');
    const r=await aiFetch('/api/plan-ai',{method:'POST',headers:aiHeaders(),body:JSON.stringify({req:aiPlanReq(a,P)})}),j=await r.json().catch(()=>({}));aiuNote(j);
    if(!r.ok)throw new Error(j.error==='allowance'?'allowance':j.error==='consent'?'consent':r.status===501?'off':r.status===429?'limit':'fail');
    const pk=aiToPkg(j.plan||{},a,P);if(!pk)throw new Error('fail');
    const b=cmBase(c),w=st.pkg;st.pkg=Object.assign(b,{note:(w&&w.note)||''},w?{supps:w.supps,recov:w.recov}:{});st.pkg.plan.tpls=pk.tpls;st.pkg.nplan=Object.assign({},pk.nplan,{src:'coach'});st.pkg.habits=pk.habits.map(h=>({n:h.n,e:h.e,link:h.link}));if(!st.pkg.note&&pk.summary)st.pkg.note=pk.summary;ccReady(st.pkg)}
  catch(e){st.err=e.message==='consent'?aiNoMsg():e.message==='allowance'?aiLimitMsg():e.message==='health'?LA('AI plans aren’t built for clients under 18 or with a health check flag that a doctor hasn’t cleared.','لا تُبنى خطط الذكاء الاصطناعي لمن هم دون 18 أو لمن لديه علامة في الفحص الصحي لم يسمح بها الطبيب.'):e.message==='off'?LA('AI plans aren’t switched on yet.','خطط الذكاء الاصطناعي غير مفعلة بعد.'):e.message==='limit'?LA('Today’s AI plan limit is reached on this phone.','وصلت إلى حد خطط الذكاء الاصطناعي اليوم على هذا الهاتف.'):LA('Couldn’t build an AI plan just now.','تعذر بناء خطة بالذكاء الاصطناعي الآن.')}
  st.busy=false;if(UI.cm===st&&!st.err){bxKeep();cpGo({v:'build',id:st.cid})}else if(UI.cm===st)rerender()}
async function cmSendPlan(){const st=UI.cm;if(!st)return;const c=cmById(st.cid);if(!c)return;const p=st.pkg;bxTidy(p);
  p.v=(c.planV||0)+1;p.sent=Date.now();const out={v:p.v,sent:p.sent,src:'coach',sc:p.sc,note:p.note||'',plan:p.plan,nplan:ccFoodOut(p.nplan),habits:p.habits,supps:p.supps,recov:p.recov};
  /* an update that leaves the training alone doesn't start its weeks again */
  {const l=c.lastPlan,x=l&&cmCheckPlan(l),y=cmCheckPlan(out),left=cmPlanLeft(c);p.since=x&&y&&(left==null||left>=0)&&ccSig(x.plan)===ccSig(y.plan)?l.since||l.sent:p.sent}
  const enc=await sealState(out,await cmKey(c.key));await cmApi('PUT','id='+c.id+'&box=plan',c.tok,{enc});
  c.planV=p.v;c.lastPlan=clone(p);save()}

/* ---------- Coaching hub (More menu) and Home cards ---------- */
function cmCard(){let h='';const L=S.coachLink;
  if(L&&L.pending)h+=`<section class="card cmcard" aria-label="${esc(LA('Coach','المدرب'))}"><h3 class="disp">${LA('Your coach sent a new plan','أرسل مدربك خطة جديدة')}</h3><button class="cta u-m-0" data-a="cmplan">${LA('See the plan','اعرض الخطة')}</button></section>`;
  const need=cmClients().filter(c=>c.joined&&!c.gone&&cmFlags(c).length);
  if(need.length)h+=`<section class="card cmcard" aria-label="${esc(LA('Clients','العملاء'))}"><h3 class="disp">${LA(`${need.length} ${need.length===1?'client needs':'clients need'} a look`,`${need.length} من العملاء بحاجة إلى نظرة`)}</h3><p>${need.slice(0,3).map(c=>esc(cmName(c)+': '+cmFlags(c)[0])).join('<br>')}</p><button class="cta u-m-0" data-a="cmclients">${LA('Open clients','افتح العملاء')}</button></section>`;
  if(typeof cvHomeCard==='function')h+=cvHomeCard();
  return h}
function cmSub(){const L=S.coachLink,n=cmClients().length;return L&&!L.ended?(L.pending?LA('New plan from your coach','خطة جديدة من مدربك'):LA('Connected to your coach','متصل بمدربك')):n?LA(`${n} clients`,`${n} عملاء`):LA('Work with a coach, or coach clients','اعمل مع مدرب، أو درّب عملاء')}

function cmTick(){if(typeof cvFlush!=='function')return;/* hidden while IRON is still loading */if(document.visibilityState!=='visible'){cvFlush();return}cvFlush();cvResume();
  if(S.coachLink&&!S.coachLink.ended){cmPull();cmPush(false).then(()=>chPush(false)).catch(()=>{})}
  if(cmClients().length)cmRefresh(false).catch(()=>{})}
setTimeout(()=>{cmShow();cmTick()},900);
/* while IRON is open: a coach waiting for someone to join, and a client waiting for a first plan, hear soon */
setInterval(()=>{if(document.visibilityState!=='visible')return;const L=S.coachLink,open=UI.tab==='coaching';
  if(cmPending()&&(open||Date.now()-(UI.cmLast||0)>6e4))cmRefresh(true).catch(()=>{});
  if(L&&!L.ended&&!L.pending&&Date.now()-(UI.cmPulled||0)>(UI.tab==='coaching'?3e4:L.planV||Date.now()-L.joined>7*864e5?6e5:6e4)){UI.cmPulled=Date.now();cmPull()}},15e3);
document.addEventListener('visibilitychange',cmTick);

document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,v=el.dataset.v;
  if(a==='cmhub')cpOpen();
  else if(a==='cmsh'){UI.cmShare[v]=UI.cmShare[v]?0:1;cmJoinSheet()}
  else if(a==='cmjoin'){el.disabled=true;cmJoin()}
  else if(a==='cmnojoin'){UI.chj=0;UI.chs=null;cmDrop();closeSheet();toast(LA('Invite closed. Open the link again any time','أُغلقت الدعوة. افتح الرابط مجددًا في أي وقت'))}
  else if(a==='cmsh2'&&S.coachLink){const sh=S.coachLink.share=S.coachLink.share||{};sh[v]=sh[v]?0:1;chChanged();cpDraw()}
  else if(a==='cmpush'){el.disabled=true;chSendAll().then(()=>{toast(LA('Update sent to your coach','أُرسل التحديث إلى مدربك'));cpDraw()}).catch(()=>{el.disabled=false;toast(LA('Couldn’t send. Check your connection','تعذر الإرسال. تحقق من الاتصال'))})}
  else if(a==='cmplan')cmPlanSheet();
  else if(a==='cmapply')cmApply();
  else if(a==='cmundo')cmUndo();
  else if(a==='cmleave'&&S.coachLink){const L=S.coachLink;if(!confirm(LA('Leave your coach? They will no longer see your progress. Your current plan stays.','مغادرة مدربك؟ لن يرى تقدمك بعد الآن. تبقى خطتك الحالية.')))return;
    cvClear();cmApi('DELETE','id='+L.id,L.tok).catch(()=>{}).then(()=>{delete S.coachLink;save();closeSheet();rerender();toast(LA('You left your coach','غادرت مدربك'))})}
  else if(a==='cmclients'){cpOpen('clients');cmRefresh(true).catch(()=>{})}
  else if(a==='cmpaste'){const m=/#coach=[a-f0-9.]+/.exec((document.getElementById('cmpaste')||{}).value||'');if(!m||!cmTake(m[0]))toast(LA('That isn’t an IRON invite link','هذا ليس رابط دعوة من IRON'))}
  else if(a==='cmrefresh'){el.disabled=true;cmRefresh(true).then(()=>{cpDraw();if(document.getElementById('toast').classList.contains('hide'))toast(LA('Up to date','كل شيء محدّث'))}).catch(()=>{el.disabled=false})}
  else if(a==='cmnew'){el.disabled=true;cmNewClient((document.getElementById('cmlabel')||{}).value).then(c=>{closeSheet();cpOpen('clients',{v:'client',id:c.id})}).catch(()=>{el.disabled=false;toast(LA('Couldn’t make an invite. Check your connection','تعذر إنشاء الدعوة. تحقق من الاتصال'))})}
  else if(a==='cmopen')cpOpen('clients',{v:'client',id:v})
  else if(a==='cmsend'){const c=cmById(v);if(!c||!c.url)return;if(navigator.share)navigator.share({title:LA('Join me on IRON','انضم إليّ على IRON'),url:c.url}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(c.url).then(()=>toast(LA('Link copied','نُسخ الرابط'))).catch(()=>{})}
  else if(a==='cmremove'){const c=cmById(v);if(!c||!confirm(LA('Remove this client? Their link ends for both of you.','حذف هذا العميل؟ ينتهي الرابط لكما معًا.')))return;cmApi('DELETE','id='+c.id,c.tok).catch(()=>{});S.coachClients=cmClients().filter(x=>x.id!==v);save();bxDrop(v);cpGo({v:'home'})}
  else if(a==='cmai'){const st=UI.cm,P=st&&buildPlan(cmAns(cmById(st.cid)));if(st)planAiScene(cmAiBuild,P.map,P.tpls,()=>UI.cm===st&&!st.err?st.pkg.plan.tpls:null,true)}});
