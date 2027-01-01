"use strict";
/* ---------- INJURIES ----------
   Each injury has a start date and, once healed, an end date. On days an injury is active,
   moves that load that joint are swapped for safe ones and its mobility is added.
   Healing it brings the normal moves back from that day on; past days stay as they were logged. */
const INJ_SHORT={apt:'pelvis',nk:'neck',sh:'shoulder',sc:'shoulder blade',ub:'upper back',pc:'chest',el:'elbow',wr:'wrist',lb:'lower back',hp:'hip',gr:'groin',hm:'hamstring',kn:'knee',ac:'calf or Achilles',an:'ankle',ft:'foot'};
const INJ_SHORT_AR={apt:'الحوض',nk:'الرقبة',sh:'الكتف',sc:'لوح الكتف',ub:'أعلى الظهر',pc:'الصدر',el:'المرفق',wr:'الرسغ',lb:'أسفل الظهر',hp:'الورك',gr:'الفخذ الداخلي',hm:'العضلة الخلفية',kn:'الركبة',ac:'السمانة أو وتر أخيل',an:'الكاحل',ft:'القدم'};
/* moves with jumping, running or landing: they come back last after an injury */
const INJ_IMPACT=new Set();
/* the full list of injury areas, top of the body to the bottom */
(function(){const names={nk:'Neck',sh:'Shoulder',sc:'Shoulder blade (scapula)',ub:'Upper back',pc:'Chest or pec',el:'Elbow',wr:'Wrist',lb:'Lower back',apt:'Anterior pelvic tilt',hp:'Hip',gr:'Groin or adductor',hm:'Hamstring',kn:'Knee',ac:'Calf or Achilles',an:'Ankle',ft:'Foot (plantar fasciitis)'};
  Object.keys(INJ).forEach(k=>delete INJ[k]);Object.assign(INJ,names);
  Object.assign(INJ_AREA,{apt:'hips',nk:'tspine',sc:'shoulders',ub:'tspine',pc:'shoulders',gr:'hips',hm:'hams',ac:'ankles',ft:'ankles'})})();
/* which moves load the newer areas: by movement pattern, then by name for impact and overhead work */
const INJ_PAT={nk:['neck','shrug','vpush','carry','coreFlex'],sc:['vpush','lat','vpull','shrug','fly'],ub:['hinge','shrug','carry','hpull'],pc:['hpush','fly'],gr:['add','lunge'],hm:['ham','hinge'],ac:['calf'],ft:[]};
(function injAugment(){
  const impact=/\b(run|running|sprint|jump|jumping|skip|skipping|burpee|box jump|hop|bound|jack|plyo|broad)/i,sprint=/\b(sprint|run|running|bound|broad jump)/i,overhead=/(overhead|military|push press|snatch|jerk|thruster)/i,dip=/\bdips?\b/i,crunch=/(crunch|sit-up|situp|v-up|toes to bar)/i;
  Object.keys(META).forEach(id=>{const m=META[id],n=(E[id]&&E[id].n)||'',add=j=>{if(!m.av.includes(j))m.av.push(j)};
    Object.keys(INJ_PAT).forEach(j=>{if(INJ_PAT[j].includes(m.pat))add(j)});
    if(impact.test(n)||m.pat==='power'){add('ac');add('ft');INJ_IMPACT.add(id)}
    if(sprint.test(n)||m.pat==='power')add('hm');
    if(overhead.test(n)){add('nk');add('sc')}
    if(dip.test(n)){add('pc');add('sc')}
    if(crunch.test(n))add('nk');
    if(m.pat==='power')add('gr')})})();
let INJCACHE={};
function injList(){
  if(!Array.isArray(S.injuries)){const a=S.prof&&S.prof.ans;S.injuries=((a&&a.inj)||[]).map((j,i)=>({id:'i'+Date.now()+i,j,from:'',to:'',note:''}))}
  return S.injuries}
