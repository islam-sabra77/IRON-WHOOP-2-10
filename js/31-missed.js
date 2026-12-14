"use strict";
/* =====================================================================
   MISSED WORKOUTS
   - A planned session you didn't do moves forward: it takes the next day, the sessions after it slide
     one day each, and the next rest day takes up the slack. Zone 2 days and trips stay where they are.
   - After 7 or more days without training, the plan pauses for the whole weeks you were away, so you
     carry on with the session, cycle and week where you stopped, and the plan ends that much later.
   - The first two sessions after 7+ days off use lighter weights (and fewer sets after longer breaks).
   Offered on Home as a card; Settings > Workouts can make it automatic.
   ===================================================================== */
const MS_BREAK=7;                       // days off in a row that count as a break
const MS_DAY_AR=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const msDay=d=>LA(DN[dow(d)],MS_DAY_AR[dow(d)]);
/* "9 days" in Arabic: the counted noun changes with the number */
const arDays=n=>n===1?'يوم واحد':n===2?'يومان':n<=10?n+' أيام':n+' يومًا';
const msName=k=>{const n=T[k]?T[k].n:k;return isAr()&&AR[n]||n};
function msLogged(d){const l=(S.logs||{})[d];return!!l&&Object.keys(l).some(k=>k[0]!=='_'&&l[k]&&Array.isArray(l[k].sets)&&l[k].sets.some(s=>s&&s.d))}
const msTrained=d=>!!(S.done&&S.done[d])||msLogged(d);
/* every day you trained (finished, or logged at least one set), oldest first */
function msTrainedDays(){const c=PHC['ms:days'];if(c)return c;const set=new Set(Object.keys(S.done||{}).filter(d=>S.done[d]));Object.keys(S.logs||{}).forEach(d=>{if(msLogged(d))set.add(d)});return PHC['ms:days']=[...set].sort()}
/* sessions that move when missed: lifting, full-body and intervals. Zone 2 and rest days don't. */
const msMovable=k=>!!k&&!!T[k]&&isTraining(k)&&T[k].k!=='long'&&T[k].k!=='travel';

/* ---------- back after a break: lighter loads for the first two sessions ---------- */
function comebackOf(d){
  const key='cb:'+d;if(key in PHC)return PHC[key];
  const tr=msTrainedDays(),i=tr.findIndex(x=>x>=d),before=i<0?tr:tr.slice(0,i),n=before.length;let r=null;
  const mk=(pre,next,num)=>{const off=diffD(pre,next)-1;if(off<MS_BREAK)return null;
    const lvl=off>=28?2:off>=14?1:0;
    return{pre,off,n:num,pct:[[0.9,0.95],[0.85,0.92],[0.75,0.85]][lvl][num-1],drop:lvl===2||(lvl===1&&num===1),rir:num===1?3:(lvl===2?2:0)}};
  if(n>=1)r=mk(before[n-1],d,1);
  if(!r&&n>=2){r=mk(before[n-2],before[n-1],2)}
  return PHC[key]=r}
function cbFx(cb){const p=Math.round((1-cb.pct)*100);
  return LA(`Weights about ${p}% lighter than before the break${cb.drop?', one set fewer on secondary, accessory and arm moves':''}${cb.rir?`, and stop ${cb.rir} reps short of failure`:''}. ${cb.n===1?'Next session moves closer to your old numbers.':'Normal progression picks up from the next session.'}`,
    `أوزان أخف بنحو ${p}% مما قبل التوقف${cb.drop?'، ومجموعة أقل على التمارين الثانوية والمساعدة والذراعين':''}${cb.rir?`، وتوقف قبل الفشل بـ ${cb.rir} تكرارات`:''}. ${cb.n===1?'تقترب الجلسة التالية أكثر من أرقامك السابقة.':'يعود التقدّم المعتاد من الجلسة التالية.'}`)}
function cbWhy(cb){
  return LA(`${cb.off} days passed between sessions${cb.n===2?' before your last one':''}. Strength mostly holds through a short break, but tendons and muscles need a session or two to get used to heavy loads again, so this is session ${cb.n} of 2 at lighter weights.`,
    `مرّ ${arDays(cb.off)} بين الجلسات${cb.n===2?' قبل جلستك الأخيرة':''}. تبقى القوة غالبًا بعد توقف قصير، لكن الأوتار والعضلات تحتاج جلسة أو اثنتين لتعتاد الأوزان الثقيلة من جديد، لذا هذه الجلسة ${cb.n} من 2 بأوزان أخف.`)}

