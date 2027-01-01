"use strict";
/* =====================================================================
   HOME: one readiness header, a day picker that drives the session card,
   today's checks you can tick right here, and lift progress.
   ===================================================================== */
/* what today's session should be, and the name of a recovery score's color */
const H_LVL={g:['Full session','Full session today'],y:['Lighter','Lighter session today'],r:['Recovery','Recovery only today']};
const H_REC={g:'Green recovery',y:'Yellow recovery',r:'Red recovery'};
/* a ring that fills clockwise from the top. With round ends, what you see starts at 12 o'clock and ends exactly at the share; past 100% it stays full */
function hRing(o){const r=(o.size-o.w)/2,c=o.size/2,C=2*Math.PI*r,p=Math.max(0,Math.min(1,o.p||0)),len=p>=1?C:Math.max(.1,p*C-o.w),turn=p>=1?0:o.w/2/C*360;
  return`<svg class="${o.cls}" viewBox="0 0 ${o.size} ${o.size}" role="img" aria-label="${o.say}" direction="ltr"><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#3E4177" stroke-width="${o.w}"/>${p>0?`<circle class="${o.anim?'hg-arc':''}" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${o.col}" stroke-width="${o.w}" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${(C+1).toFixed(1)}" style="--len:${len.toFixed(1)}" transform="rotate(${(turn-90).toFixed(2)} ${c} ${c})"/>`:''}${o.mid||`<text x="${c}" y="${c}" dy=".36em" text-anchor="middle" font-size="${o.fs}" font-weight="800" fill="#fff">${o.txt}</text>`}</svg>`}
const hGauge=(rec,col,anim)=>hRing({cls:'hg-gauge',size:129,w:13,p:rec==null?0:rec/100,col,anim,fs:36,txt:rec==null?'–':Math.round(rec)+'%',say:rec==null?LA('Recovery unknown','التعافي غير معروف'):LA(`Recovery ${Math.round(rec)} percent`,`التعافي ${Math.round(rec)} بالمئة`)});
/* the answers of the morning check-in a day's score came from, if it came from one */
const hCheck=(x,d)=>{if(x.src!=='checkin')return null;const q=(S.rcheck||{})[d]||{};return{...q,sq:q.sq||x.sleep&&x.sleep.perf/20||0}}; /* a later quick check keeps no "rested": the day's record still has it */
/* the two rings beside recovery: sleep and HRV. Each source is named for what it measures: WHOOP gives the share of your sleep need,
   Oura its sleep score, and Apple Health only hours, held against the 7 its score counts from (js/49). A check-in has its own two answers */
function hSides(x,wd,d){const q=hCheck(x,d),pc=v=>Math.round(v)+'%',none=LA('no data','لا بيانات');
  if(q){const of=(v,lab)=>({p:(v||0)/5,txt:v?v+'/5':'–',lab,say:v?LA(`${lab} ${v} out of 5`,`${lab} ${v} من 5`):lab+LA(', ','، ')+none});return[of(q.sq,LA('Rested','الراحة')),of(q.energy,LA('Energy','الطاقة'))]}
  const sl=x.sleep||{},per=x.src!=='apple'&&sl.perf!=null,sv=per?sl.perf:x.src==='apple'&&sl.dur?sl.dur/7*100:null,sLab=x.src==='apple'?LA('of 7h sleep','من 7 ساعات نوم'):x.src==='oura'?LA('Sleep score','درجة النوم'):LA('Sleep need','من حاجة النوم');
  const hv=wd&&wd.hrvD!=null?100+Math.round(wd.hrvD*100):null,hLab=hv==null&&x.hrv!=null?LA('HRV avg pending','متوسط HRV قيد الحساب'):LA('HRV vs avg','HRV من المتوسط');
  if(sv==null&&!sl.dur&&x.hrv==null)return null; /* nothing but the score: one ring, in the middle */
  return[{p:sv/100,txt:sv==null?'–':pc(sv),lab:sLab,say:`${sLab}${LA(', ','، ')}${sv==null?none:pc(sv)}`},{p:hv/100,txt:hv==null?'–':hv+'%',lab:hLab,say:hv==null&&x.hrv!=null?hLab:`${hLab}${LA(', ','، ')}${hv==null?none:hv+'%'}`}]}
