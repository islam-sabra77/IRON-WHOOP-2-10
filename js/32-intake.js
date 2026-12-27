"use strict";
/* =====================================================================
   INTAKE SURVEY AND AI-BUILT PLANS
   - Extra setup questions: height and sex, a health check, training background, daily life,
     and how the person wants to eat. The rules plan uses what it can; the AI plan uses all of it.
   - "Build it with AI": the phone sends the answers (no name), the rules draft, and the exercises and
     foods that fit, to /api/plan-ai. Every pick that comes back is checked here against those lists,
     calories and protein are kept inside safe ranges, and anything that fails falls back to the rules plan.
   - A plan package { tpls, nplan, habits } is what both the AI and a coach send; applyPlanPackage puts it in place.
   ===================================================================== */
const IN_HEALTH=[['heart','Heart condition or chest pain when active','مرض في القلب أو ألم في الصدر عند المجهود'],['faint','Fainting or dizzy spells','إغماء أو نوبات دوخة'],['bp','High blood pressure that isn’t under control','ضغط دم مرتفع غير منضبط'],['preg','Pregnant or gave birth in the last 6 months','حامل أو أنجبت خلال آخر 6 أشهر'],['meds','Medicine that changes heart rate or blood pressure','دواء يؤثر على نبض القلب أو ضغط الدم'],['doc','A doctor said to limit exercise','طبيب نصح بالحد من التمرين']];
const IN_SPORTS=[['run','Running','الجري'],['foot','Football','كرة القدم'],['pad','Padel or tennis','البادل أو التنس'],['swim','Swimming','السباحة'],['cyc','Cycling','الدراجات'],['mart','Martial arts','الفنون القتالية'],['team','Other team sports','رياضات جماعية أخرى'],['yoga','Yoga or Pilates','اليوغا أو البيلاتس']];
const IN_HABITS=[['water','Drink more water','شرب المزيد من الماء'],['steps','Walk more','المشي أكثر'],['sleep','Sleep more','النوم أكثر'],['protein','Eat protein at every meal','البروتين في كل وجبة'],['veg','Eat more vegetables','تناول المزيد من الخضار'],['sugar','Less sugar','سكر أقل'],['screen','Less screen time at night','وقت أقل أمام الشاشة ليلًا'],['stretch','Stretch every day','الإطالة يوميًا']];
const IN_DIET=[['halal','Halal','حلال'],['veg','Vegetarian','نباتي'],['pesc','Pescatarian','نباتي مع السمك']];
/* missing answers on an older profile get these */
function inFill(a){const d={sex:'',height:'',health:[],cleared:false,routine:'',sports:[],bench:'',squat:'',dead:'',likes:'',dislikes:'',tod:'any',job:'desk',steps:'mid',sleepq:'ok',stress:'mid',habWish:[],nmode:'targets',diet:[],avoid:'',mealsN:3,cook:'some',eatout:'some',budget:'mid',cuisine:'',fast:false};
  Object.keys(d).forEach(k=>{if(a[k]==null)a[k]=Array.isArray(d[k])?d[k].slice():d[k]});return a}
const inHealthFlag=a=>(a.health||[]).length>0&&!a.cleared;
const inMinor=a=>+a.age>0&&+a.age<18;

/* ---------- survey screens (drawn by drawOb) ---------- */
const inTxt=(f,label,ph)=>`<label class="fl2">${label}</label><textarea data-in="ob" data-f="${f}" rows="2" maxlength="200" placeholder="${esc(ph||'')}">${esc(UI.ob.a[f]||'')}</textarea>`;
function obAboutMore(ch,inp){const a=inFill(UI.ob.a);
  return`<div class="grid2">${inp('height',LA('Height','الطول'),LA('e.g. 178','مثلًا 178'),'number','cm')}<div><label class="fl2">${LA('Sex','الجنس')}</label><div class="obrow">${ch('sex','m',LA('Male','ذكر'))}${ch('sex','f',LA('Female','أنثى'))}</div></div></div><p class="muted u-fs-12_5">${LA('Height and sex make calorie targets more accurate.','الطول والجنس يجعلان أهداف السعرات أدق.')}</p>`}