/* ---------- what was missed, and what to do about it ---------- */
function msState(t){
  t=t||todayS();if(!inPlan(t))return null;
  const tr=msTrainedDays();if(!tr.length||msTrained(t))return null;      // never trained yet, or already training today
  const past=tr.filter(d=>d<t),last=past.length?past[past.length-1]:'';
  const created=S.prof&&S.prof.created?addD(S.prof.created,-1):'';
  const base=[last,addD(S.start,-1),created].sort().pop();               // nothing before the plan (or its last rebuild) counts
  const skip=S.mskip||{},miss=[];
  for(let d=addD(base,1);d<t;d=addD(d,1)){if(inPause(d)||skip[d]||tripAt(d)||readyOf(d)==='r')continue;if(msMovable(tplOf(d)))miss.push(d)}
  if(!miss.length)return null;
  const gap=diffD(base,t),off=gap-1,long=off>=MS_BREAK;
  let pause=null,carry=miss;
  if(long){const m=Math.floor((gap-1)/7);pause={from:addD(base,1),to:addD(base,7*m),w:m};carry=miss.filter(d=>d>pause.to)}
  /* never move onto a Red day or a session you already started today */
  const start=readyOf(t)==='r'?addD(t,1):t;
  return{t,base,last,off,long,miss,pause,carry,start,red:start!==t}}
/* the chain: missed sessions in order from the start day; each lifting day hands its own session on, the next rest day takes one */
function msChain(carry,start){
  const q=carry.map(d=>({k:tplOf(d),sw:S.swaps[d]?clone(S.swaps[d]):null})),set=[];let x=start,n=0;
  while(q.length&&x<=S.end&&n<56){n++;const k=tplOf(x);
    if(!inPause(x)&&!tripAt(x)&&!msTrained(x)){
      if(!k||k==='rest'||(T[k]&&T[k].k==='rest'))set.push({d:x,...q.shift()});
      else if(msMovable(k)){const cur={k,sw:S.swaps[x]?clone(S.swaps[x]):null};set.push({d:x,...q.shift()});q.push(cur)}}
    x=addD(x,1)}
  return{set,dropped:q}}
/* start from a chosen missed session: the ones before it are skipped, it and the ones after it move forward */
function msFrom(st,from){if(!from||st.carry.indexOf(from)<1)return st;
  return Object.assign({},st,{carry:st.carry.filter(d=>d>=from),skip:st.carry.filter(d=>d<from)})}
/* the missed session picked on the card (first one unless you chose another) */
function msPick(st){const f=UI.msFrom;return st.carry.indexOf(f)>0?f:st.carry[0]}
/* the session you'd do first, and the day it lands on */
function msPreview(st){
  if(st.carry.length){const ch=msChain(st.carry,st.start);if(ch.set.length)return{k:ch.set[0].k,d:ch.set[0].d}}
  for(let d=st.start,i=0;i<14&&d<=S.end;d=addD(d,1),i++){const k=tplOf(d);if(msMovable(k)&&!tripAt(d))return{k,d}}
  return{k:tplOf(st.start),d:st.start}}
/* "today", "tomorrow" or "on Monday", in a sentence; "Move it to ..." on the button */
function msWhen(d,t){return d===t?LA('today','اليوم'):d===addD(t,1)?LA('tomorrow','غدًا'):LA('on '+DN[dow(d)],'يوم '+MS_DAY_AR[dow(d)])}
function msTo(d,t,many){if(many)return d===t?LA('Pick up today','تابع اليوم'):d===addD(t,1)?LA('Pick up tomorrow','تابع غدًا'):LA('Pick up on '+DN[dow(d)],'تابع يوم '+MS_DAY_AR[dow(d)]);
  return d===t?LA('Move it to today','انقلها إلى اليوم'):d===addD(t,1)?LA('Move it to tomorrow','انقلها إلى الغد'):LA('Move it to '+DN[dow(d)],'انقلها إلى يوم '+MS_DAY_AR[dow(d)])}