/* the three numbers under the card, or nothing when the day has none of them */
function hStats(x,wd,d){const q=hCheck(x,d),sl=x.sleep||{},asleep=hkLive()&&!!HK_D[d],r=wd&&wd.rhrD!=null?Math.round(wd.rhrD):null;
  const sleep=[sl.dur?hm(sl.dur):'–',LA('Sleep','النوم')],hr=[x.rhr!=null?Math.round(x.rhr)+' bpm':'–',(asleep?LA('HR asleep','نبض النوم'):LA('Resting HR','نبض الراحة'))+(r!=null?` <bdi dir="ltr">${r>0?'+':r?'':'±'}${r}</bdi><i class="hg-sr"> ${LA('vs avg','عن المتوسط')}</i>`:'')];
  const say=(f,v)=>LA([['None','Slight','Some','Sore','Very'],['Calm','Low','Some','High','Max']][f][v-1],[['لا شيء','خفيف','بعض الألم','مؤلم','شديد'],['هادئ','منخفض','بعض التوتر','مرتفع','الأقصى']][f][v-1])||'–';
  const a=q?[sleep,[say(0,q.sore),LA('Soreness','ألم العضلات')],x.rhr!=null?hr:[say(1,q.stress),LA('Stress','التوتر')]]:[sleep,[x.hrv!=null?Math.round(x.hrv)+' ms':'–','HRV'],hr];
  return a.every(v=>v[0]==='–')?'':`<div class="hg-why">${a.map(v=>`<div><b>${v[0]}</b><span>${v[1]}</span></div>`).join('')}</div>`}
/* the card itself: rings, the day's name, the session, and where a tap leads.
   slim: one small ring between the day's name and its session, for a folded card and for days with no score yet */
const hCard=o=>{const sub=(o.sub||[]).filter(Boolean).map(v=>`<span>${v}</span>`).join('')+(o.go?`<em>${o.go} ›</em>`:''),chev=o.open==null?'':`<span class="chev ${o.open?'up':''}" aria-hidden="true">${CHEV}</span>`;
  return o.slim?`<button class="hg-ready slim" ${o.act}>${o.ring}<b>${o.t}</b><span class="hg-rs">${sub}</span>${chev}</button>`
  :`<button class="hg-ready" ${o.act}>${o.ring?`<span class="hg-rings">${o.ring}${(o.sides||[]).map((v,i)=>`<span class="hg-side ${i?'e':'s'}">${hRing({cls:'hg-mini-ring',size:78,w:8,p:v.p,col:i?'#35C9C0':'#7C8CFF',anim:o.anim,fs:20,txt:v.txt,say:v.say})}<small aria-hidden="true">${v.lab}</small></span>`).join('')}</span>`:''}<span class="hg-rtx"><b>${o.t}</b>${sub}</span>${chev}</button>`};
const H_MOON='<path d="M77 72.5A20 20 0 1 1 56.5 45.5 16.5 16.5 0 0 0 77 72.5Z" fill="none" stroke="#C9CCF2" stroke-width="5" stroke-linejoin="round"/>';
function hMoves(d){const out=[];blocksFor(d).forEach(b=>b.items.forEach(it=>{if(E[it.ex])out.push(E[it.ex].n)}));coreFor(d).forEach(it=>{if(E[it.ex])out.push(E[it.ex].n)});return out}
function hSpark(pts,col){if(pts.length<2)return'';const mn=Math.min(...pts),mx=Math.max(...pts),rg=(mx-mn)||1;
  return`<svg width="150" height="60" viewBox="0 0 150 60" aria-hidden="true"><polyline points="${pts.map((v,i)=>(4+i*(142/(pts.length-1))).toFixed(1)+','+(54-(v-mn)/rg*48).toFixed(1)).join(' ')}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`}

