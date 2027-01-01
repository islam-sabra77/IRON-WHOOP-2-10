"use strict";
/* ---------- WHY: every change from the standard plan, with the numbers behind it ----------
   rx() records a short code for each change it makes to sets or reps in reserve (it.rx.adj).
   This file turns those codes, plus exercise swaps, into plain reasons:
   one card at the top of the session, one line on each changed exercise, and a full breakdown on tap. */
const WHY_LVL={g:'a full session',y:'a lighter session',r:'recovery only'};
const whyCap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
/* where the day's color came from: your own choice, the readiness check, the morning check-in, or WHOOP / Oura */
const WHY_LVL_AR={g:'جلسة كاملة',y:'جلسة أخف',r:'التعافي فقط'};
/* the short reasons a readiness score gives, in Arabic when the app is in Arabic */
const WHY_FRAG_AR={'very sore':'ألم عضلي شديد','a bit sore':'ألم عضلي خفيف','low energy':'طاقة منخفضة','good energy':'طاقة جيدة','poor sleep':'نوم سيئ','high stress':'توتر مرتفع'};
function whyFrag(x){if(!isAr())return x;if(WHY_FRAG_AR[x])return WHY_FRAG_AR[x];let m;
  if((m=x.match(/^WHOOP recovery (\d+)%$/)))return`تعافي WHOOP ${m[1]}%`;
  if((m=x.match(/^sleep (\d+)%$/)))return`النوم ${m[1]}%`;
  if((m=x.match(/^([\d.]+) h sleep$/)))return`${m[1]} ساعات نوم`;
  if((m=x.match(/^resting HR \+(\d+)$/)))return`نبض الراحة +${m[1]}`;
  return x}
const whyList=a=>a.map(whyFrag).join(LA(', ','، '));
/* an app-written label, in Arabic when there is a built-in translation */
const whyT=x=>isAr()&&x&&AR[x]||x;
/* where the day's color came from: your own choice, the readiness check, the morning check-in, or WHOOP / Oura */
function readyWhy(d){
  const lv=readyOf(d);if(!lv)return null;
  if(S.ready[d]){
    const rc=(S.rcheck||{})[d];
    if(rc&&rc.lvl===S.ready[d]&&rc.src==='checkin'&&typeof checkinScore==='function'){const w=checkinScore(rc,d).why;return LA(`your morning check-in scored ${rc.score}%${w.length?': '+w.join(', '):''}`,`سجّل فحصك الصباحي ${rc.score}%${w.length?': '+whyList(w):''}`)}
    if(rc&&rc.lvl===S.ready[d]){const w=readinessScore(d,rc.sore,rc.energy).why;return LA(`your readiness check scored ${rc.score} (soreness ${rc.sore}/5, energy ${rc.energy}/5${w.length?': '+w.join(', '):''})`,`سجّل فحص الجاهزية ${rc.score} (الألم العضلي ${rc.sore}/5، الطاقة ${rc.energy}/5${w.length?': '+whyList(w):''})`)}
    return LA(`you set this day to ${WHY_LVL[lv]}`,`اخترت لهذا اليوم ${WHY_LVL_AR[lv]}`)}
  if(hkLed(d)){const x=hkLive()&&hkFull(d);return x&&x.lvl===lv?x.why.join(LA(', ','، ')):LA('set by Apple Health on your iPhone','حدده تطبيق صحتي على iPhone')}
  const w=whoopDay(d);if(!w)return null;
  const src=w.src==='oura'?'Oura':w.src==='checkin'?LA('Morning check-in','الفحص الصباحي'):'WHOOP';
  return isAr()?`${src}: ${w.why.join('، ')}`:src+' r'+w.why.join(', ').slice(1)}