function obExtra(st,head,ch,inp){if(!UI.ob)return'';const a=inFill(UI.ob.a);
  if(st==='health')return head(LA('Health check','فحص صحي'),LA('Pick any that apply to you. This keeps your first weeks safe.','اختر ما ينطبق عليك. هذا يحافظ على سلامتك في الأسابيع الأولى.'))+
    `<div class="obrow wrap">${IN_HEALTH.map(([k,en,ar])=>ch('health',k,LA(en,ar),'',true)).join('')}</div>`+
    (!(a.health||[]).length?`<p class="muted u-fs-13">${LA('None selected: you’re good to go.','لم تختر شيئًا: يمكنك البدء.')}</p>`
    :`<div class="note">${LA('Please check with your doctor before you start a new training plan. Until then IRON starts you at beginner level and won’t build an AI plan.','يرجى استشارة طبيبك قبل بدء خطة تمرين جديدة. وحتى ذلك الحين تبدأ IRON معك بمستوى المبتدئين ولن تبني خطة بالذكاء الاصطناعي.')}</div>${ch('cleared',a.cleared?'':'1',(a.cleared?'✓ ':'')+LA('My doctor has cleared me to exercise','طبيبي سمح لي بالتمرين'))}`);
  if(st==='background')return head(LA('Your training so far','تمرينك حتى الآن'),LA('Helps pick exercises you’ll enjoy and stick with. Skip anything you like.','يساعد على اختيار تمارين تستمتع بها وتلتزم بها. تخطَّ ما تشاء.'))+
    inTxt('routine',LA('What does your training look like now?','كيف يبدو تمرينك الآن؟'),LA('e.g. gym twice a week, mostly machines','مثلًا النادي مرتين أسبوعيًا، غالبًا على الأجهزة'))+
    `<label class="fl2">${LA('Other sports you do','رياضات أخرى تمارسها')}</label><div class="obrow wrap">${IN_SPORTS.map(([k,en,ar])=>ch('sports',k,LA(en,ar),'',true)).join('')}</div>`+
    `<label class="fl2">${LA('Best lifts, if you know them (kg for about 5 reps)','أفضل أوزانك إن كنت تعرفها (كجم لنحو 5 تكرارات)')}</label><div class="grid3">${inp('bench',LA('Bench','بنش'),'','number','kg')}${inp('squat',LA('Squat','سكوات'),'','number','kg')}${inp('dead',LA('Deadlift','ديدليفت'),'','number','kg')}</div>`+
    inTxt('likes',LA('Exercises you like','تمارين تحبها'),LA('e.g. dumbbell presses, rowing','مثلًا ضغط الدمبل، التجديف'))+inTxt('dislikes',LA('Exercises you’d rather skip','تمارين تفضل تجنبها'),LA('e.g. lunges, burpees','مثلًا الطعنات، البيربي'));
  if(st==='life')return head(LA('Your day','يومك'),LA('Your plan and calories fit around this.','تتكيف خطتك وسعراتك مع هذا.'))+
    `<label class="fl2">${LA('When do you usually train?','متى تتمرن عادةً؟')}</label><div class="obrow wrap">${[['am',LA('Morning','الصباح')],['mid',LA('Midday','الظهر')],['pm',LA('Evening','المساء')],['any',LA('It changes','يتغير')]].map(([v,l])=>ch('tod',v,l)).join('')}</div>
    <label class="fl2">${LA('Your work','عملك')}</label><div class="obrow wrap">${[['desk',LA('Mostly sitting','جلوس غالبًا')],['mixed',LA('Some walking','بعض المشي')],['active',LA('On my feet','واقف معظم الوقت')],['manual',LA('Physical work','عمل بدني')]].map(([v,l])=>ch('job',v,l)).join('')}</div>
    <label class="fl2">${LA('Daily steps','الخطوات اليومية')}</label><div class="obrow wrap">${[['low',LA('Under 5,000','أقل من 5,000')],['mid','5,000–10,000'],['high',LA('Over 10,000','أكثر من 10,000')]].map(([v,l])=>ch('steps',v,l)).join('')}</div>
    <label class="fl2">${LA('Sleep','النوم')}</label><div class="obrow wrap">${[['poor',LA('Under 6 hours','أقل من 6 ساعات')],['ok',LA('6 to 7 hours','6 إلى 7 ساعات')],['good',LA('7 hours or more','7 ساعات أو أكثر')]].map(([v,l])=>ch('sleepq',v,l)).join('')}</div>
    <label class="fl2">${LA('Stress','الضغط')}</label><div class="obrow wrap">${[['low',LA('Low','منخفض')],['mid',LA('Medium','متوسط')],['high',LA('High','مرتفع')]].map(([v,l])=>ch('stress',v,l)).join('')}</div>
    <label class="fl2">${LA('Habits you want to build (up to 3)','عادات تريد بناءها (حتى 3)')}</label><div class="obrow wrap">${IN_HABITS.map(([k,en,ar])=>ch('habWish',k,LA(en,ar),'',true)).join('')}</div>`;
  if(st==='food')return head(LA('How you want to eat','طريقة أكلك'),LA('Pick how much help you want with food.','اختر مقدار المساعدة التي تريدها في الأكل.'))+
    ch('nmode','targets',LA('Calorie and protein targets','أهداف السعرات والبروتين'),LA('Track food against daily numbers','سجّل أكلك مقابل أرقام يومية'))+ch('nmode','meals',LA('A meal plan','خطة وجبات'),LA('Meal ideas that hit your numbers','أفكار وجبات تحقق أرقامك'))+ch('nmode','habits',LA('Simple eating habits','عادات أكل بسيطة'),LA('No counting, just a few rules to follow','بلا عدّ، فقط قواعد قليلة تتبعها'))+
    `<label class="fl2">${LA('Diet','النظام الغذائي')}</label><div class="obrow wrap">${IN_DIET.map(([k,en,ar])=>ch('diet',k,LA(en,ar),'',true)).join('')}</div>`+
    inTxt('avoid',LA('Foods you don’t eat','أطعمة لا تأكلها'),LA('e.g. dairy, mushrooms','مثلًا الألبان، الفطر'))+
    `<label class="fl2">${LA('Meals a day','عدد الوجبات يوميًا')}</label><div class="obrow">${[2,3,4,5].map(v=>ch('mealsN',v,String(v))).join('')}</div>
    <label class="fl2">${LA('Time to cook','وقت الطبخ')}</label><div class="obrow wrap">${[['none',LA('Almost none','شبه معدوم')],['some',LA('15–30 min','15–30 دقيقة')],['lots',LA('I like cooking','أحب الطبخ')]].map(([v,l])=>ch('cook',v,l)).join('')}</div>
    <label class="fl2">${LA('Eating out','الأكل خارج المنزل')}</label><div class="obrow wrap">${[['rare',LA('Rarely','نادرًا')],['some',LA('A few times a week','عدة مرات أسبوعيًا')],['most',LA('Most days','معظم الأيام')]].map(([v,l])=>ch('eatout',v,l)).join('')}</div>
    <label class="fl2">${LA('Food budget','ميزانية الأكل')}</label><div class="obrow wrap">${[['low',LA('Tight','محدودة')],['mid',LA('Normal','عادية')],['high',LA('Flexible','مرنة')]].map(([v,l])=>ch('budget',v,l)).join('')}</div>
    ${inp('cuisine',LA('Food you love','أكل تحبه'),LA('e.g. Arabic, Indian, Italian','مثلًا عربي، هندي، إيطالي'))}
    ${ch('fast',a.fast?'':'1',(a.fast?'✓ ':'')+LA('I fast in Ramadan or on set days','أصوم في رمضان أو في أيام محددة'))}`;
  return''}