/* the session under the score. When you, or your readiness check, set another session than the score asks for, say who chose it,
   so a red score never stands next to a bare "Full session today" */
function hLevelTxt(t,lvl,own){
  const L=H_LVL[lvl];if(!L)return'';if(!S.ready[t]||S.ready[t]===own)return L[1];
  const rc=(S.rcheck||{})[t],w=LA(WHY_LVL[lvl],WHY_LVL_AR[lvl]);
  return rc&&rc.lvl===lvl?LA(`Your check set ${w}`,`فحصك حدّد ${w}`):LA(`You chose ${w}`,`اخترت ${w}`)}
/* one line under the readiness gauge: today's main plan change, else the headline of your latest coach review */
function hCoachNote(t){
  const a=typeof dayWhy==='function'&&inPlan(t)?dayWhy(t):[];
  if(a.length)return a[0].t+(a.length>1?` and ${a.length-1} more change${a.length>2?'s':''} today`:'');
  const rv=typeof airStore==='function'?airStore():{},k=Object.keys(rv).filter(w=>w>=addD(sunOf(t),-14)).sort().pop();
  return k&&rv[k].r&&rv[k].r.headline?'Coach: '+rv[k].r.headline:''}
function renderHome(){
  if(typeof msAuto==='function')msAuto();
  const v=document.getElementById('view'),t=todayS(),ws=sunOf(t);
  if(!UI.hday||UI.hday<ws||UI.hday>addD(ws,6))UI.hday=t;
  const anim=!UI.hAnimDone;UI.hAnimDone=true;
  const name=(S.prof&&S.prof.ans&&S.prof.ans.name)||'',hr=new Date().getHours();
  const HLIVE=(typeof recLive==='function'?recLive():S.whoop.connected)||!!((S.wdata||{})[t]&&S.wdata[t].src==='checkin');
  const ld=hkLive()?t:latestDay(),x=(HLIVE?W(ld):null)||{},wd=HLIVE?whoopDay(ld):null,lvl=readyOf(t)||(wd&&wd.lvl)||'';
  const L=H_LVL[lvl],hl=hkLive()?hkLearn(t):null,setBy=S.ready[t]?LA('Set by you','حددته بنفسك'):LA('From Apple Health on your iPhone','من تطبيق صحتي على iPhone');
  // header
  let h=`<section class="hg-hero ${homeOn('recovery')?'':'slim'}" aria-label="Readiness"><p class="hg-date">${nice(t)}</p><h2 class="hg-hi disp">${hr<12?'Good morning':hr<18?'Good afternoon':'Good evening'}${name?', '+esc(name):''}</h2>`;
  if(!homeOn('recovery')){/* switched off in Settings, Home page */}
  else if(HLIVE&&x.rec!=null){
    /* a score from an earlier day names its day and doesn't say what today's session is: the plan doesn't follow it */
    const old=ld!==t,now=old?readyOf(t):lvl,day=LA(`From ${short(ld)}`,`من ${trText(short(ld))}`);
    const open=!!prefs().homeRec; /* folded until you open it, then as you left it, on all your devices */
    h+=hCard({slim:!open,act:`data-a="hwhy" aria-expanded="${open}"`,ring:hGauge(x.rec,recCol(x.rec),anim),sides:hSides(x,wd,ld),anim,t:H_REC[recBand(x.rec)],sub:[now?hLevelTxt(t,now,old?null:wd&&wd.lvl):'',old?day:''],open});
    if(open){const why=wd&&wd.why?wd.why.slice(1):[],cn=hCoachNote(t); /* the first reason is the score itself, which the ring shows */
      h+=`<div class="hg-more">${hStats(x,wd,ld)}${why.length?`<p class="hg-note">${why.map(w=>esc(whyCap(w))).join('<br>')}</p>`:''}${cn&&!(L&&cn===L[1])?`<p class="hg-coach"><span>${esc(cn)}</span></p>`:''}<button class="hg-link" data-a="hgo" data-v="whoop">Open Body ›</button></div>`}
  }else if(L)h+=hCard({act:'data-a="rcopen"',t:L[1],sub:[setBy],go:LA('Quick check','فحص سريع')});
  else if(HLIVE)h+=hCard(hl?{slim:1,act:'data-a="rcopen"',ring:hRing({cls:'hg-gauge',size:129,w:13,p:HK_D[t].n/HK_NEED,col:'#7C8CFF',anim,mid:H_MOON,say:hl[1]}),t:hl[0],sub:[hl[1]],go:LA('Morning check-in','الفحص الصباحي')}
    :{slim:1,act:'data-a="rcopen"',ring:hGauge(null),t:'No recovery yet',go:LA('Quick check','فحص سريع')});
  else h+=hCard({act:'data-a="rcopen"',t:'How do you feel today?',go:LA('20-second check-in','تسجيل صباحي في 20 ثانية')});
  if(homeOn('recovery')&&!HLIVE)h+=`<button class="hg-link" data-a="recsrc">${NATIVE?LA('Connect Apple Health, WHOOP or Oura','اربط تطبيق صحتي أو WHOOP أو Oura'):LA('Connect WHOOP or Oura','اربط WHOOP أو Oura')} ›</button>`;
  h+=`</section>`;
  if(typeof missedCard==='function')h+=missedCard();
  if(typeof cmCard==='function')h+=cmCard();
  /* one guide or tip at a time. The backup reminder shows as soon as there is training to lose, and never pushes the first-week guide away */
  {let tip='';if(homeOn('tips'))for(const f of [fwCard,instCard,recapBanner]){tip=f();if(tip)break}
   if(!tip||Object.keys(S.logs||{}).length)h+=protectCard();h+=tip}
  // day picker
  if(!homeOn('week'))UI.hday=t;
  let days='';for(let i=0;i<7;i++){const d=addD(ws,i),k=tplOf(d),tt=k&&T[k],on=d===UI.hday,dot=S.done[d]?'var(--ok)':tt?KCOLOR(tt.k):'var(--ln)';
    days+=`<button class="hg-day ${on?'on':''} ${d===t?'today':''}" data-a="hday" data-d="${d}" aria-pressed="${on}" aria-label="${nice(d)}${tt?', '+esc(tt.n):''}${S.done[d]?', done':''}"><small>${DS[i]}</small><b class="num">${pd(d).getDate()}</b><i style="background:${dot}"></i></button>`}
  if(homeOn('week'))h+=`<nav class="hg-days" aria-label="This week">${days}</nav>`;
  // session card for the picked day
  {const d=UI.hday,k=tplOf(d),tp=k&&T[k];
   if(!tp)h+=`<section class="hg-sess u-c-rest"><span class="hg-when">${d===t?'Today':nice(d)}</span><h3 class="disp">Outside your plan</h3><p>Your plan runs ${short(S.start)} to ${short(S.end)}.</p><button class="hg-go" data-a="hgo" data-v="plan">Open the plan</button></section>`;
   else{const done=!!S.done[d],isT=d===t,u=units(d),pct=pctOf(u),est=estimate(d),c=done?'var(--ok)':KCOLOR(tp.k),r=readyOf(d),moves=tp.k==='rest'||tp.k==='long'?[]:hMoves(d);
     const when=isT?'Today':d===addD(t,-1)?'Yesterday':d===addD(t,1)?'Tomorrow':nice(d);
     const pill=done?'Done':inPause(d)?'Break':tp.k==='rest'?'Recover':isT&&r?H_LVL[r][0]:d<t?((S.mskip||{})[d]?'Skipped':'Missed'):'Planned';
     const meta=tp.k==='rest'?'Walk, stretch and sleep well':tp.k==='long'?esc(tp.f):`${moves.length} moves · about ${mins(est.total)}${isT&&r==='y'?' · trimmed for recovery':isT&&r==='r'?' · mobility and easy cardio only':''}`;
     h+=`<section class="hg-sess" style="--c:${c}" aria-label="${esc(tp.n)}"><div class="hg-srow"><span class="hg-when">${when}</span><span class="hg-pill">${pill}</span></div>
     <h3 class="disp">${esc(tp.n)}</h3>${tp.k==='long'?'':`<p>${esc(tp.f)}</p>`}<p class="hg-meta">${meta}</p>
     ${actsFor(d).length||ccRecFor(d).length?`<div class="hg-chips">${actsFor(d).map(x=>`<span class="hg-act">${x.done?IC.check:'+'} ${esc(actName(x.a))} · ${x.mins} min</span>`).join('')}${ccRecChips(d)}</div>`:''}
     ${moves.length&&homeOn('moves')?`<ul class="hg-moves">${moves.slice(0,4).map(m=>`<li>${esc(m)}</li>`).join('')}</ul>`:''}
     ${isT&&tp.k!=='rest'?`<button class="hg-go" data-a="hgo" data-v="train" data-d="${d}">${done?'See today’s session':pct>0?'Continue · '+Math.round(pct*100)+'% done':`${IC.play} Start ${esc(tp.n)}`}</button>`:`<button class="hg-go ghost" data-a="hgo" data-v="train" data-d="${d}">${done?'See this session':d<t?'Log it now':'Preview this day'}</button>`}
     ${done&&tp.k!=='rest'?`<button class="hg-go ghost" data-a="wshare" data-d="${d}">${IC.share} <span>Share this workout</span></button>`:''}</section>`}}
  // today's checks: one line, and a tap opens the list (it stays the way you left it)
  if(homeOn('checks')){const open=!!prefs().homeChk,sl2=S.suppLog[t]||{},sp=suppsOn(t),rc=ccRecFor(t),rd=rc.filter(x=>ccRecDone(x.id,t)).length,taken=sp.filter(s=>sl2[s.id]).length,hb=S.habits||[],hd=hb.filter(q=>habDone(q.id,t)).length,n=nutDay(t),tg=nutTargets(t),pf=Math.min(1,n.p/(tg.prot||1));
   const tot=sp.length+hb.length+rc.length+1,frac=(taken+hd+rd+pf)/tot,C=2*Math.PI*26,left=[];if(sp.length-taken)left.push(`${sp.length-taken} supplement${sp.length-taken>1?'s':''}`);if(hb.length-hd)left.push(`${hb.length-hd} habit${hb.length-hd>1?'s':''}`);if(rc.length-rd)left.push(`${rc.length-rd} recovery session${rc.length-rd>1?'s':''}`);if(n.p<tg.prot)left.push(`${Math.round(tg.prot-n.p)} g protein`);
   h+=`<section class="card hg-checks" aria-label="Today's checks"><button class="hg-chead" data-a="homechk" aria-expanded="${open}"><svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="${Math.round(frac*100)} percent of today's checks done"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--sf2)" stroke-width="8"/><circle cx="32" cy="32" r="26" fill="none" stroke="var(--ok)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(C*Math.max(.001,frac)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)" class="hg-ring"/><text x="32" y="37" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor">${Math.round(frac*100)}%</text></svg>
   <div><h3>Today’s checks</h3><p>${left.length?left.join(', '):'All done. Nice work.'}</p></div><span class="chev ${open?'up':''}" aria-hidden="true">${CHEV}</span></button>`;
   if(open){if(sp.length)h+=`<div class="hg-list">${sp.map(s=>{const on=!!sl2[s.id];return`<button class="hg-item ${on?'on':''}" data-a="hsupp" data-k="${s.id}" aria-pressed="${on}"><i>${on?IC.check:''}</i><span><b>${esc(s.n)}</b> <em>${esc(s.d||'')}</em></span><small>${esc(s.slot||'')}</small></button>`}).join('')}</div>`;
   else if(!(S.supps||[]).length)h+=`<button class="hg-item" data-a="hgo" data-v="supps"><i></i><span><b>Build your supplement stack</b></span><small>›</small></button>`;
   if(hb.length)h+=`<div class="hg-list">${hb.map(q=>{const on=habDone(q.id,t);return`<button class="hg-item ${on?'on':''}" data-a="habtoday" data-k="${q.id}" aria-pressed="${on}"><i>${on?IC.check:''}</i><span><b>${esc(q.n)}</b></span><small aria-hidden="true">${q.e}</small></button>`}).join('')}</div>`;
   h+=ccRecItems(t);
   h+=`<div class="hg-prot"><span><b>Protein ${Math.round(n.p)} of ${tg.prot} g</b><span class="hg-bar"><i style="width:${Math.round(pf*100)}%"></i></span></span><button data-a="hprot" aria-label="Add 20 grams of protein">+20 g</button></div>`}
   h+='</section>'}
  // lift progress
  if(homeOn('lifts')){const hs=hist(),top=Object.keys(hs).filter(e=>E[e]&&!E[e].bw&&!E[e].t).sort((a,b)=>hs[b].length-hs[a].length).slice(0,3);
   if(top.length){const i=Math.min(UI.hlift||0,top.length-1),ex=top[i],ser=hs[ex].map(q=>({d:q.d,v:Math.max(...q.sets.map(s=>e1rm(+s.w,+s.r)))})),now=ser[ser.length-1].v,ago=ser.find(q=>q.d>=addD(t,-30))||ser[0],dl=now-ago.v;
     const nameOf=e=>{const n=E[e].n.replace(/^(Barbell|Dumbbell|Cable|Machine) /,'').replace(/ \([^)]*\)/g,'');return n.charAt(0).toUpperCase()+n.slice(1)};
     h+=`<section class="card hg-lift" aria-label="Lift progress"><div class="hg-seg" role="tablist">${top.map((e,j)=>`<button role="tab" aria-selected="${j===i}" class="${j===i?'on':''}" data-a="hlift" data-v="${j}"><span>${esc(nameOf(e))}</span></button>`).join('')}</div>
     <button class="hg-lrow" data-a="lifthist" data-e="${ex}"><span><small>Estimated 1-rep max</small><b class="disp num">${Math.round(now)} kg</b><em style="color:${dl>=0?'var(--ok)':'var(--bad)'}">${dl>=0?'+':''}${Math.round(dl)} kg since ${short(ago.d)}</em></span>${hSpark(ser.slice(-10).map(q=>q.v),'var(--upper)')}</button>`;
     const sch=[...Array(7)].map((_,j)=>addD(ws,j)).filter(d=>isTraining(tplOf(d))),dn=sch.filter(d=>S.done[d]).length,need=Math.max(0,4-dn),wk=weekStreak();
     if(typeof weekCard!=='function')h+=`<p class="hg-streak">${IC.trophy||''}<span><b>${wk}-week streak.</b> ${need?`${need} more session${need>1?'s':''} this week keeps it going.`:'This week already counts.'}</span></p>`;h+=`</section>`}}
  if(homeOn('goal')&&typeof weekCard==='function')h+=weekCard();
  // at a glance
  if(homeOn('glance')){const ph=phaseOf(inPlan(t)?t:S.start),tw=weekVol(ws),lw2=addD(ws,-7),wdd=weekData(lw2),g=goalList()[0],ibl=ibLatest(),bw=lastVal('weight',t),trip=(S.trips||[]).filter(q=>q.to>=t).sort((a,b)=>a.from<b.from?-1:1)[0];
   const tile=(a,lab,val,sub,c)=>`<button class="hg-chip" style="--c:${c}" ${a} aria-label="${lab}: ${val}${sub?', '+sub:''}"><span>${lab}</span><b>${val}</b></button>`;
   h+=`<nav class="hg-strip" aria-label="At a glance">`
    +tile('data-a="hgo" data-v="build"',LA(`Cycle ${ph.c+1}`,`الدورة ${ph.c+1}`),LA(`Week ${ph.cw}/${ph.CL}`,`أسبوع ${ph.cw}/${ph.CL}`),esc(ph.name),PH_COLOR[ph.s])
    +tile('data-a="hgo" data-v="progress"',LA('Volume','الحجم'),fvol(tw.vol),tw.sets+' sets','var(--lower)')
    +tile(`data-a="report" data-v="${lw2}"`,LA('Last week','الأسبوع الماضي'),wdd.done+'/'+wdd.sched,`sessions last week · ${wdd.prs.length} PR${wdd.prs.length===1?'':'s'}`,'#00A3FF')
    +(g?(()=>{const st=goalStatus(g);return tile('data-a="tab" data-v="goals"','Goal',Math.round(st.pct*100)+'%',esc(goalName(g)),'var(--upper)')})():tile('data-a="tab" data-v="goals"','Goals','Set one','A target with a date','var(--upper)'))
    +(ibl?tile('data-a="ibopen"',LA('Muscle','العضلات'),(ibl.r.skeletal_muscle_mass_kg??'–')+' kg',`muscle · ${ibl.r.percent_body_fat??'–'}% fat`,WC.body):tile('data-a="ibupload"','Body',bw?bw.v+' kg':LA('Add','أضف'),bw?'Latest weight':'Photo or PDF',WC.body))
    +tile('data-a="hgo" data-v="travel"','Travel',trip?(trip.from<=t?'On a trip':short(trip.from)):'No trips',trip?'Until '+short(trip.to):'Plan a hotel workout','var(--travel)')
    +`</nav>`}
  h+=`<button class="hg-edit" data-a="setpage" data-v="home">${IC.pen}<span>${LA('Edit Home','عدّل الرئيسية')}</span></button>`;
  v.innerHTML=h;
}
function homeChrome(){document.body.classList.toggle('onhome',UI.tab==='home')}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,t=todayS();
  if(a==='hday'){UI.hday=el.dataset.d;rerender()}
  if(a==='hwhy'){const key=el.matches(':focus-visible');const p=prefs();if(p.homeRec)delete p.homeRec;else p.homeRec=1;save();rerender();const b=key&&document.querySelector('.hg-ready');if(b)b.focus({preventScroll:true})}
  if(a==='hlift'){UI.hlift=+el.dataset.v;rerender()}
  if(a==='hsupp'){const k=el.dataset.k;S.suppLog[t]=S.suppLog[t]||{};if(S.suppLog[t][k])delete S.suppLog[t][k];else S.suppLog[t][k]=1;if(!Object.keys(S.suppLog[t]).length)delete S.suppLog[t];save();rerender()}
  if(a==='hprot'){foodPush(t,'Protein (quick add)',20,90);rerender();toast('Added 20 g protein',()=>{const l=(S.food||{})[t]||[];const i=l.map(q=>q.n).lastIndexOf('Protein (quick add)');if(i>=0)l.splice(i,1)})}
});