/* the weekly WHOOP review text is "Last week: signals. What changes." */
function weekWhyParts(wi){const i=wi.why.indexOf('. ');return i<0?{why:wi.why,fx:''}:{why:wi.why.slice(0,i+1),fx:wi.why.slice(i+2)}}
/* one reason per code: delta (what changed), title, and the why */
function whyAdj(code,d){
  const ph=phaseOf(d),wi=weekInt(d),rw=readyWhy(d),ex=extAt(d);
  switch(code){
    case'ms':return{dl:'+1 set',t:LA(`Week ${ph.cw} of the cycle`,`الأسبوع ${ph.cw} من الدورة`),s:'planned progression',why:'Main lifts get one extra set in the heavier weeks of each cycle. This is planned progression, not a reaction to your data.'};
    case'ext+':return{dl:'+1 set',t:'Plan extension: more volume',s:'strong attendance and progress',why:'When you extended the plan, your attendance and lift progress were strong, so arm work got one extra set.'};
    case'ext-':return{dl:'−1 set',t:'Plan extension: trimmed',s:'shorter sessions',why:'When you extended the plan, attendance was low, so accessories lost a set to keep sessions short and easier to show up for.'};
    case'cyc+':return{dl:'+1 set',t:'Cycle review',s:'strong last cycle',why:ph.dec?ph.dec.why:''};
    case'cyc-':return{dl:'−1 set',t:'Cycle review',s:'recovery or attendance last cycle',why:ph.dec?ph.dec.why:''};
    case'wk+':return{dl:'+1 set',t:'WHOOP week: push',s:wi&&wi.avg!=null?LA(`recovery averaged ${Math.round(wi.avg)}% last week`,`متوسط التعافي ${Math.round(wi.avg)}% الأسبوع الماضي`):'strong last week',why:wi?weekWhyParts(wi).why:''};
    case'wk-':return{dl:'−1 set',t:'WHOOP week: ease off',s:wi&&wi.avg!=null?LA(`recovery averaged ${Math.round(wi.avg)}% last week`,`متوسط التعافي ${Math.round(wi.avg)}% الأسبوع الماضي`):'hard last week',why:wi?weekWhyParts(wi).why:''};
    case'wkr':return{dl:'+1 rep in reserve',t:'WHOOP week: ease off',s:wi&&wi.avg!=null?LA(`recovery averaged ${Math.round(wi.avg)}% last week`,`متوسط التعافي ${Math.round(wi.avg)}% الأسبوع الماضي`):'hard last week',why:wi?weekWhyParts(wi).why:''};
    case'dl':return{dl:'2 sets',t:'Deload week',s:'planned recovery week',why:'The last week of every cycle drops to 2 sets at about 15% lighter loads, leaving 4 reps in reserve. Fatigue clears and the next cycle starts fresh.'};
    case'cb':case'cbr':{const cb=typeof comebackOf==='function'?comebackOf(d):null;if(!cb)return null;const t=LA('Back after a break','عودة بعد توقف'),s2=LA(`${cb.off} days off`,`${arDays(cb.off)} من التوقف`),w2=cbWhy(cb);
      return code==='cb'?{dl:'−1 set',t,s:s2,why:w2}:{dl:'RIR '+cb.rir,t,s:s2,why:w2}}
    case'y-':return{dl:'−1 set',t:'Lighter session',s:rw||'lighter day',why:LA((rw?whyCap(rw)+'. ':'')+'In a lighter session accessories, arms and prehab lose one set. Main lifts keep all of theirs.',(rw?rw+'. ':'')+'في الجلسة الأخف تخسر التمارين المساعدة والذراعان وتمارين الوقاية مجموعة واحدة. وتحتفظ الرفعات الأساسية بكل مجموعاتها.')};
    case'ir':case'mv+':case'mvr':case'mv-':case'mt':case'ins':return typeof coachWhy==='function'?coachWhy(code,d):null;
    case'cdl':return{dl:LA('Half the sets','نصف المجموعات'),t:LA('Easy week','أسبوع خفيف'),s:LA('from your coach','من مدربك'),why:LA('Your coach planned this week lighter: about half the sets, stopping further from the limit.','خطط مدربك لهذا الأسبوع أن يكون أخف: نحو نصف المجموعات والتوقف أبعد عن الحد.')};
    case'cst':return{dl:'+1 set',t:LA('Your coach’s plan','خطة مدربك'),s:LA('sets go up over the weeks','تزيد المجموعات مع الأسابيع'),why:LA('Your coach set this plan to add a set as the weeks go on.','ضبط مدربك هذه الخطة لتزيد مجموعة مع مرور الأسابيع.')};
    case'yr':return{dl:'RIR 2',t:'Lighter session',s:rw||'lighter day',why:LA((rw?whyCap(rw)+'. ':'')+'In a lighter session main lifts stop at 2 reps in reserve instead of pushing closer to the limit.',(rw?rw+'. ':'')+'في الجلسة الأخف تتوقف الرفعات الأساسية عند تكرارين في الاحتياط بدل الاقتراب أكثر من الحد.')};
  }
  return null}