/* the two yes/no toggles above use obpick with '' or '1' */
function inBool(a){a.cleared=!!a.cleared&&a.cleared!=='';a.fast=!!a.fast&&a.fast!=='';return a}

/* ---------- calorie targets from the survey (Mifflin-St Jeor) ---------- */
function inTargets(a,training){
  const w=+a.weight||75,h=+a.height||(a.sex==='f'?163:175),age=+a.age||35;
  const bmr=10*w+6.25*h-5*age+(a.sex==='f'?-161:5);
  const job={desk:0,mixed:.05,active:.12,manual:.2}[a.job]||0,stp={low:-.03,mid:0,high:.06}[a.steps]||0;
  const burn=bmr*((training?1.55:1.35)+job+stp),adj={fat:-0.2,muscle:0.08,strength:0.05,health:0}[a.goal]||0;
  const kcal=Math.max(a.sex==='f'?1200:1500,Math.round(burn*(1+adj)/10)*10),p=Math.round((a.goal==='fat'?2.2:a.goal==='health'?1.6:2)*w);
  const f=Math.round(Math.max(.7*w,kcal*.27/9)),c=Math.max(0,Math.round((kcal-p*4-f*9)/4));return{kcal,p,c,f}}

/* ---------- the AI request ---------- */
const IN_CORE_PATS=['coreAE','coreAR','coreLat','coreFlex'];
function inAllowed(a,sc){const eqs=eqList(a.equip),inj=new Set(a.inj||[]),cap=Math.min(3,(sc&&sc.lvl)||1);
  const ok=id=>E[id]&&META[id]&&eqs.includes(META[id].eq)&&!META[id].av.some(j=>inj.has(j))&&META[id].lvl<=cap;
  const ids=Object.keys(META).filter(ok);
  return{lift:ids.filter(id=>!IN_CORE_PATS.includes(META[id].pat)&&META[id].pat!=='cardio'&&META[id].pat!=='power'),core:ids.filter(id=>IN_CORE_PATS.includes(META[id].pat))}}
