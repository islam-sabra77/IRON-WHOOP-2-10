"use strict";
/* ---------- ASK ABOUT MY TRAINING: a short chat that answers from your own numbers ----------
   It uses the coach review's rules. Sent only when you tap Ask: your question, the last three questions and
   answers of this chat, and the same numbers the coach review uses (sessions, lifts, recovery, sleep, weight,
   nutrition totals, active injury areas) plus the last two weeks of WHOOP, Oura or check-in numbers.
   Nothing that came from Apple Health is ever sent (js/49), nor the session it led to.
   Never your name, notes or photos. The chat is kept on this phone only. */
const ASK_KEEP=20;
const ASK_ERR={limit:'You’ve asked the most questions for today. Ask again tomorrow.',busy:'The coach is busy right now. Try again in a few minutes.',rate_limited:'Too many questions at once. Try again in a minute.',not_configured:'Ask about my training isn’t set up on this server yet.',refused:'The coach couldn’t answer that one. Try asking another way.',bad_request:'That question is too long. Keep it under 500 characters.'};
const ASK_IDEAS=['How is my bench press going?','Why is today’s session lighter?','Am I recovering well this month?','What should I focus on next week?'];
function askLog(){return S.askLog||(S.askLog=[])}
const askNum=(v,p)=>v==null||v===''||isNaN(+v)?null:Math.round(+v*(p||1))/(p||1);
/* the numbers sent with a question: today, the last 14 days of recovery, and up to four weeks */
function askContext(){
  const t=todayS(),k=tplOf(t),tp=k&&T[k];
  const adj=inPlan(t)&&typeof dayWhy==='function'?dayWhy(t).filter(x=>!x.hk).map(x=>(x.t+': '+x.fx).slice(0,160)).slice(0,8):[];
  const days=[];for(let i=13;i>=0;i--){const d=addD(t,-i),x=(S.wdata||{})[d];if(!x||x.cal)continue;const w=typeof whoopDay==='function'&&!(hkLive()&&x.src!=='checkin')?whoopDay(d):null;
    days.push({date:d,level:w&&w.src!=='apple'?w.lvl:'',recovery:askNum(x.rec),hrv:askNum(x.hrv),rhr:askNum(x.rhr),sleepH:askNum(x.sleep&&x.sleep.dur,10),sleepPct:askNum(x.sleep&&x.sleep.perf),strain:askNum(x.strain,10)})}
  const weeks=[];for(let i=3;i>=0;i--){const ws=addD(sunOf(t),-7*i);if(addD(ws,6)<S.start)continue;try{weeks.push(airWeek(ws))}catch(e){}}
  return{today:{date:t,level:hkLed(t)?'':readyOf(t)||'',session:tp?String(tp.n).slice(0,80):null,done:!!S.done[t],adjustments:adj},days,weeks}}
function askItem(x){return`<div class="askq" data-raw>${esc(x.q)}</div><div class="aska" data-raw>${esc(x.a).replace(/\n+/g,'<br>')}</div>`}
function askLogHtml(){
  const L=askLog(),st=UI.ask||{};
  let h=L.map(askItem).join('');
  if(st.busy)h+=`<div class="askq" data-raw>${esc(st.q)}</div><p class="muted aska askwait">Reading your numbers… this takes about 10 seconds.</p>`;
  if(st.err)h+=`<p class="airerr">${esc(st.err)}</p>`;
  if(!L.length&&!st.busy)h+=`<div class="askideas">${ASK_IDEAS.map(q=>`<button class="chip" data-a="askidea">${esc(q)}</button>`).join('')}</div>`;
  else if(L.length&&!st.busy)h+=`<button class="linkbtn askclr" data-a="askclear">Clear this chat</button>`;
  return h}