/* reasons for one exercise: changes to sets and RIR first, then why this move is here */
function whyItem(d,it){
  const out=[],seen={};
  ((it.rx&&it.rx.adj)||[]).forEach(c=>{const a=whyAdj(c,d);if(!a)return;const p=seen[a.t];if(p){p.dl+=', '+a.dl;return}seen[a.t]=a;out.push(a)});
  if(it.orig&&it.orig!==it.base&&it.ex===it.base)out.push({move:1,dl:'New move',t:`Cycle ${phaseOf(d).c+1} rotation`,s:`replaces ${E[it.orig].n} this cycle`,why:`${E[it.orig].n} rotates to ${E[it.base].n} this cycle for a fresh stimulus. Every other cycle, accessories and arm moves switch to a sister exercise. Main lifts stay, so strength keeps building.`});
  const iw=typeof injWhy==='function'?injWhy(d,it):'';
  if(iw)out.push({move:1,inj:1,dl:'Swapped',t:'Injury protection',s:iw,why:iw+'. Mark the injury healed in Settings and your normal move comes back from that day.'});
  else if(it.ex!==it.base)out.push({move:1,user:1,dl:'Your swap',t:'You replaced this move',s:'',why:`You replaced ${E[it.base].n} ${S.swaps[d]&&S.swaps[d][it.slot]?'for this session':'in every session'}. Tap Undo on the card to bring it back.`});
  return out}
/* the line on the exercise card. Injury and manual swaps already have their own notes there. */
function whyLine(d,it){
  const all=whyItem(d,it),a=all.filter(x=>!x.inj&&!x.user);if(!a.length)return'';
  const f=a[0];
  return`<button class="whyline" data-a="why" data-k="${it.slot}"><b>${esc(whyT(f.dl))}</b><span>${esc(whyT(f.t))}${f.s?': '+esc(whyT(f.s)):''}${a.length>1?` <em>+${a.length-1} more</em>`:''}</span><u>Why ›</u></button>`}
function whyFind(d,slot){for(const b of blocksFor(d))for(const it of b.items)if(it.slot===slot)return it;return coreFor(d).find(it=>it.slot===slot)||null}
function whySheet(d,slot){
  const it=whyFind(d,slot);if(!it)return;
  const e=E[it.ex],ph=phaseOf(d),a=whyItem(d,it),isCore=it.role==='coreR'||it.role==='coreT',sug=e.bw||e.t?null:suggest(it,d);
  const rxTxt=(n,rir)=>`${n} × ${repTxt(it)}`+(isCore?'':` · RIR ${rir}`);
  const row=x=>`<div class="whyrow"><span class="pill" style="--c:${x.move?'var(--warn)':'var(--upper)'}">${esc(x.dl)}</span><div><b>${esc(x.t)}</b><p>${esc(x.why)}</p></div></div>`;
  openSheet(`<h4 class="disp">Why this today</h4><p class="muted u-m--4-0-10">${esc(e.n)}</p>
  <div class="whybox"><span>${it.rx.co?LA('Your coach’s numbers','أرقام مدربك'):`Standard for ${esc(SCH[ph.s].name.toLowerCase())}, week ${ph.cw}`}</span><b class="num">${rxTxt(it.rx.base,it.rx.rir0)}</b></div>
  ${a.length?a.map(row).join(''):'<p class="muted u-fs-14">Nothing was adjusted. This is the standard plan for this week.</p>'}
  <div class="whybox on"><span>Today</span><b class="num">${rxTxt(it.rx.sets,it.rx.rir)}</b></div>
  ${sug?`<div class="whyrow"><span class="pill u-c-ok">${sug.w} kg</span><div><b>Suggested weight</b><p>${esc(sug.why)}. Last time (${short(sug.lp.d)}): ${sug.lp.sets.map(s=>s.w+'×'+s.r).join(', ')}.</p></div></div>`:''}
  <p class="muted u-fs-13 u-m-10-0">You stay in charge: change the session type at the top of the page, or add and remove sets on the card.</p>
  <button class="cta ghost" data-a="close">Close</button>`)}