function inFoods(a){const veg=(a.diet||[]).includes('veg'),pesc=(a.diet||[]).includes('pesc');
  return FOOD_DB.filter(f=>!veg||f.veg||(pesc&&/fish|salmon|tuna|cod|shrimp|sardine/i.test(f.name))).map(f=>f.name)}
const inNum=v=>v===''||v==null||!isFinite(+v)?null:+v;
function aiPlanReq(a,P){inFill(a);const sc=P.sc,al=inAllowed(a,sc),keys=[...new Set(P.keys)];
  return{lang:isAr()?'ar':'en',
    survey:{age:inNum(a.age),sex:a.sex||'',heightCm:inNum(a.height),weightKg:inNum(a.weight),goal:String(a.goal||'muscle'),exp:+a.exp||1,days:(a.days||[]).length,sessionMin:+a.len||60,weeks:+a.weeks||12,equip:String(a.equip||'gym'),cardio:String(a.cardio||'walk'),
      injuries:(a.inj||[]).map(j=>INJ[j]||j),weakSide:a.side||'none',tests:{strength:sc.st,core:sc.core,mobility:sc.mob,balance:sc.bal,level:sc.lvl,focus:sc.focus.slice(0,12)},
      routine:String(a.routine||'').slice(0,200),sports:(a.sports||[]).map(k=>(IN_SPORTS.find(x=>x[0]===k)||[k,k])[1]),lifts:{bench:inNum(a.bench),squat:inNum(a.squat),deadlift:inNum(a.dead)},
      likes:String(a.likes||'').slice(0,200),dislikes:String(a.dislikes||'').slice(0,200),timeOfDay:a.tod||'any',job:a.job,steps:a.steps,sleep:a.sleepq,stress:a.stress,
      habitWishes:(a.habWish||[]).slice(0,6).map(k=>(IN_HABITS.find(x=>x[0]===k)||[k,k])[1]),
      food:{mode:['targets','meals','habits'].includes(a.nmode)?a.nmode:'targets',diet:(a.diet||[]).slice(0,4),avoid:String(a.avoid||'').slice(0,200),meals:+a.mealsN||3,cook:a.cook,eatOut:a.eatout,budget:a.budget,cuisine:String(a.cuisine||'').slice(0,60),fasting:!!a.fast}},
    draft:keys.map(k=>{const t=P.tpls[k];return{key:k,name:t.n.slice(0,40),focus:t.f.slice(0,80),kind:t.k,blocks:t.blocks.map(b=>b.i.map(([id,r])=>[id,r]))}}),
    allowed:al.lift.slice(0,320).map(id=>[id,E[id].n.slice(0,60),META[id].pat,META[id].eq,META[id].lvl,!!META[id].main]),
    core:al.core.slice(0,80).map(id=>[id,E[id].n.slice(0,60),!!E[id].t]),
    foods:inFoods(a).slice(0,160),
    targets:{train:inTargets(a,true),rest:inTargets(a,false)}}}