function msApply(st){
  const pz=clone({pauses:S.pauses||[],end:S.end,custom:S.custom||null,ext:S.ext||[],mskip:S.mskip||{}});
  if(st.pause){const p=st.pause,len=pLen(p);
    S.pauses=(S.pauses||[]).concat([{from:p.from,to:p.to}]);S.end=addD(S.end,len);
    /* builder changes planned after the break move with the plan */
    if(S.custom)['maps','mobPlan','segs'].forEach(f=>{(S.custom[f]||[]).forEach(x=>{if(x.from>p.from)x.from=addD(x.from,len)})});
    (S.ext||[]).forEach(x=>{if(x.from>p.from){x.from=addD(x.from,len);x.to=addD(x.to,len)}});
    PHC={}}
  const ch=msChain(st.carry,st.start),first=ch.set.length?ch.set[0]:null;
  const dates=[...st.carry,...ch.set.map(x=>x.d)];
  const label=st.long?LA(`Picked up after ${st.off} days off`,`استئناف بعد ${arDays(st.off)} من التوقف`):LA(`Moved ${st.carry.length>1?st.carry.length+' missed sessions':'a missed session'} forward`,`نقل ${st.carry.length>1?st.carry.length+' جلسات فائتة':'جلسة فائتة'} إلى الأمام`);
  const e=snapSched(label,dates,dates);e.pz=pz;
  if(st.skip&&st.skip.length){S.mskip=S.mskip||{};st.skip.forEach(d=>S.mskip[d]=1)}
  st.carry.forEach(d=>{setSession(d,'rest');delete S.swaps[d]});
  ch.set.forEach(x=>{setSession(x.d,x.k);if(x.sw)S.swaps[x.d]=x.sw;else delete S.swaps[x.d]});
  save();
  const pv=first?{k:first.k,d:first.d}:msPreview(st),k=pv.k,when=msWhen(pv.d,st.t);
  return{k,when,dropped:ch.dropped.length,
    msg:st.long?LA(`Welcome back. ${msName(k)} ${when}, and your plan now ends ${short(S.end)}`,`أهلًا بعودتك. ${msName(k)} ${when}، وتنتهي خطتك الآن في ${short(S.end)}`)
      :LA(`${msName(k)} moved ${when==='today'||when==='tomorrow'?'to '+when:when}${ch.dropped.length?`. ${ch.dropped.length} session${ch.dropped.length>1?'s':''} didn’t fit before the plan ends`:''}`,`نُقلت ${msName(k)} إلى ${when}${ch.dropped.length?`. ${ch.dropped.length} لم تتسع قبل نهاية الخطة`:''}`)}}
function msSkip(st){const pz=clone({pauses:S.pauses||[],end:S.end,custom:S.custom||null,ext:S.ext||[],mskip:S.mskip||{}});
  const e=snapSched(LA('Skipped missed sessions','تخطي الجلسات الفائتة'),[]);e.pz=pz;
  S.mskip=S.mskip||{};st.miss.forEach(d=>S.mskip[d]=1);save()}
/* Settings > Workouts: move them without asking (once a day, so Undo sticks) */
function msAuto(){
  if(!prefs().mauto||S.msAutoDay===todayS())return;const st=msState();if(!st)return;
  S.msAutoDay=todayS();const r=msApply(st);setTimeout(()=>toast(r.msg,()=>{undoSched();rerender()}),0)}