/* everything that differs from the standard plan for the whole session */
function dayWhy(d){
  const k=tplOf(d),t=k&&T[k];if(!t)return[];
  /* hk: the reason is Apple Health's, so this line stays on the phone and is never sent to AI */
  const out=[],hk=hkLed(d),r=readyOf(d),rw=readyWhy(d),ph=phaseOf(d),lift=!!t.blocks,hiit=!!(t.cardio&&t.cardio.z==='int');
  if(lift&&r==='r')out.push({c:'var(--bad)',t:'Recovery only today',fx:'Lifting is off today. Do the mobility, core and an easy 30-minute Zone 2.',why:rw,hk});
  else if(lift&&r==='y')out.push({c:'var(--warn)',t:'Lighter session today',fx:`One set fewer on accessories and arms, main lifts stop at 2 reps in reserve${hiit?', and intervals become Zone 2':''}.`,why:rw,hk});
  else if(!lift&&hiit&&(r==='r'||r==='y'))out.push({c:r==='r'?'var(--bad)':'var(--warn)',t:'Easy cardio today',fx:'Intervals become Zone 2 today.',why:rw,hk});
  if(lift&&r!=='r'){const cb=typeof comebackOf==='function'?comebackOf(d):null;if(cb)out.push({c:'var(--warn)',t:LA(`Back after ${cb.off} days off`,`عودة بعد ${arDays(cb.off)} من التوقف`),fx:cbFx(cb),why:cbWhy(cb)})}
  if(r!=='r'){
    const co=typeof coOn==='function'&&coOn(d),wi=co?null:weekInt(d);/* a coach's numbers don't follow IRON's own cycles */
    if(wi&&wi.lvl!=='normal'&&!ph.deload&&(lift||(hiit&&wi.lvl==='ease'))){const p=weekWhyParts(wi);out.push({c:wi.lvl==='push'?'var(--ok)':'var(--bad)',t:`WHOOP week: ${wi.lvl==='push'?'push':'ease off'}`,fx:lift?p.fx:'Intervals become Zone 2 this week.',why:p.why})}
    if(lift&&!ph.deload&&!co){
      if(ph.dec&&ph.dec.vol)out.push({c:'var(--upper)',t:'Cycle review',fx:ph.dec.vol>0?'One extra set on accessories and arms this cycle.':'One set fewer on accessories and arms this cycle.',why:ph.dec.why});
      const ex=extAt(d);
      if(ex&&ex.vol>0)out.push({c:'var(--upper)',t:'Plan extension: more volume',fx:'One extra set on arm work and shorter rests on accessories.',why:'Your attendance and lift progress were strong when you extended the plan.'});
      if(ex&&ex.vol<0)out.push({c:'var(--upper)',t:'Plan extension: trimmed',fx:'One set fewer on accessories and arms, and the optional superset is left out.',why:'Attendance was low when you extended the plan, so sessions are shorter.'});
    }
    const items=[...blocksFor(d).flatMap(b=>b.items),...coreFor(d)],rot=[],inj={};
    items.forEach(it=>{
      const x=S.swapsAll[it.base]||it.base,manual=S.swaps[d]&&S.swaps[d][it.slot],j=!manual&&typeof injHit==='function'?injHit(x,injOn(d)):null;
      if(j&&x!==it.ex)(inj[j]=inj[j]||[]).push(`${E[x].n} → ${E[it.ex].n}`);
      else if(it.orig&&it.orig!==it.base&&it.ex===it.base)rot.push(`${E[it.orig].n} → ${E[it.base].n}`)});
    Object.keys(inj).forEach(j=>out.push({c:'var(--warn)',t:`Protecting your ${INJ_SHORT[j]}`,fx:inj[j].join(', ')+'.',why:`Your ${INJ_SHORT[j]} injury is active, so moves that load it are swapped for the closest safe ones.`}));
    if(rot.length)out.push({c:'var(--upper)',t:`Cycle ${ph.c+1} rotation`,fx:rot.join(', ')+'.',why:'Accessories and arm moves change every other cycle. Main lifts stay.'});
    if(typeof coachDayWhy==='function')coachDayWhy(d,items).forEach(x=>out.push(x));
  }
  return out}