/* ---------- checking what comes back ---------- */
const clampN=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function inCheckNutrition(n,a){if(!n)return null;const w=+a.weight||75,floor=a.sex==='f'?1200:1500,mode=['targets','meals','habits'].includes(n.mode)?n.mode:'targets';
  const day=(m,training)=>{const r=inTargets(a,training),kcal=Math.round(clampN(+m.kcal||r.kcal,Math.max(floor,r.kcal*.8),Math.max(floor,r.kcal*1.25))/10)*10,p=Math.round(clampN(+m.p||r.p,1.2*w,2.6*w));
    const f=Math.round(clampN(+m.f||r.f,.6*w,Math.max(.6*w,kcal*.4/9)));return{kcal,p,f,c:Math.max(0,Math.round((kcal-p*4-f*9)/4))}};
  const names=new Set(FOOD_DB.map(f=>f.name)),meals={};
  ['b','l','d','s'].forEach(m=>{const opts=((n.meals||{})[m]||[]).map(o=>(o||[]).filter(x=>x&&names.has(x.food)&&+x.g>=5&&+x.g<=600).map(x=>[x.food,Math.round(+x.g)])).filter(o=>o.length>=(m==='s'?1:2)).slice(0,3);if(opts.length)meals[m]=opts});
  return{mode,train:day(n.train||{},true),rest:day(n.rest||{},false),meals:Object.keys(meals).length===4?meals:null,tips:(n.tips||[]).map(t=>String(t).slice(0,200)).filter(Boolean).slice(0,4),why:String(n.why||'').slice(0,300)}}
function inCheckHabits(list){return(list||[]).slice(0,5).map((h,i)=>{const k=h.link==='steps'||h.link==='sleep'?h.link:null,e=String(h.emoji||'').trim();
  return Object.assign({id:'h'+Date.now()+i,n:String(h.name||'').trim().slice(0,40),e:e&&[...e].length<=3?e:'✅',c:HAB_COLORS[i%HAB_COLORS.length]},k?{link:{k,t:k==='steps'?Math.round(clampN(+h.target||8000,3000,20000)/500)*500:clampN(+h.target||7,6,9.5)}}:{})}).filter(h=>h.n)}
/* AI or coach sessions against the rules draft: unknown or unsafe ids are dropped, a session that ends up thin keeps the rules version */
function inCheckSessions(sessions,a,P){const al=inAllowed(a,P.sc),lift=new Set(al.lift),core=new Set(al.core),out={},roles=['main','sec','acc','arm','pre'];
  let used=0;[...new Set(P.keys)].forEach(k=>{const base=P.tpls[k],s=(sessions||[]).find(x=>x&&x.key===k);if(!s){out[k]=base;return}
    const seen=new Set(),blocks=[];(s.blocks||[]).slice(0,10).forEach(b=>{const its=((b&&b.items)||[]).filter(i=>i&&lift.has(i.id)&&!seen.has(i.id)).slice(0,2).map(i=>{seen.add(i.id);return[i.id,roles.includes(i.role)?i.role:'acc']});
      if(its.length)blocks.push(Object.assign({i:its},its.some(x=>x[1]==='acc')?{opt:1}:{},its.some(x=>x[1]==='arm')?{arms:1}:{}))});
    if(blocks.length<Math.min(3,base.blocks.length)){out[k]=base;return}
    const cr=(s.core||[]).filter(id=>core.has(id)).slice(0,2).map(id=>[id,E[id].t?'coreT':'coreR']);used++;
    out[k]=Object.assign({},base,{n:String(s.name||base.n).slice(0,40),f:String(s.focus||base.f).slice(0,80),blocks,core:cr.length?cr:base.core,cardio:{m:String((s.cardio&&s.cardio.method)||base.cardio.m).slice(0,40),z:s.cardio&&s.cardio.zone==='int'?'int':'z2'},why:String(s.why||'').slice(0,300)})});
  return{tpls:out,used}}