/* ---------- INTRO: 3 seconds on the first open of a session ---------- */
function introDone(){const el=document.getElementById('intro');if(!el||el.dataset.out)return;el.dataset.out=1;el.classList.add('out');setTimeout(()=>el.remove(),450);try{sessionStorage.setItem('iron-intro','1')}catch(e){}}
function introStart(){const el=document.getElementById('intro');if(!el)return;
  const nm=(S.prof&&S.prof.ans&&S.prof.ans.name)||'',m3=el.querySelector('.in-m3');if(m3)m3.textContent=(isAr()?'جاهز':'Ready')+(nm?', '+nm:'');
  if(isAr()){const tg=el.querySelector('.in-tag');if(tg)tg.textContent=IRON_TAG.ar;const m1=el.querySelector('.in-m1'),m2=el.querySelector('.in-m2');if(m1)m1.textContent='مزامنة تعافي WHOOP…';if(m2)m2.textContent='تجهيز جلسة اليوم…'}
  el.addEventListener('click',introDone);
  const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches,wait=Math.max(0,(+el.dataset.t0||0)+(reduce?(el.dataset.t0?1400:900):3000)-performance.now());
  setTimeout(introDone,wait)}

/* ---------- WHILE A PLAN IS BUILT (planScene is in js/00-intro.js) ----------
   IRON's own plan is ready at once: it is saved first, the app reloads, and the 3-second picture plays while the app starts (a tap skips it).
   An AI plan takes about half a minute: the picture keeps moving until the answer comes, and Back leaves it running on the plan page. */