/* ---------- Home card ---------- */
function missedCard(){
  const st0=msState();if(!st0)return'';
  const pick=msPick(st0),st=msFrom(st0,pick),many=st0.carry.length>1;
  const pv=msPreview(st),k=pv.k,when=msWhen(pv.d,st.t),n=st.miss.length;
  const src=S.whoop&&S.whoop.connected?'WHOOP':S.oura&&S.oura.connected?'Oura':LA('Your readiness','جاهزيتك');
  const red=st.red?' '+LA(`${src} has today as a Red day, so lifting starts tomorrow.`,`${src} يعتبر اليوم يومًا أحمر، لذا يبدأ التمرين غدًا.`):'';
  let title,body,go,no;
  if(st.long){const ph=phaseOf(st.base<S.start?S.start:st.base),w=st.pause.w;
    title=LA(`Welcome back: ${st.off} days since your last session`,`أهلًا بعودتك: ${arDays(st.off)} منذ آخر جلسة`);
    body=LA(`Pick up where you left off with ${msName(k)} ${when}. Your plan pauses for the ${w>1?w+' weeks':'week'} you were away, so you stay in cycle ${ph.c+1}, week ${ph.cw} instead of jumping ahead, and it ends ${w*7} days later. Your first 2 sessions back use lighter weights.`,
      `تابع من حيث توقفت مع ${msName(k)} ${when}. تتوقف خطتك مؤقتًا ${w>1?w+' أسابيع':'أسبوعًا'} بقدر غيابك، فتبقى في الدورة ${ph.c+1}، الأسبوع ${ph.cw} بدل القفز إلى الأمام، وتنتهي بعد ${arDays(w*7)} من موعدها. أول جلستين بعد العودة بأوزان أخف.`)+red;
    go=LA('Pick up where I left off','تابع من حيث توقفت');no=LA('Not now','ليس الآن')}
  else{
    title=n===1?LA(`You missed ${msName(tplOf(st.miss[0]))} on ${msDay(st.miss[0])}`,`فاتتك ${msName(tplOf(st.miss[0]))} يوم ${msDay(st.miss[0])}`)
      :LA(`You missed ${n} sessions: ${st.miss.map(d=>msName(tplOf(d))+' ('+DS[dow(d)]+')').join(', ')}`,`فاتتك ${n} جلسات: ${st.miss.map(d=>msName(tplOf(d))+' ('+msDay(d)+')').join('، ')}`);
    body=(n===1?LA(`Do it ${when}. The sessions after it slide one day each and your next rest day takes up the slack.`,`أدّها ${when}. تتأخر الجلسات التي بعدها يومًا واحدًا ويستوعب يوم الراحة التالي الفرق.`)
      :LA(`Pick up with ${msName(k)} ${when}. Every session after it slides forward in order, and your rest days take up the slack.`,`تابع مع ${msName(k)} ${when}. تتقدّم كل الجلسات التالية بالترتيب، وتستوعب أيام الراحة الفرق.`))+red;
    go=msTo(pv.d,st.t,n>1);no=LA('Skip it','تخطَّها')}
  /* choose which missed session to restart from */
  let list='';
  if(many){const last=st0.carry[st0.carry.length-1];
    list=`<p class="mshint">${esc(LA('Start from:','ابدأ من:'))}</p><div class="msfrom" role="radiogroup" aria-label="${esc(LA('Start from','ابدأ من'))}">${st0.carry.map((d,i)=>{const on=d===pick,sk=st0.carry.indexOf(pick);
      const note=i===0?LA('The first one you missed','أول جلسة فاتتك'):d===last?LA('The most recent one','آخر جلسة فاتتك'):'';
      return`<button class="obopt ${on?'on':''}" role="radio" aria-checked="${on}" data-a="msfrom" data-d="${d}"><b>${on?'✓ ':''}${esc(msName(tplOf(d)))} · ${esc(msDay(d))}${isAr()?'':' '+esc(short(d))}</b>${note?`<span>${esc(note)}</span>`:''}</button>`}).join('')}</div>`
      +(st.skip?`<p class="mshint">${esc(LA(`${st.skip.length} session${st.skip.length>1?'s':''} before it ${st.skip.length>1?'are':'is'} skipped.`,`تُتخطّى ${st.skip.length>1?st.skip.length+' جلسات':'جلسة واحدة'} قبلها.`))}</p>`:'')}
  return`<section class="card mscard" aria-label="${esc(LA('Missed workouts','التمارين الفائتة'))}"><h3 class="disp">${esc(title)}</h3><p>${esc(body)}</p>${list}
  <div class="grid2"><button class="cta u-m-0" data-a="msgo">${esc(go)}</button><button class="cta ghost u-m-0" data-a="msskip">${esc(no)}</button></div>
  <button class="obopt ${prefs().mauto?'on':''}" data-a="msauto"><b>${prefs().mauto?'✓ ':''}${esc(LA('Always do this automatically','نفّذ ذلك تلقائيًا دائمًا'))}</b><span>${esc(LA('Change it any time in Settings, Workouts','غيّره في أي وقت من الإعدادات، التمارين'))}</span></button></section>`}

document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
  if(a==='msfrom'){UI.msFrom=el.dataset.d;rerender()}
  else if(a==='msgo'){const st0=msState();if(!st0)return;const r=msApply(msFrom(st0,msPick(st0)));UI.msFrom=null;rerender();toast(r.msg,()=>{undoSched();rerender()})}
  else if(a==='msskip'){const st=msState();if(!st)return;msSkip(st);rerender();toast(LA('Skipped. Your plan carries on as planned','تم التخطي. تستمر خطتك كما هي'),()=>{undoSched();rerender()})}
  else if(a==='msauto'){const p=prefs();p.mauto=!p.mauto;save();rerender()}});

if(typeof AR==='object')Object.assign(AR,{
 'Move missed workouts automatically':'انقل التمارين الفائتة تلقائيًا',
 'A missed session moves to the next day and the week slides. After a week or more away, you pick up where you left off':'تنتقل الجلسة الفائتة إلى اليوم التالي ويتأخر الأسبوع. وبعد أسبوع أو أكثر من الغياب، تتابع من حيث توقفت',
 'Skipped':'متخطاة','Break':'استراحة'});