function aiToPkg(plan,a,P){const S2=inCheckSessions(plan.sessions,a,P);if(!S2.used)return null;
  return{src:'ai',tpls:S2.tpls,nplan:Object.assign(inCheckNutrition(plan.nutrition,a)||{mode:'targets',train:inTargets(a,true),rest:inTargets(a,false)},{src:'ai'}),habits:inCheckHabits(plan.habits),summary:String(plan.summary||'').slice(0,600),used:S2.used,total:new Set(P.keys).size}}

/* ---------- asking the server ---------- */
async function aiPlanBuild(){const o=UI.ob;if(!o||o.aiBusy)return;const a=inBool(inFill(o.a)),P=buildPlan(a);o.aiBusy=true;o.aiErr='';o.aiSig=JSON.stringify(a);drawOb();
  try{const r=await fetch('/api/plan-ai',{method:'POST',headers:aiHeaders(),body:JSON.stringify({req:aiPlanReq(a,P)})});
    const j=await r.json().catch(()=>({}));aiuNote(j);
    if(!r.ok)throw new Error(j.error==='allowance'?'allowance':r.status===501?'off':r.status===429?'limit':'fail');
    const pkg=aiToPkg(j.plan||{},a,P);if(!pkg)throw new Error('fail');
    o.ai=pkg;o.aiTries=(o.aiTries||0)+1;o.useAI=true}
  catch(e){o.aiErr=e.message==='allowance'?aiLimitMsg()+' '+LA('Your standard plan is ready.','خطتك العادية جاهزة.'):e.message==='off'?LA('AI plans aren’t switched on yet. Your standard plan is ready.','خطط الذكاء الاصطناعي غير مفعلة بعد. خطتك العادية جاهزة.'):e.message==='limit'?LA('You’ve reached today’s limit for AI plans. Your standard plan is ready.','وصلت إلى حد اليوم لخطط الذكاء الاصطناعي. خطتك العادية جاهزة.'):LA('Couldn’t build an AI plan just now. Your standard plan is ready.','تعذر بناء خطة بالذكاء الاصطناعي الآن. خطتك العادية جاهزة.');if(e.message==='off')o.aiOff=true}
  o.aiBusy=false;if(UI.ob===o)drawOb()}

