"use strict";
/* the picture of a plan being built, in the intro's style: the logo's kettlebell drops, the person's own week stacks up under it,
   then lights up orange. d = blocks per day, Sunday first (0 rest, -n long cardio). Runs before the other scripts, so it uses none of them. */
function planScene(o){
  const L=(o.ar?['ح','ن','ث','ر','خ','ج','س']:['S','M','T','W','T','F','S']),d=(o.d||[]).slice(0,7).map(n=>Math.max(-6,Math.min(6,Math.round(+n)||0)));
  return `<div class="in-glow" aria-hidden="true"></div><div class="pb-in" dir="${o.ar?'rtl':'ltr'}" data-raw>
  <div class="pb-kb" aria-hidden="true"><i class="pb-ring"></i><div class="pb-sw"><svg viewBox="134 0 96 126"><g class="in-kb"><path fill="#fff" fill-rule="evenodd" d="M147.57 46.50C142.43 21.39 150.82 4.30 182 4.3C213.18 4.30 221.57 21.39 216.43 46.50A46 46 0 1 1 147.57 46.50ZM163.6 38.4C156.2 27.3 160.8 18.1 182 18.1C203.2 18.1 207.8 27.3 200.4 38.4C188.4 34.2 175.6 34.2 163.6 38.4Z"/><rect class="pb-band" x="158.5" y="79.8" width="46.9" height="15.6" rx="7.8" fill="#FF6A13"/></g></svg></div></div>
  <div class="pb-week" aria-hidden="true">${planWeek(d,L)}</div>
  <div class="pb-tx" role="status"><span class="pb-m">${o.m||''}</span><b class="disp pb-h">${o.h||''}</b></div></div>`}
function planWeek(d,L){return d.map((n,i)=>`<div class="pb-d${n?'':' off'}" style="--c:${Math.abs(i-3)}"><div class="pb-s">${Array.from({length:Math.abs(n)||1},(_,r)=>`<i class="${n<0?'lg':''}" style="--r:${r}"></i>`).join('')}</div><span>${L[i]}</span></div>`).join('')}
/* A plan was just saved and the app reloaded: play the plan picture in the intro's place.
   Otherwise skip the intro if it already played this session (or in automated browsers, unless ?intro=1). */
(function(){try{const el=document.getElementById("intro"),raw=sessionStorage.getItem("iron-build");
  if(raw){sessionStorage.removeItem("iron-build");const o=JSON.parse(raw);
    o.m=o.ar?'نبني أسبوعك':'Building your week';o.h=o.ar?'يلا <em>نبدأ.</em>':'It’s <em>go time.</em>';
    el.className='intro pb';el.setAttribute('aria-label',o.m);el.innerHTML=planScene(o);el.dataset.t0=performance.now();return}
  if(sessionStorage.getItem("iron-intro")||navigator.webdriver&&!/[?&]intro=1/.test(location.search))el.remove()}catch(e){}})();