const planAnim=()=>!navigator.webdriver||/[?&]intro=1/.test(location.search);
const pbDays=(map,tpls)=>[0,1,2,3,4,5,6].map(i=>{const k=map[i],t=tpls[k];return k==='long'?-2:k==='rest'||!t?0:Math.min(6,t.blocks.length+(t.core&&t.core.length?1:0))});
function planReload(map,tpls){let on=false;
  if(planAnim())try{sessionStorage.setItem('iron-build',JSON.stringify({d:pbDays(map,tpls),ar:isAr()?1:0}));on=true}catch(e){}
  if(!on){location.reload();return}
  const el=document.createElement('div');el.className='intro pb pb-cover';el.innerHTML='<div class="in-glow"></div>';document.body.appendChild(el);setTimeout(()=>location.reload(),220)}
/* run = the request, built = () => the finished plan's templates, or null when it didn't work out (the page under the picture then says why) */
async function planAiScene(run,map,tpls,built,coach){
  if(!planAnim()){await run();return}
  const ar=isAr(),L=ar?['ح','ن','ث','ر','خ','ج','س']:['S','M','T','W','T','F','S'];let el=null,at=0,n=0,tick=0;
  const says=coach?[LA('Reading the answers','نقرأ الإجابات'),LA('Picking the lifts','نختار التمارين'),LA('Shaping the week','نرتّب الأسبوع'),LA('Dialing in the food','نضبط الأكل'),LA('Final checks','اللمسات الأخيرة')]
    :[LA('Reading your answers','نقرأ إجاباتك'),LA('Picking your lifts','نختار تمارينك'),LA('Shaping your week','نرتّب أسبوعك'),LA('Dialing in your food','نضبط أكلك'),LA('Final checks','اللمسات الأخيرة')];
  const close=()=>{clearInterval(tick);if(!el)return;const x=el;el=null;x.classList.add('out');setTimeout(()=>x.remove(),450)};
  const say=()=>{n++;if(n>=says.length||!el){clearInterval(tick);return}const m=el.querySelector('.pb-m');m.classList.remove('in');void m.offsetWidth;m.textContent=says[n];m.classList.add('in')};
  /* an instant "no" (offline, limit reached) never flashes the picture */
  const open=setTimeout(()=>{el=document.createElement('div');el.id='aibuild';el.className='intro pb pb-ai';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',LA('Building your AI plan…','جارٍ بناء خطتك بالذكاء الاصطناعي…'));el.tabIndex=-1;
    el.innerHTML=planScene({d:pbDays(map,tpls),ar,m:says[0],h:coach?LA('Plan <em>ready.</em>','الخطة <em>جاهزة.</em>'):LA('Built <em>for you.</em>','مبنية <em>لك.</em>')})+`<button class="pb-back" data-raw>${LA('Back','رجوع')}</button>`;
    el.querySelector('.pb-back').addEventListener('click',close);document.body.appendChild(el);el.focus({preventScroll:true});at=performance.now();tick=setInterval(say,6000)},200);
  const late=setTimeout(close,90000);
  try{await run()}finally{clearTimeout(open);clearTimeout(late)}
  const done=built(),card=()=>{const c=document.querySelector('#onb:not(.hide) .aiplan');if(c)c.scrollIntoView({block:'start'})};
  if(!done||!el){if(el)card();close();return}/* the card says what went wrong */
  await new Promise(r=>setTimeout(r,Math.max(0,1900-(performance.now()-at))));if(!el)return;clearInterval(tick);
  /* the kettlebell settles from wherever it was in its swing, the finished week takes the draft's place and lights up */
  const sw=el.querySelector('.pb-sw');sw.style.transform=getComputedStyle(sw).transform;sw.style.animation='none';void sw.offsetWidth;sw.style.transition='transform .35s ease-out';sw.style.transform='none';
  el.querySelector('.pb-week').innerHTML=planWeek(pbDays(map,done),L);el.classList.add('go');
  card();setTimeout(close,1300)}