function askOpen(){
  openSheet(`<h4 class="disp">Ask about my training</h4>
  <p class="muted u-fs-14 u-m-0-0-8">A guide, not medical advice.</p>
  <div id="asklog" class="asklog">${askLogHtml()}</div>
  <textarea id="askin" aria-label="${esc(LA('Your question','سؤالك'))}" maxlength="500" rows="2" placeholder="${esc(LA('Why did my squat stall?','لماذا توقف تقدم السكوات؟'))}"></textarea>
  ${aiuHintHTML()}
  <button class="cta u-c-upper" data-a="askgo">Ask</button>
  <p class="muted airfoot">Sends your question, this chat’s last three questions and answers, and your training numbers (sessions, lifts, recovery, sleep, weight, nutrition totals and active injury areas) to Anthropic’s Claude. Your name, notes and photos are never sent, and IRON’s server stores nothing. The chat stays on this phone.</p>
  <button class="cta ghost" data-a="close">Close</button>`)}
function askRedraw(){const el=document.getElementById('asklog');if(el){el.innerHTML=askLogHtml();el.scrollTop=el.scrollHeight;if(typeof localizeNode==='function')localizeNode(el)}}
async function askGo(q){
  q=String(q||'').trim();if(UI.ask&&UI.ask.busy)return;
  if(q.length<2){toast('Type a question first');return}
  if(!navigator.onLine){toast('You’re offline. Connect to ask your coach.');return}
  UI.ask={busy:1,q,err:''};askRedraw();
  const inp=document.getElementById('askin');if(inp)inp.value='';
  const btn=document.querySelector('#panel [data-a="askgo"]');if(btn)btn.textContent='Ask';
  let err='';
  try{const history=askLog().slice(-3).map(x=>({q:x.q.slice(0,500),a:x.a.slice(0,2000)}));
    const r=await aiFetch('/api/ask',{method:'POST',headers:aiHeaders(),body:JSON.stringify({question:q.slice(0,500),context:askContext(),history})});
    const j=await r.json().catch(()=>({}));aiuNote(j);
    if(r.ok&&j.answer){askLog().push({q,a:String(j.answer),at:Date.now()});if(askLog().length>ASK_KEEP)S.askLog=askLog().slice(-ASK_KEEP);save()}
    else err=j.error==='allowance'?'':j.error==='consent'?aiNoMsg():ASK_ERR[j.error]||'Couldn’t get an answer. Try again in a minute.'}
  catch(e){err='Couldn’t reach the coach. Check your connection and try again.'}
  UI.ask={busy:0,err};askRedraw()}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a="ask"],[data-a="askgo"],[data-a="askidea"],[data-a="askclear"]');if(!el)return;
  const a=el.dataset.a;
  if(a==='ask'){if(typeof aiOn==='function'&&!aiOn()){aiSoonSheet();return}UI.ask=null;askOpen();return}
  if(a==='askgo'){const i=document.getElementById('askin');askGo(i&&i.value);return}
  if(a==='askidea'){askGo(el.textContent);return}
  if(a==='askclear'){S.askLog=[];save();UI.ask=null;askOpen();toast('Chat cleared')}});
if(typeof AR==='object')Object.assign(AR,{'Ask about my training':'اسأل عن تمريني','Answers from your own numbers':'إجابات من أرقامك','Your question':'سؤالك','Ask':'اسأل','Agree and ask':'أوافق، اسأل','Clear this chat':'امسح هذه المحادثة','Chat cleared':'تم مسح المحادثة',
  'Answers come from your own sessions, lifts and recovery. A guide, not medical advice.':'الإجابات من جلساتك ورفعاتك وتعافيك. إرشاد وليس نصيحة طبية.','Reading your numbers… this takes about 10 seconds.':'أقرأ أرقامك… يستغرق ذلك نحو 10 ثوانٍ.',
  'How is my bench press going?':'كيف يتقدّم تمرين ضغط الصدر؟','Why is today’s session lighter?':'لماذا جلسة اليوم أخف؟','Am I recovering well this month?':'هل أتعافى جيدًا هذا الشهر؟','What should I focus on next week?':'على ماذا أركّز الأسبوع القادم؟'});