function injOn(d){const k='d'+d;if(INJCACHE[k])return INJCACHE[k];const s=new Set();injList().forEach(x=>{if((!x.from||x.from<=d)&&(!x.to||x.to>d))s.add(x.j)});return INJCACHE[k]=s}
function injHit(ex,set){const m=META[ex];if(!m||!set||!set.size)return null;return m.av.find(j=>set.has(j))||null}
/* the closest safe move: listed alternatives first, then the same movement pattern, then nearby ones */
function injSafeFor(ex,set){
  const key=ex+'|'+[...set].sort().join(',');if(key in INJCACHE)return INJCACHE[key];
  const m=META[ex];let best=null;
  if(m&&E[ex]){
    const a=S.prof&&S.prof.ans,eqs=a?eqList(a.equip):null,pats=[m.pat,...((typeof PAT_NEAR==='object'&&PAT_NEAR[m.pat])||[])],alts=E[ex].a||[];
    const score=id=>{const q=META[id];return pats.indexOf(q.pat)*10+Math.abs(q.lvl-m.lvl)+(!!E[id].t!==!!E[ex].t?4:0)+(eqs&&!eqs.includes(q.eq)?20:0)+(alts.includes(id)?-8:0)+(q.eq===m.eq?-.5:0)};
    const c=Object.keys(META).filter(id=>id!==ex&&id!=='rampUp'&&E[id]&&!META[id].x&&pats.includes(META[id].pat)&&!META[id].av.some(j=>set.has(j)));
    c.sort((x,y)=>score(x)-score(y)||(x<y?-1:1));best=c[0]||null}
  return INJCACHE[key]=best}
function injSwap(d,x){let set=injOn(d);
  if(INJ_IMPACT.has(x)){const late=injRamps(d).filter(r=>r.frac<0.5).map(r=>r.j);if(late.length)set=new Set([...set,...late])}
  if(!injHit(x,set))return x;return injSafeFor(x,set)||x}
/* ---------- SAFE RETURN AFTER AN INJURY ----------
   Marking an injury healed starts a ramp instead of the full plan at once: 2 weeks, or 4 after surgery.
   Moves that load that area keep one set fewer and more reps in reserve, weights start about 30% lighter
   than before the injury and climb back, and jumping or running moves return in the second half.
   After surgery, Healed means the physio or surgeon has cleared you; their limits always come first. */
const injRampLen=x=>x.surg?28:14;
function injRamps(d){const k='r'+d;if(INJCACHE[k])return INJCACHE[k];
  const out=injList().filter(x=>x.to&&x.to<=d&&diffD(x.to,d)<injRampLen(x)).map(x=>{const len=injRampLen(x),day=diffD(x.to,d),frac=day/len;return{j:x.j,x,day,len,frac,pct:Math.round((0.7+0.25*frac)*100)/100}});
  return INJCACHE[k]=out}
function injRampHit(ex,d){const rs=injRamps(d);if(!rs.length||!ex)return null;const m=META[ex],xm=typeof XM==='object'?XM[ex]:null,av=(m&&m.av)||(xm&&xm.av)||[];return rs.find(r=>av.includes(r.j))||null}
/* why a move differs from the plan, for the small note under it */
function injWhy(d,it){
  if(!it||(S.swaps[d]&&S.swaps[d][it.slot]))return'';const x=S.swapsAll[it.base]||it.base,j=injHit(x,injOn(d));if(!j)return'';
  return x!==it.ex?`Swapped from ${E[x].n} to protect your ${INJ_SHORT[j]}`:`Loads your ${INJ_SHORT[j]}: go light or tap Replace`}
function injNote(d,it){const w=injWhy(d,it);return w?`<span class="chipinj injsw" style="--c:var(--warn,#E0A800)">${IC.info} ${esc(w)}</span>`:''}

