"use strict";
/* =====================================================================
   THE IPHONE APP
   The iPhone app runs these same scripts from inside the app (no website is loaded) and talks to a small
   native part, mobile/ios/App/Iron/IronPlugin.swift. This file is the bridge between the two. On the web
   NATIVE is false and nothing here changes anything.
   What becomes native: alerts (set on the phone, no server), Face ID passkeys, the WHOOP and Oura sign-in
   sheet, sharing and saving files, haptics, keeping the screen on, barcode scanning and server requests.
   ===================================================================== */
const NATIVE=(()=>{try{const c=window.Capacitor;return!!(c&&c.isNativePlatform&&c.isNativePlatform())}catch(e){return false}})();
/* IRON's address for links that other people open; the app itself has no address of its own */
const SITE=NATIVE?'https://trainiron.com':location.origin;
/* iPhone app only. Apple's rules on required sign-up and unfinished features (see mobile/README.md):
   guests: also offer "Continue without an account". hideSoon: leave out features marked Coming soon.
   Sabra chose both for the iPhone app on Dec 28, 2026; the website keeps sign-up for everyone.
   videos: this version may record client videos. Off until they are released: the app has no microphone text for iOS
   now, and without it iOS closes an app that starts recording (see tests/client-videos-later.md). */
const NAPP={guests:true,hideSoon:true,videos:false};
const nCall=(method,opts)=>window.Capacitor.nativePromise('IronNative',method,opts||{});
const nQuiet=(method,opts)=>{if(!NATIVE)return Promise.resolve(null);return nCall(method,opts).catch(()=>null)};
/* what the phone last said about alerts: granted, denied or prompt */
let N_ALERTS='prompt';
/* iPhone app: true while IRON is in the background, and until it has started: the phone's own copy of the timer counts then (js/48-live.js) */
let TM_AWAY=NATIVE;
if(NATIVE)(function(){
  document.documentElement.classList.add('native');
  const API=window.IRON_API||SITE,web=window.fetch.bind(window);
  /* requests to IRON's server go through the phone, so they finish even if the app is closed meanwhile */
  window.fetch=async(input,init)=>{const u=typeof input==='string'?input:(input&&input.url)||'';init=init||{};
    if(!u.startsWith('/api/'))return web(input,init);
    let r;try{r=await nCall('request',{url:API+u,method:String(init.method||'GET').toUpperCase(),headers:Object.assign({},init.headers),body:init.body==null?null:String(init.body)})}
    catch(e){throw new TypeError('Network request failed')}
    return new Response([204,205,304].includes(r.status)?null:r.body,{status:r.status,headers:r.headers||{}})};
  /* the web calls IRON already makes, answered by the phone */
  const set=(o,k,v)=>{try{Object.defineProperty(o,k,{value:v,configurable:true,writable:true})}catch(e){/* keep the browser's own */}};
  set(navigator,'vibrate',p=>{nQuiet('haptic',{kind:Array.isArray(p)?'success':p<=20?'light':'medium'});return true});
  const b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=no;r.readAsDataURL(b)});
  set(navigator,'canShare',()=>true);
  set(navigator,'share',async d=>{const files=[];for(const f of(d&&d.files)||[])files.push({name:f.name||'iron',data:await b64(f)});
    const r=await nCall('share',{text:(d&&d.text)||'',url:(d&&d.url)||'',files});if(!r||!r.done)throw new DOMException('cancelled','AbortError')});
  /* "Save" links: pictures go straight to Photos, other files to the phone's share sheet, which can save to Files */
  const blobs=new Map(),mk=URL.createObjectURL.bind(URL),rv=URL.revokeObjectURL.bind(URL);
  URL.createObjectURL=b=>{const u=mk(b);blobs.set(u,b);return u};URL.revokeObjectURL=u=>{blobs.delete(u);rv(u)};
  const saveFile=async(href,name)=>{const d=/^data:[^,]*;base64,(.*)$/.exec(href),b=blobs.get(href);if(!d&&!b)return;
    try{await nCall('share',{files:[{name,data:d?d[1]:await b64(b)}]})}catch(e){if(typeof toast==='function')toast(LA('Couldn’t save the file','تعذّر حفظ الملف'))}};
  let saving=false;
  const savePhoto=async(a,name)=>{if(saving)return;saving=true;const spot=a.closest('.grid2')||a,old=spot.parentNode&&spot.parentNode.querySelector('.photonote');
    try{const d=/^data:[^,]*;base64,(.*)$/.exec(a.href),r=await nCall('photoSave',{name,data:d?d[1]:await b64(blobs.get(a.href))});
      if(old)old.remove();
      if(r&&r.state==='saved'){toast(LA('Saved to Photos','حُفظت في الصور'));return}
      if(!spot.isConnected)return;
      spot.insertAdjacentHTML('afterend',`<div class="note photonote" role="status"><span>${LA('<b>Photos is off for IRON.</b> Turn it on in Settings, or share the image instead.','<b>إذن الصور متوقف لـ IRON.</b> فعّله من الإعدادات، أو شارك الصورة بدلًا من ذلك.')}</span><button class="mini">${LA('Open Settings','فتح الإعدادات')}</button></div>`);
      const n=spot.nextElementSibling;n.querySelector('button').onclick=()=>nQuiet('phoneSettings',{page:'app'});if(n.scrollIntoView)n.scrollIntoView({block:'nearest'})}
    catch(e){toast(LA('Couldn’t save the image','تعذّر حفظ الصورة'))}finally{saving=false}};
  const click=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){if(this.download&&!this.isConnected){saveFile(this.href,this.download);return}return click.call(this)};
  document.addEventListener('click',ev=>{const a=ev.target.closest&&ev.target.closest('a[href]');if(!a)return;
    if(a.hasAttribute('download')){ev.preventDefault();const n=a.getAttribute('download')||'iron';if(/\.(png|jpe?g)$/i.test(n))savePhoto(a,n);else saveFile(a.href,n);return}
    const h=a.getAttribute('href');if(h.startsWith('#'))return;ev.preventDefault();
    nQuiet('open',{url:/^(https?|mailto|tel):/i.test(h)?h:SITE+'/'+h.replace(/^\.?\//,'')})},true);
  const perm=()=>nQuiet('alertsStatus').then(r=>{if(r&&r.state)N_ALERTS=r.state});
  perm();
  /* the phone's sheets follow IRON's theme; the clock and battery turn white on the navy first screen */
  let last='';const theme=()=>{const o=document.getElementById('onb'),bar=o&&!o.classList.contains('hide')&&o.classList.contains('onb-dark')?'light':'auto',mode=document.documentElement.getAttribute('data-theme')||'auto';
    if(last!==mode+bar){last=mode+bar;nQuiet('theme',{mode,bar})}};
  const look=new MutationObserver(theme);look.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  document.addEventListener('DOMContentLoaded',()=>{look.observe(document.getElementById('onb'),{attributes:true,attributeFilter:['class']});theme()});theme();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){perm();nLink()}});
  window.addEventListener('ironlink',()=>nLink());
})();
/* a coach's invite link opened the app: hand it to js/33. Until that script is there the link stays with the phone */
async function nLink(){if(typeof cmTake!=='function'||typeof liveOpen!=='function')return;const r=await nQuiet('takeLink');if(r&&/^trainiron:/.test(r.url||'')){liveOpen(r.url);return}const m=r&&/#coach=[a-f0-9.]+$/.exec(r.url||'');if(m)cmTake(m[0])}
/* turn alerts on: asks the phone once, then remembers its answer */
async function nAlertsOn(ask){if(ask&&N_ALERTS==='prompt'){const r=await nQuiet('alertsAsk');if(r&&r.state)N_ALERTS=r.state}return N_ALERTS==='granted'?{native:1}:null}
/* replace one group of alerts on this phone (timer, reminders or test) */
const nAlertsSet=(group,items)=>nCall('alertsSet',{group,items:items.map(x=>({at:x.at,title:x.title,body:x.body||''}))});
/* sign in to WHOOP or Oura in Apple's sign-in sheet; it returns the address the service sent back */
async function nSignIn(path){try{const r=await nCall('signIn',{url:(window.IRON_API||SITE)+path+(path.includes('?')?'&':'?')+'app=1',scheme:'trainiron'});return new URL(r.url).searchParams}catch(e){return null}}
if(NATIVE)window.addEventListener('load',()=>nLink());