/* ---------- the AI card on the review step ---------- */
function aiReviewHTML(a){const o=UI.ob;if(!o)return'';inBool(inFill(a));if(o.ai&&!o.aiBusy&&o.aiSig!==JSON.stringify(a)){o.ai=null;o.useAI=false}/* answers changed since: build again */
  if(inMinor(a))return'';
  if(typeof aiOn==='function'&&!aiOn())return`<div class="card aiplan"><h4 class="disp u-fs-22 u-m-0-0-6">${LA('AI-built plan','خطة بالذكاء الاصطناعي')} ${aiSoonPill()}</h4><p class="muted u-fs-13">${esc(LA('AI that uses all your answers to choose your sessions, food targets and habits. ','ذكاء اصطناعي يستخدم كل إجاباتك ليختار جلساتك وأهداف أكلك وعاداتك. ')+aiSoonLine())} ${esc(LA('Your plan below is ready to use.','خطتك أدناه جاهزة للاستخدام.'))}</p></div>`;
  if(inHealthFlag(a))return`<div class="card"><h4 class="disp u-fs-22 u-m-0-0-6">${LA('AI-built plan','خطة بالذكاء الاصطناعي')}</h4><p class="muted u-fs-13">${LA('Available once your doctor clears you to exercise. You can say so on the health check step.','متاحة بعد أن يسمح لك طبيبك بالتمرين. يمكنك ذكر ذلك في خطوة الفحص الصحي.')}</p></div>`;
  const pk=o.ai;
  if(o.aiBusy)return`<div class="card aiplan"><h4 class="disp u-fs-22 u-m-0-0-6">${LA('Building your AI plan…','جارٍ بناء خطتك بالذكاء الاصطناعي…')}</h4><p class="muted u-fs-13">${LA('This takes about half a minute.','يستغرق ذلك نحو نصف دقيقة.')}</p></div>`;
  if(!pk)return o.aiOff?'':`<div class="card aiplan"><h4 class="disp u-fs-22 u-m-0-0-6">${LA('Want it built by AI?','تريدها مبنية بالذكاء الاصطناعي؟')}</h4><p class="muted u-fs-13">${LA('AI uses all your answers, including the exercises you like and how you eat, to choose your sessions, food targets, meal ideas and habits. IRON checks every choice for safety.','يستخدم الذكاء الاصطناعي كل إجاباتك، ومنها التمارين التي تحبها وطريقة أكلك، لاختيار جلساتك وأهداف أكلك وأفكار الوجبات والعادات. وتتحقق IRON من كل اختيار للسلامة.')}</p>${o.aiErr?`<p class="u-fs-13 errtxt">${esc(o.aiErr)}</p>`:''}<button class="cta u-m-0" data-a="aiplan">${LA('Build it with AI','ابنِها بالذكاء الاصطناعي')}</button></div>`;
  const tpls=pk.tpls,n=pk.nplan,keys=Object.keys(tpls);
  return`<div class="card aiplan"><h4 class="disp u-fs-22 u-m-0-0-6">${LA('Your AI-built plan','خطتك المبنية بالذكاء الاصطناعي')}</h4>${pk.summary?`<p class="u-fs-14">${esc(pk.summary)}</p>`:''}
    ${keys.map(k=>{const t=tpls[k];return`<div class="hrow" style="grid-template-columns:1fr"><span><b>${esc(t.n)}</b> · ${esc(t.f)}<br><span class="muted u-fs-13">${t.blocks.map(b=>b.i.map(it=>esc(E[it[0]].n)).join(' + ')).join(' · ')}</span>${t.why?`<br><span class="muted u-fs-12_5">${esc(t.why)}</span>`:''}</span></div>`}).join('')}
    <p class="u-fs-13" style="margin:8px 0 4px"><b>${LA('Food','الأكل')}:</b> ${LA('training days','أيام التمرين')} ${n.train.kcal} kcal · ${n.train.p} g ${LA('protein','بروتين')}; ${LA('rest days','أيام الراحة')} ${n.rest.kcal} kcal · ${n.rest.p} g</p>
    ${pk.habits.length?`<p class="u-fs-13 u-m-0-0-4"><b>${LA('Habits','العادات')}:</b> ${pk.habits.map(h=>esc(h.e+' '+h.n)).join(' · ')}</p>`:''}
    ${pk.used<pk.total?`<p class="muted u-fs-12_5">${LA('Some sessions kept the standard version because the AI’s picks didn’t pass IRON’s checks.','احتفظت بعض الجلسات بالنسخة العادية لأن اختيارات الذكاء الاصطناعي لم تجتز فحوص IRON.')}</p>`:''}
    <div class="obrow">${`<button class="obopt ${o.useAI?'on':''}" data-a="aiuse" data-v="1"><b>${o.useAI?'✓ ':''}${LA('Use the AI plan','استخدم خطة الذكاء الاصطناعي')}</b></button><button class="obopt ${o.useAI?'':'on'}" data-a="aiuse" data-v="0"><b>${o.useAI?'':'✓ '}${LA('Use the standard plan','استخدم الخطة العادية')}</b></button>`}</div>
    ${(o.aiTries||0)<3?`<button class="linkbtn" data-a="aiplan">${LA('Try another AI plan','جرّب خطة أخرى')}</button>`:''}${o.aiErr?`<p class="u-fs-13 errtxt">${esc(o.aiErr)}</p>`:''}</div>`}