/* healing an injury from the questionnaire also rebuilds the plan with the moves it had left out */
function injRebuildIfHealed(){
  const a=S.prof&&S.prof.ans;if(!a||!S.prof.plan)return false;const now=[...injOn(todayS())],was=a.inj||[];
  if(!was.some(j=>!now.includes(j)))return false;
  if(S.prof.src==='coach'){a.inj=now;return false}/* a plan someone wrote is never rebuilt */
  const t=todayS();Object.keys(S.logs).forEach(d=>{if(d>=t)return;const l=S.logs[d];Object.keys(l).forEach(k=>{if(k[0]==='_'||!l[k]||!l[k].ex)return;S.swaps[d]=S.swaps[d]||{};if(!S.swaps[d][k])S.swaps[d][k]=l[k].ex})});
  const P=buildPlan(Object.assign({},a,{inj:now}));S.prof.plan=Object.assign({},S.prof.plan,{tpls:P.tpls,mob:P.mob,wu:P.wu,rot:P.rot});a.inj=now;return true}

function injCard(){
  const L=injList(),t=todayS(),act=L.filter(x=>(!x.from||x.from<=t)&&(!x.to||x.to>t)),soon=L.filter(x=>x.from&&x.from>t),past=L.filter(x=>x.to&&x.to<=t);
  const ramp=x=>{if(!x.to)return'';const day=diffD(x.to,t),len=injRampLen(x);if(day<0||day>=len)return'';const r=injRamps(t).find(q=>q.x===x);
    return`<p class="note u-fs-13 u-m-4-0-6">${esc(LA(`Easing back in: day ${day+1} of ${len}. Moves that load it are about ${Math.round((1-(r?r.pct:.7))*100)}% lighter with one set fewer${day<len/2?', and jumping or running moves come back from day '+(Math.ceil(len/2)+1):''}.`,`عودة تدريجية: اليوم ${day+1} من ${len}. التمارين التي تحمّل هذه المنطقة أخف بنحو ${Math.round((1-(r?r.pct:.7))*100)}% مع مجموعة أقل${day<len/2?'، وتعود تمارين القفز والجري من اليوم '+(Math.ceil(len/2)+1):''}.`))}</p>`};
  const row=x=>`<div class="injrow" data-raw><div class="injh"><b>${esc(INJ[x.j]||x.j)}</b><span class="muted">${x.from?'since '+nice(x.from):'from your questionnaire'}${x.surg?' · '+esc(LA('after surgery','بعد جراحة')):''}${x.to?' · healed '+nice(x.to):''}</span></div>${ramp(x)}
    ${x.to?'':`<label class="fld wide"><input data-in="injnote" data-k="${x.id}" value="${esc(x.note||'')}" placeholder="Note (optional)" aria-label="Note for ${esc(INJ[x.j])}"></label>
    <div class="srow"><b>Started</b><input type="date" data-in="injfrom" data-k="${x.id}" value="${x.from||''}"></div>`}
    ${x.to?'':`${tgl(esc(LA('I had surgery for this','أجريت جراحة لهذه الإصابة')),x.surg,`data-a="injsurg" data-k="${x.id}"`,esc(LA('The return takes 4 weeks and only starts when your physio or surgeon clears you.','تستغرق العودة 4 أسابيع ولا تبدأ إلا بعد إذن أخصائي العلاج الطبيعي أو الجرّاح.')))}`}
    <div class="tools even">${x.to?`<button class="mini" data-a="injunheal" data-k="${x.id}">Still hurts</button>`:`<button class="mini p" data-a="injheal" data-k="${x.id}">${IC.check} ${esc(x.surg?LA('My physio cleared me','سمح لي أخصائي العلاج'):LA('Healed','شُفيت'))}</button>`}<button class="mini" data-a="injdel" data-k="${x.id}">Remove</button></div></div>`;
  return`<div class="card" id="injcard"><h4 class="disp u-fs-22 u-m-0-0-4">Injuries and limits</h4>
  <p class="note u-fs-13 u-m-0-0-8">IRON adapts training around an injury but is not medical advice. If pain is sharp, getting worse, or follows a fall or a pop, see a doctor or physical therapist first.</p>
  <p class="note u-fs-13 u-m-0-0-8">${esc(LA('If a physio or surgeon is guiding your recovery, follow their plan and limits first. Stop and get checked if swelling grows, the joint gives way, you feel numbness or night pain, or pain is above 5 out of 10 and has not settled by the next morning.','إذا كان أخصائي علاج طبيعي أو جرّاح يتابع تعافيك، فاتبع خطته وحدوده أولًا. توقف واطلب الفحص إذا زاد التورم، أو خانك المفصل، أو شعرت بخدر أو ألم ليلي، أو كان الألم فوق 5 من 10 ولم يهدأ بحلول الصباح التالي.'))}</p>
  ${infoTap(LA('How it works','كيف يعمل'),LA('While an injury is active, moves that load it are swapped for safe ones and mobility is added. Mark it healed and your normal moves come back over 2 weeks (4 after surgery), with jumping and running last.','أثناء الإصابة تُستبدل التمارين التي تحمّلها بأخرى آمنة وتُضاف تمارين حركة. عند تحديدها كمُشفاة تعود تمارينك المعتادة خلال أسبوعين (4 بعد الجراحة)، والقفز والجري آخرها.'))}
  ${act.length?act.map(row).join(''):`<p class="muted u-fs-14">${LA('No active injuries.','لا توجد إصابات نشطة.')}</p>`}
  ${soon.map(row).join('')}
  <details class="addmore"><summary class="mini">${IC.plus} ${LA('Add an injury','أضف إصابة')}</summary><div class="obrow wrap">${Object.keys(INJ).map(k=>`<button class="obopt" data-a="injadd" data-v="${k}" ${act.some(x=>x.j===k)?'disabled':''}><b>${INJ[k]}</b></button>`).join('')}</div></details>
  ${past.length?`<details class="u-mt-8"><summary class="muted">Healed (${past.length})</summary>${past.map(row).join('')}</details>`:''}</div>`}

