"use strict";
/* =====================================================================
   SEE THE MOVE WHILE PLANNING
   A coach can check any exercise without leaving what they are doing: in the list of exercises to add, and on each exercise
   already in a session. It is the same demo and how-to text the client gets. Everything opens and closes in place, by
   swapping only its own piece of the page, so the scroll, the ticks and the numbers stay as they are.
   UI.lk = { k: where it is open, play: 1 }   one at a time. k is 'p|<exercise>' in the list and 's|…' in a session.
   ===================================================================== */
/* the client's video: the coach may have put another one on their own phone, and that one never reaches the client */
const lkVid = (id) => YT[id] || null;
/* the list already names the main muscles on the row itself */
const lkMus = (id, row) => { const m = libMus(id), s = m.s.filter((x) => !m.p.includes(x)), n = (l) => l.map((x) => LA(MUSC_NAME[x], LIB_MUS_AR[x])).join(LA(', ', '، ')); return [[LA('Main', 'أساسية'), row ? '' : n(m.p)], [row ? LA('Also works', 'يشغّل أيضًا') : LA('Also', 'مساعدة'), n(s)]].filter((x) => x[1]); };
const lkCue = (id) => cueOf(E[id]) || LA('No how-to yet.', 'لا شرح بعد.');
const lkSrc = (v) => (NATIVE ? `${SITE}/api/player?v=${v}` : `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&playsinline=1&rel=0&modestbranding=1`);
const lkPic = (v) => `<img src="https://i.ytimg.com/vi/${v}/hqdefault.jpg" alt="" loading="lazy" decoding="async">`;
/* live: the tap itself starts the video. A page that is drawn again (a number changed) shows the still picture in the same
   space instead, so nothing jumps and no video starts over by itself */
function lkStage(id, k, live) {
  const v = lkVid(id), t = `${trText(E[id].n)}: ${LA('demo', 'فيديو')}`; if (!v) return `<div class="lkbox none" data-raw>${esc(LA('No video yet.', 'لا يوجد فيديو بعد.'))}</div>`;
  if (live && navigator.onLine === false) return `<div class="lkbox none" data-raw>${esc(LA('You’re offline. The video needs a connection.', 'أنت غير متصل. يحتاج الفيديو إلى اتصال.'))}</div>`;
  return `<div class="lkbox" data-raw>${live ? `<iframe src="${lkSrc(v)}" title="${esc(t)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` : `<button class="lkstill" data-a="lkplay" data-v="${id}" data-k="${esc(k)}" aria-label="${esc(t)}">${lkPic(v)}<i>${IC.play}</i></button>`}</div>`;
}
/* opened: the video, the how-to, the muscles, and a way out to YouTube for a video that refuses to play inside the app */
function lkOpenHTML(id, k, live) {
  const v = lkVid(id);
  return `<div class="lkopen" data-lk="${esc(k)}">${lkStage(id, k, live)}<p class="lkcue">${esc(trText(lkCue(id)))}</p>
  <dl class="lkmus" data-raw>${lkMus(id, k[0] === 'p').map((x) => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>
  <div class="lkfoot" data-raw>${v ? `<a href="https://www.youtube.com/shorts/${v}" target="_blank" rel="noopener">${esc(LA('Open on YouTube', 'افتح على يوتيوب'))}</a>` : ''}${k[0] === 's' ? `<button data-a="lkshut" data-v="${id}" data-k="${esc(k)}">${esc(LA('Close', 'إغلاق'))}</button>` : ''}</div></div>`;
}
/* on an exercise in a session: the picture and the how-to side by side, like on the client's card */
function lkStrip(id, k) {
  if (UI.lk && UI.lk.k === k) return lkOpenHTML(id, k, false); const v = lkVid(id);
  return `<div class="lkstrip" data-lk="${esc(k)}"><button class="lkthumb" data-a="lkplay" data-v="${id}" data-k="${esc(k)}" aria-label="${esc(`${LA('Demo', 'فيديو')}: ${trText(E[id].n)}`)}">${v ? lkPic(v) : ''}<i>${IC.play}</i></button><p class="lkcue">${esc(trText(lkCue(id)))}</p></div>`;
}
/* one row of the list: the name opens the demo, and only the round button adds */
function lkRow(id, on, sub, rep) {
  const k = 'p|' + id, open = !!UI.lk && UI.lk.k === k, n = trText(E[id].n), add = rep ? LA('Use', 'استخدم') : LA('Add', 'أضف');
  return `<div class="bxp lkrow ${on ? 'on' : ''} ${open ? 'open' : ''}" data-v="${id}"><button class="lkname" data-a="lklook" data-v="${id}" aria-expanded="${open}"><em aria-hidden="true">${IC.play}</em><span><b>${esc(E[id].n)}</b><small data-raw>${sub}</small></span></button><button class="lkadd" data-a="bxadd" data-v="${id}" aria-pressed="${on}" aria-label="${esc(add + ' ' + n)}"><i aria-hidden="true">${on ? IC.check : IC.plus}</i></button>${open ? lkOpenHTML(id, k, false) : ''}</div>`;
}
/* keeps what was tapped where it is on screen, when something above it opens or closes */
function lkHold(el, box, f) { const y = el.getBoundingClientRect().top; f(); const d = el.getBoundingClientRect().top - y; if (Math.abs(d) > 1) { if (box) box.scrollTop += d; else window.scrollBy(0, d); } }
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v, k = el.dataset.k; if (!/^lk/.test(a)) return;
  if (a === 'lklook') {
    const row = el.closest('.lkrow'), key = 'p|' + v, was = UI.lk && UI.lk.k === key, panel = document.getElementById('panel');
    lkHold(row, panel, () => { document.querySelectorAll('#bxlist .lkrow.open').forEach((r) => { r.classList.remove('open'); r.querySelector('.lkname').setAttribute('aria-expanded', 'false'); const o = r.querySelector('.lkopen'); if (o) o.remove(); }); });
    UI.lk = was ? null : { k: key }; if (was) return;
    row.classList.add('open'); el.setAttribute('aria-expanded', 'true'); row.insertAdjacentHTML('beforeend', lkOpenHTML(v, key, true));
    /* the whole demo in view, without hiding its own name */
    const foot = document.querySelector('#panel .bxok'), low = (foot ? foot.getBoundingClientRect().top : panel.getBoundingClientRect().bottom) - 8, r = row.getBoundingClientRect(), up = Math.min(r.bottom - low, r.top - panel.getBoundingClientRect().top - 12);
    if (up > 0) panel.scrollBy({ top: up, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } else if (a === 'lkplay' || a === 'lkshut') {
    /* a refresh still waiting after typing goes first, so it can't take the video away a moment later */
    if (BX_T) { clearTimeout(BX_T); BX_T = null; bxDone(); }
    const box = [...document.querySelectorAll('[data-lk]')].find((x) => x.dataset.lk === k); if (!box) return; const shut = a === 'lkshut';
    if (!shut) document.querySelectorAll('[data-lk] iframe').forEach((f) => { const o = f.closest('[data-lk]'); if (o !== box) o.remove(); });
    UI.lk = shut ? null : { k }; box.outerHTML = shut ? lkStrip(v, k) : lkOpenHTML(v, k, true);
  }
});