/* ---------- putting a plan package in place ---------- */
/* nutrition: { mode, train:{kcal,p,c,f}, rest, meals:{b:[[[food,g]]]...}|null, tips[], why, src:'ai'|'coach'|'survey' } */
function npDay(training){const n=S.nplan;if(!n||!n.train||!n.rest)return null;const m=training?n.train:n.rest;
  return{kcal:m.kcal,p:m.p,c:m.c,f:m.f,why:n.why||(n.src==='coach'?LA('Targets set by your coach.','أهداف حددها مدربك.'):LA('Targets from your AI-built plan.','أهداف من خطتك المبنية بالذكاء الاصطناعي.'))}}
function npMeals(){const n=S.nplan;return n&&n.meals&&['b','l','d','s'].every(m=>Array.isArray(n.meals[m])&&n.meals[m].length)?n.meals:null}
function npCard(){const n=S.nplan;if(!n||(!n.tips||!n.tips.length)&&n.mode!=='habits')return'';
  return`<div class="card"><h4 class="disp u-m-0-0-6">${n.src==='coach'?LA('From your coach','من مدربك'):LA('Your eating plan','خطة أكلك')}</h4>${n.mode==='habits'?`<p class="muted u-fs-13">${LA('No counting needed: follow these and log meals when you like.','لا حاجة للعدّ: اتبع هذه النصائح وسجّل وجباتك متى شئت.')}</p>`:''}${(n.tips||[]).map(t=>`<p class="u-fs-14 u-m-0-0-4">• ${esc(t)}</p>`).join('')}${n.note?`<p class="u-fs-14">${esc(n.note)}</p>`:''}</div>`}
/* a full package: training templates (same keys as the current plan), nutrition, habits */
function applyPlanPackage(pkg,opt){opt=opt||{};
  if(pkg.tpls&&S.prof&&S.prof.plan){S.prof.plan.tpls=Object.assign({},S.prof.plan.tpls,pkg.tpls);S.prof.src=pkg.src||'ai';applyProfile()}
  if(pkg.nplan)S.nplan=pkg.nplan;
  if(pkg.habits&&pkg.habits.length&&opt.habits!=='keep'){const mine=(S.habits||[]).filter(h=>!h.from||h.from!==(pkg.src||'ai'));S.habits=(opt.habits==='replace'?[]:mine).concat(pkg.habits.map(h=>Object.assign({},h,{from:pkg.src||'ai'})))}}
/* called by obFinish after the rules plan is in place */
function obFinishExtra(a,P){inBool(inFill(a));const o=UI.ob||{};
  if((a.diet||[]).includes('veg'))S.foodVeg=true;
  if(o.useAI&&o.ai){applyPlanPackage(o.ai,{habits:a.habits==='starter'?'replace':'keep'});S.prof.aiSummary=o.ai.summary;return}
  S.nplan=a.nmode&&a.nmode!=='targets'?{mode:a.nmode,src:'survey',train:inTargets(a,true),rest:inTargets(a,false),meals:null,tips:a.nmode==='habits'?[LA('Fill half your plate with vegetables','املأ نصف طبقك بالخضار'),LA('Have a palm of protein at every meal','تناول حصة بحجم الكف من البروتين في كل وجبة'),LA('Drink water with every meal','اشرب الماء مع كل وجبة')]:[]}:null;
  if(a.habits==='starter'&&(a.habWish||[]).length){const add=(a.habWish||[]).filter(k=>!['water','steps','sleep'].includes(k)).slice(0,2).map((k,i)=>({id:'hw'+Date.now()+i,n:LA(...(IN_HABITS.find(x=>x[0]===k)||[k,k,k]).slice(1)),e:{protein:'🍗',veg:'🥗',sugar:'🍬',screen:'📵',stretch:'🧘'}[k]||'✅',c:HAB_COLORS[(i+3)%HAB_COLORS.length]}));S.habits=(S.habits||[]).concat(add)}}

document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
  if(a==='aiplan'&&UI.ob)aiPlanBuild();
  else if(a==='aiuse'&&UI.ob){UI.ob.useAI=el.dataset.v==='1';drawOb()}});