function injChanged(msg){INJCACHE={};HISTCACHE=null;const rebuilt=injRebuildIfHealed();save();
  if(rebuilt){try{sessionStorage.setItem('iron-toast',msg+'. Your full plan is back.')}catch(e){}location.reload();return}
  const inSheet=!!document.querySelector('#panel #injcard');toast(msg);rerender();if(inSheet)settingsSheet()}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;if(!/^inj/.test(a))return;
  const L=injList(),x=L.find(q=>q.id===el.dataset.k),t=todayS();
  if(a==='injadd'){const j=el.dataset.v;L.push({id:'i'+Date.now(),j,from:t,to:'',note:''});injChanged(`Added ${INJ_SHORT[j]}. Moves that load it are swapped from today`)}
  if(a==='injheal'&&x){x.to=t;if(x.from&&x.from>t)L.splice(L.indexOf(x),1);injChanged(`Great, your ${INJ_SHORT[x.j]} is marked healed. You'll ease back in over ${injRampLen(x)/7} weeks`)}
  if(a==='injsurg'&&x){x.surg=!x.surg;injChanged(x.surg?`Noted: surgery on your ${INJ_SHORT[x.j]}`:`Surgery note removed`)}
  if(a==='injunheal'&&x){x.to='';injChanged(`Your ${INJ_SHORT[x.j]} is active again`)}
  if(a==='injdel'&&x){L.splice(L.indexOf(x),1);injChanged(`Removed ${INJ_SHORT[x.j]}`)}
});
document.addEventListener('change',ev=>{const el=ev.target;if(!el.dataset||!/^inj/.test(el.dataset.in||''))return;const x=injList().find(q=>q.id===el.dataset.k);if(!x)return;
  if(el.dataset.in==='injnote'){x.note=el.value.trim().slice(0,200);save()}
  if(el.dataset.in==='injfrom'&&el.value){x.from=el.value;injChanged('Start date updated')}
});
try{const m=sessionStorage.getItem('iron-toast');if(m){sessionStorage.removeItem('iron-toast');setTimeout(()=>toast(m),600)}}catch(e){}