/* collapsed to one line by default; tap to open, or hide it for good (bring it back in Settings, Workouts) */
function whyCard(d){
  if(prefs().whyHide)return'';
  const a=dayWhy(d);if(!a.length)return'';
  const open=!!(UI.whyOpen&&UI.whyOpen[d]);
  const cnt=LA(`${a.length} change${a.length>1?'s':''} from the standard plan`,`${a.length} ${a.length>2&&a.length<11?'تغييرات':'تغيير'} عن الخطة المعتادة`);
  const head=`<button class="whytog" data-a="whytog" data-d="${d}" aria-expanded="${open}"><span><b class="disp">${esc(LA("Today's adjustments",'تعديلات اليوم'))}</b><small>${open?esc(cnt):esc(a.map(x=>x.t).join(' · '))}</small></span><i aria-hidden="true">${open?'▴':'▾'}</i></button>`;
  if(!open)return`<div class="card whycard whymin">${head}</div>`;
  return`<div class="card whycard">${head}${a.map(x=>`<div class="whyit" style="--c:${x.c}"><b>${esc(x.t)}</b><p>${esc(x.fx)}</p>${x.why?`<p class="whybc"><i>${esc(LA('Because','السبب'))}</i> ${esc(isAr()?x.why:x.why.replace(/\.$/,''))}${isAr()?'':'.'}</p>`:''}</div>`).join('')}
  <button class="whyhide" data-a="whyhide">${esc(LA('Hide this card','إخفاء هذه البطاقة'))}</button></div>`}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
  if(a==='whytog'){UI.whyOpen=UI.whyOpen||{};UI.whyOpen[el.dataset.d]=!UI.whyOpen[el.dataset.d];rerender()}
  else if(a==='whyhide'){prefs().whyHide=true;save();rerender();toast(LA("Hidden. Bring it back in Settings, Workouts",'تم الإخفاء. أعِدها من الإعدادات، التمارين'),()=>{prefs().whyHide=false;save();rerender()})}});
if(typeof AR==='object')Object.assign(AR,{'A guide, not medical advice.':'إرشاد وليس نصيحة طبية.','Bars: sets':'الأعمدة: المجموعات','Line: recovery':'الخط: التعافي','Base':'الأساس','Build':'البناء','Deload':'تخفيف','Drop set':'تنازلية','Quick readiness check':'فحص سريع للجاهزية','Superset':'مجموعة مزدوجة','Try':'جرّب','Copy the address below.':'انسخ العنوان أدناه.','In Claude, open Settings, Connectors, Add custom connector.':'في Claude افتح Settings ثم Connectors ثم Add custom connector.','Name it IRON WHOOP, paste the address and add it.':'سمّه IRON WHOOP والصق العنوان وأضفه.','Turn it on in a chat and ask about your WHOOP data.':'فعّله في محادثة واسأل عن بيانات WHOOP.',"Today's adjustments":'تعديلات اليوم','Why this today':'لماذا هذا اليوم','Because':'السبب','Today':'اليوم','Suggested weight':'الوزن المقترح','Why ›':'لماذا ›','Close':'إغلاق','Show today’s adjustments on Train':'اعرض تعديلات اليوم في صفحة التمرين','A short card that explains why today differs from the standard plan, like lighter weights after a break':'بطاقة قصيرة تشرح سبب اختلاف اليوم عن الخطة المعتادة، مثل أوزان أخف بعد التوقف'});
