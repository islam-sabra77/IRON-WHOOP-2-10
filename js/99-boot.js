"use strict";
/* ---------- start-up: runs after every other script has loaded ---------- */
(function(){const q=new URLSearchParams(location.search);const w=q.get('whoop');if(w){history.replaceState(null,'',location.pathname);if(w==='connected'){S.whoop.last=0;save();if(!S.whoop.key)setTimeout(()=>toast('WHOOP connected. Go back to the IRON app on your home screen.'),300)}else setTimeout(()=>toast('WHOOP connection failed ('+(q.get('reason')||'unknown')+')'),300)}})();
if(!S.prof&&!S.custom&&S.end<todayS()){S.start=PLAN_START;S.end=PLAN_END;save()}/* an expired sample plan rolls forward */
applyProfile();applyCustom();prefs();applyDisplay();UI.fresh=FRESH;
autoLinkHabits();
rerender();
if(typeof introStart==='function')introStart();
if(typeof termsCheck==='function')setTimeout(termsCheck,FRESH?0:3300);
remSync(false);
if(FRESH)setTimeout(openOnboarding,250);
if(WH_ON&&(S.whoop.connected||S.whoop.pending))whoopSync(false);
if(syncOn())setTimeout(()=>syncNow(false),800);
window.addEventListener('online',()=>{if(syncOn())syncNow(false)});
document.addEventListener('visibilitychange',()=>{if(syncOn()&&document.visibilityState==='hidden'){clearTimeout(SYNC_T);syncNow(false)}if(syncOn()&&document.visibilityState==='visible')syncNow(false);if(document.visibilityState==='visible')remSync(false);if(document.visibilityState==='visible'&&WH_ON&&(S.whoop.connected||S.whoop.pending))whoopSync(false)});
/* anonymous user count for the owner's reports page: once a day, a random id kept only on this phone (not your sync code or name). With WHOOP connected the server also counts the WHOOP account, as a scrambled id. */
function inUse(){return!!((typeof acct==='function'&&acct())||S.prof||S.custom||S.whoop&&S.whoop.connected||Object.keys(S.done||{}).length)}/* not someone who only opened the first page */
function seenToday(){try{const d=new Date().toISOString().slice(0,10);if(localStorage.getItem('iron-seen')===d||!navigator.onLine||document.visibilityState!=='visible'||navigator.webdriver||!inUse())return;let id=localStorage.getItem('iron-usage-id');if(!id){id=crypto.randomUUID().replace(/-/g,'');localStorage.setItem('iron-usage-id',id)}const h={'x-iron-usage':id,'x-iron-use':'1'};if(S.whoop&&S.whoop.connected&&S.whoop.key)h['x-iron-key']=S.whoop.key;fetch('/api/usage',{method:'POST',headers:h,cache:'no-store'}).then(r=>{if(r.ok)localStorage.setItem('iron-seen',d)}).catch(()=>{})}catch(e){/* counting is optional */}}
setTimeout(seenToday,5000);setInterval(seenToday,60000);/* setting IRON up counts the same day */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(seenToday,5000)});/* an app left open for days still counts on each day it is used */
window.__S=()=>S;window.__est=estimate;window.__UI=UI;window.__iron={save,rerender,syncNow,syncOn,mergeState};

