"use strict";
/* =====================================================================
   MOVEMENT VIDEOS FOR A COACH
   The client records or picks a video of one exercise. The phone shrinks it (540p, no sound, no location or other
   details), encrypts it in pieces with the coach link's own key and sends it (/api/coachvideo). The server can't watch it.
   The coach watches it at normal, half or quarter speed and answers with notes at the second they belong to; the notes
   travel in the link's third box ("reply"). Either side can delete a video, or report it. After 30 days it is gone.
   What each phone keeps: L.vids on the client (S.coachLink), c.vr (notes) and c.vs (watched) on the coach.
   ===================================================================== */
const CV_SECS = 60, CV_DAYS = 30, CV_PIECE = 3 * 1024 * 1024, CV_MAX = 20;
const cvAlive = (v) => Date.now() - v.at < CV_DAYS * 864e5;
const cvOn = (x) => !!x && x.video === 'on';
const cvMine = (L) => (L.vids || []).filter(cvAlive);
/* what goes to the coach with the progress update */
const cvList = (L) => cvMine(L).map((v) => ({ id: v.id, ex: v.ex, at: v.at, s: v.s, n: v.n, note: v.note || '', th: v.th || '' }));
const cvOf = (c) => ((c.data && c.data.vids) || []).filter((v) => v && /^[a-f0-9]{24}$/.test(v.id) && cvAlive(v) && !(c.vx || []).includes(v.id));
const cvNew = (c) => cvOf(c).filter((v) => !(c.vs || {})[v.id] && !(c.vr || {})[v.id]);
const cvEx = (v) => (E[v.ex] ? trText(E[v.ex].n) : LA('Movement', 'حركة'));
const cvTime = (s) => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
const cvPic = (v) => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.th || '') ? v.th : '');
async function cvApi(method, L, qs, body) {
  const r = await fetch('/api/coachvideo?id=' + L.id + (qs || ''), { method, headers: { 'Content-Type': 'application/json', 'x-cl-tok': L.tok }, body: body ? JSON.stringify(body) : undefined }), j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'http ' + r.status); e.status = r.status; throw e; } return j;
}

/* ---------- shrinking on the phone ---------- */
const cvType = () => (typeof MediaRecorder === 'undefined' ? '' : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || '');
const cvWait = (el, ok, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('slow')), ms || 15000); el.addEventListener(ok, () => { clearTimeout(t); res(); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); rej(new Error('read')); }, { once: true }); });
async function cvShrink(file, step) {
  const type = cvType(); if (!type || !HTMLCanvasElement.prototype.captureStream) throw new Error('phone');
  const v = document.createElement('video'), url = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await cvWait(v, 'loadeddata');
    if (!isFinite(v.duration)) { v.currentTime = 1e7; await cvWait(v, 'seeked').catch(() => {}); v.currentTime = 0; await cvWait(v, 'seeked'); }
    const secs = Math.min(CV_SECS, isFinite(v.duration) ? v.duration : CV_SECS), k = Math.min(1, 540 / Math.min(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k / 2) * 2, h = Math.round(v.videoHeight * k / 2) * 2; if (!w || !h) throw new Error('read');
    const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = w; cv.height = h; x.drawImage(v, 0, 0, w, h);
    const th = document.createElement('canvas'); let pic = ''; const snap = () => { const r = 180 / Math.max(w, h); th.width = Math.round(w * r); th.height = Math.round(h * r); th.getContext('2d').drawImage(cv, 0, 0, th.width, th.height); pic = th.toDataURL('image/jpeg', 0.6); }; snap();
    const rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 1500000 }), parts = [], end = new Promise((res, rej) => { rec.onstop = res; rec.onerror = () => rej(new Error('phone')); }); rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    rec.start(1000); await v.play(); let snapped = false, last = Date.now(), lt = -1;
    await new Promise((res, rej) => { const f = () => { if (UI.cv && UI.cv.stop) { rej(new Error('stopped')); return; } x.drawImage(v, 0, 0, w, h); if (!snapped && v.currentTime > secs / 3) { snap(); snapped = true; } if (v.currentTime !== lt) { lt = v.currentTime; last = Date.now(); } step(Math.min(1, v.currentTime / secs)); if (v.ended || v.currentTime >= secs) { res(); return; } if (Date.now() - last > 12000) { rej(new Error('paused')); return; } requestAnimationFrame(f); }; f(); }).finally(() => { v.pause(); if (rec.state !== 'inactive') rec.stop(); });
    await end; const b = new Blob(parts, { type: type.split(';')[0] }); if (b.size < 200) throw new Error('phone');
    return { b, th: pic.length < 14000 ? pic : '', s: Math.round(secs * 10) / 10 };
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}

/* ---------- pieces: [12-byte iv][encrypted], bound to the video and to their place in it ---------- */
const cvAad = (vid, i) => TXT.encode('iron-video:' + vid + ':' + i);
async function cvSend(L, b, step) {
  const all = new Uint8Array(await b.arrayBuffer()), kind = b.type === 'video/mp4' ? 1 : 2, buf = new Uint8Array(all.length + 1); buf[0] = kind; buf.set(all, 1);
  const n = Math.ceil(buf.length / CV_PIECE), sizes = Array.from({ length: n }, (_, i) => Math.min(CV_PIECE, buf.length - i * CV_PIECE) + 28), key = await cmKey(L.key), j = await cvApi('POST', L, '', { op: 'start', sizes });
  try {
    for (let i = 0; i < n; i++) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: cvAad(j.vid, i) }, key, buf.subarray(i * CV_PIECE, (i + 1) * CV_PIECE))), out = new Uint8Array(ct.length + 12); out.set(iv); out.set(ct, 12);
      if (UI.cv && UI.cv.stop) throw new Error('stopped');
      const one = async () => { if (j.put) { const r = await fetch(j.put[i], { method: 'PUT', body: out }); if (!r.ok) throw new Error('send'); } else await cvApi('PUT', L, `&vid=${j.vid}&i=${i}`, { d: u82b64(out) }); };
      try { await one(); } catch (e) { if (e.status && e.status < 500 && e.status !== 429) throw e; await new Promise((r) => setTimeout(r, 1500)); await one(); } // one more try on a shaky connection
      step((i + 1) / n);
    }
    await cvApi('POST', L, '', { op: 'done', vid: j.vid });
  } catch (e) { cvApi('DELETE', L, '&vid=' + j.vid).catch(() => {}); throw e; }
  return { id: j.vid, n };
}
async function cvFetch(L, id) {
  const j = await cvApi('GET', L, '&vid=' + id), key = await cmKey(L.key), parts = [];
  for (let i = 0; i < j.n; i++) {
    let u; if (j.get) { const r = await fetch(j.get[i]); if (!r.ok) throw new Error('send'); u = new Uint8Array(await r.arrayBuffer()); } else u = b642u8((await cvApi('GET', L, `&vid=${id}&i=${i}`)).d);
    parts.push(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: cvAad(id, i) }, key, u.subarray(12))));
  }
  const kind = parts[0][0]; parts[0] = parts[0].subarray(1); return new Blob(parts, { type: kind === 1 ? 'video/mp4' : 'video/webm' });
}

/* =========================== CLIENT: SENDING =========================== */
const cvMinor = () => { const a = S.prof && S.prof.ans; return !!(a && inMinor(a)); };
/* the exercises a coach asked to see come first, then the rest of the plan */
function cvChoices() {
  const ask = [], rest = []; Object.values(T).forEach((t) => (t.blocks || []).forEach((b) => b.i.forEach((x) => { const l = x[3] && x[3].v ? ask : rest; if (E[x[0]] && !l.includes(x[0])) l.push(x[0]); })));
  return { ask, rest: rest.filter((x) => !ask.includes(x)).sort((a, b) => E[a].n.localeCompare(E[b].n)) };
}
function cvNewSheet(ex) {
  const L = S.coachLink; if (!L || L.ended) return;
  if (cvMinor()) { toast(LA('Videos are for people 18 and over', 'الفيديوهات لمن هم 18 عامًا فأكثر')); return; }
  if (cvMine(L).length >= CV_MAX) { toast(LA('20 videos are saved. Delete one first', 'لديك 20 فيديو محفوظًا. احذف واحدًا أولًا')); return; }
  UI.cv = Object.assign({ ex: ex || '', note: '' }, UI.cv && UI.cv.file ? {} : UI.cv, ex ? { ex } : {}, { file: null, stop: false, err: (UI.cv && UI.cv.err) || '' });
  if (!L.vok) {
    openSheet(`<h4 class="disp" data-raw>${esc(LA('Show your coach', 'أرِ مدربك'))}</h4><ul class="cxrules" data-raw><li>${esc(LA('Only you and your coach can watch it. It is encrypted on your phone.', 'لا يشاهده إلا أنت ومدربك، فهو يُشفَّر على هاتفك.'))}</li><li>${esc(LA('No sound, and it is deleted after 30 days.', 'بلا صوت، ويُحذف بعد 30 يومًا.'))}</li><li>${esc(LA('Your coach could still save what they see. Send it only to someone you trust.', 'يمكن لمدربك حفظ ما يراه، فأرسله فقط لمن تثق به.'))}</li></ul>
    ${tgl(esc(LA('I’m 18 or older, and only I am in the video', 'عمري 18 عامًا أو أكثر، ولا يظهر في الفيديو غيري')), UI.cv.ok, 'data-a="cvok"')}<button class="cta" data-a="cvagree" ${UI.cv.ok ? '' : 'disabled'} data-raw>${esc(LA('Continue', 'متابعة'))}</button>`); return;
  }
  const q = cvChoices(), opt = (l) => l.map((id) => `<option value="${id}" ${UI.cv.ex === id ? 'selected' : ''}>${esc(trText(E[id].n))}</option>`).join('');
  openSheet(`<h4 class="disp" data-raw>${esc(LA('Show your coach', 'أرِ مدربك'))}</h4>${UI.cv.err ? `<div class="note u-tc-bad" data-raw>${esc(UI.cv.err)}</div>` : ''}
  <select data-in="cvex" aria-label="${esc(LA('Exercise', 'التمرين'))}" data-raw>${q.ask.length ? `<optgroup label="${esc(LA('Your coach asked for', 'طلبها مدربك'))}">${opt(q.ask)}</optgroup><optgroup label="${esc(LA('In your plan', 'في خطتك'))}">${opt(q.rest)}</optgroup>` : opt(q.rest)}<option value="other" ${UI.cv.ex === 'other' ? 'selected' : ''}>${esc(LA('Something else', 'شيء آخر'))}</option></select>
  <textarea class="u-mt-12" data-in="cvnote" rows="2" maxlength="240" placeholder="${esc(LA('Anything to look at?', 'ما الذي تريد أن ينظر إليه؟'))}" aria-label="${esc(LA('Note for your coach', 'ملاحظة لمدربك'))}">${esc(UI.cv.note)}</textarea>
  <div class="btnrow even"><button class="cta" data-a="cvrec">${IC.cam}<span data-raw>${esc(LA('Record', 'سجّل'))}</span></button><button class="cta ghost" data-a="cvpick" data-raw>${esc(LA('Choose', 'اختر'))}</button></div><p class="muted u-fs-13 u-ta-center u-m-8-0-0" data-raw>${esc(LA('Up to 60 seconds', 'حتى 60 ثانية'))}</p>`);
}
function cvAsk(rec) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/*'; if (rec) i.setAttribute('capture', 'environment'); i.className = 'hide'; document.body.append(i); i.addEventListener('change', () => { const f = i.files && i.files[0]; i.remove(); if (f) cvGo(f); }); i.addEventListener('cancel', () => i.remove()); i.click(); }
function cvProgSheet() {
  openSheet(`<div class="cxprog" data-raw><div id="cvring">${ring(0, 'var(--upper)', 132, 12, '0%')}</div><h4 class="disp" id="cvstep">${esc(LA('Getting it ready', 'جارٍ التجهيز'))}</h4><p class="muted u-fs-14">${esc(LA('Keep IRON open', 'أبقِ IRON مفتوحًا'))}</p><button class="cta ghost" data-a="cvstop">${esc(LA('Cancel', 'إلغاء'))}</button></div>`);
}
function cvStep(p, sending) { const r = document.getElementById('cvring'), t = document.getElementById('cvstep'); if (!r) { if (UI.cv) UI.cv.stop = true; return; } r.innerHTML = ring(p, sending ? 'var(--ok)' : 'var(--upper)', 132, 12, Math.round(p * 100) + '%'); if (sending) t.textContent = LA('Sending', 'جارٍ الإرسال'); }
const CV_ERR = () => ({ phone: LA('This phone can’t prepare videos. Update it and try again.', 'لا يستطيع هذا الهاتف تجهيز الفيديو. حدّثه وحاول مجددًا.'), read: LA('This video couldn’t be opened. Try another one.', 'تعذر فتح هذا الفيديو. جرّب غيره.'), slow: LA('This video couldn’t be opened. Try another one.', 'تعذر فتح هذا الفيديو. جرّب غيره.'), paused: LA('It stopped because IRON was closed. Try again.', 'توقف لأن IRON أُغلق. حاول مجددًا.'), full: LA('20 videos are saved. Delete one first.', 'لديك 20 فيديو محفوظًا. احذف واحدًا أولًا.'), month: LA('Videos are full for this month. Try again next month.', 'اكتملت سعة الفيديو لهذا الشهر. حاول الشهر القادم.'), too_large: LA('This video is too big. Try a shorter one.', 'هذا الفيديو كبير جدًا. جرّب مقطعًا أقصر.') });
async function cvGo(file) {
  const L = S.coachLink, st = UI.cv; if (!L || !st) return; const sel = document.querySelector('[data-in="cvex"]'); if (sel) st.ex = sel.value; st.stop = false; st.err = ''; cvProgSheet();
  try {
    const r = await cvShrink(file, (p) => cvStep(p)); cvStep(0, true);
    const o = await cvSend(L, r.b, (p) => cvStep(p, true));
    L.vids = [{ id: o.id, n: o.n, ex: st.ex, note: st.note.trim(), at: Date.now(), s: r.s, th: r.th }, ...cvMine(L)].slice(0, CV_MAX); save(); UI.cv = null; closeSheet(); if (UI.tab === 'train' || UI.tab === 'coaching') rerender();
    try { await cmPush(true); toast(LA('Sent to your coach', 'أُرسل إلى مدربك')); } catch (e) { toast(LA('Saved. Your coach sees it when you’re back online', 'حُفظ، وسيراه مدربك عند عودة الاتصال')); L.lastPush = 0; }
  } catch (e) { if (st.stop || e.message === 'stopped') { UI.cv = null; closeSheet(); return; } st.err = CV_ERR()[e.message] || LA('Couldn’t send it. Check your connection.', 'تعذر الإرسال. تحقق من الاتصال.'); cvNewSheet(); }
}
/* on the exercise card: only where the coach asked to see it */
function cvAskBtn(d, it) {
  const L = S.coachLink; if (!L || L.ended || !cvOn(L) || !it.rx.co || !it.rx.co.v || cvMinor()) return '';
  const v = cvMine(L).find((x) => x.ex === it.ex && ds(new Date(x.at)) === todayS());
  return v ? `<button class="cxask done" data-a="cvsee" data-v="${v.id}" data-raw>${IC.check}<span>${esc(LA('Video sent', 'أُرسل الفيديو'))}</span></button>` : `<button class="cxask" data-a="cvnew" data-v="${it.ex}" data-raw>${IC.cam}<span>${esc(LA('Your coach wants to see this', 'يريد مدربك رؤية هذا'))}</span></button>`;
}
const cvTile = (v, a, id, tag, hot) => `<button class="cxvid" data-a="${a}" data-v="${id}" data-raw aria-label="${esc(cvEx(v) + ', ' + trText(short(ds(new Date(v.at)))))}">${cvPic(v) ? `<img src="${cvPic(v)}" alt="">` : `<i>${IC.play}</i>`}<em>${cvTime(v.s || 0)}</em><b>${esc(cvEx(v))}</b><small class="${hot ? 'hot' : ''}">${esc(tag)}</small></button>`;
function cvMineCard(L) {
  const l = cvMine(L); if (!cvOn(L) && !l.length) return '';
  return `<div class="card"><h4 class="disp" data-raw>${esc(LA('Videos', 'الفيديوهات'))}</h4>${l.length ? `<div class="cxvids">${l.map((v) => cvTile(v, 'cvsee', v.id, v.r ? (v.seen ? LA('Answered', 'تم الرد') : LA('New answer', 'رد جديد')) : LA('Sent ', 'أُرسل ') + cmAgo(v.at), v.r && !v.seen)).join('')}</div>` : ''}${cvOn(L) && !cvMinor() ? `<button class="cta ${l.length ? 'ghost' : ''}" data-a="cvnew">${IC.cam}<span data-raw>${esc(LA('Send a video', 'أرسل فيديو'))}</span></button>` : ''}</div>`;
}
/* the coach's notes came in */
function cvTakeReplies(L, r) {
  ((r && r.v) || []).slice(0, 60).forEach((x) => { const v = (L.vids || []).find((q) => q.id === x.id); if (!v) return; if (x.x) { v.gone = 1; return; } if (v.r && v.r.at >= x.at) return;
    v.r = { at: +x.at || Date.now(), ok: x.ok ? 1 : 0, n: (Array.isArray(x.n) ? x.n : []).slice(0, 20).map((q) => [Math.max(0, +q[0] || 0), String(q[1] || '').slice(0, 300)]).filter((q) => q[1]) }; delete v.seen; });
  L.vids = (L.vids || []).filter((v) => !v.gone);
}
function cvHomeCard() {
  const L = S.coachLink, v = L && !L.ended && cvMine(L).find((x) => x.r && !x.seen); if (!v) return '';
  return `<section class="card cmcard" aria-label="${esc(LA('Coach', 'المدرب'))}"><h3 class="disp" data-raw>${esc(LA(`Your coach answered: ${cvEx(v)}`, `رد مدربك: ${cvEx(v)}`))}</h3><button class="cta u-m-0" data-a="cvsee" data-v="${v.id}" data-raw>${esc(LA('See the notes', 'اعرض الملاحظات'))}</button></section>`;
}

/* =========================== COACH: WATCHING AND ANSWERING =========================== */
function cvCoachCard(c) {
  const l = cvOf(c); if (!l.length) return ''; const nw = cvNew(c).map((v) => v.id);
  return `<div class="card"><h4 class="disp" data-raw>${esc(LA('Videos', 'الفيديوهات'))}</h4><div class="cxvids">${l.map((v) => cvTile(v, 'cvopen', c.id + '|' + v.id, nw.includes(v.id) ? LA('New', 'جديد') : (c.vr || {})[v.id] ? LA('Answered', 'تم الرد') : LA('Watched', 'شوهد'), nw.includes(v.id))).join('')}</div></div>`;
}
let CV_URL = '';
const cvDropUrl = () => { if (CV_URL) { URL.revokeObjectURL(CV_URL); CV_URL = ''; } };
function cvSheet() {
  const p = UI.cvp, v = p.v, co = p.side === 'coach', done = p.notes.length || p.ok;
  const list = p.notes.map((q, i) => `<div class="cxline"><button class="cxnote" data-a="cvseek" data-v="${q[0]}"><em class="num">${cvTime(q[0])}</em><span>${esc(q[1])}</span></button>${co ? `<button class="mini" data-a="cvndel" data-v="${i}" aria-label="${esc(LA('Remove', 'احذف'))}">✕</button>` : ''}</div>`).join('');
  const body = `<div class="cxplay" id="cvbox">${CV_URL ? '' : `<div class="cxload">${p.err ? `<b>${esc(p.err)}</b>` : `<i></i>`}</div>`}</div>`;
  openSheet(`<div data-raw><h4 class="disp">${esc(cvEx(v))}</h4><p class="muted u-fs-13 u-m-0-0-8">${esc(trText(short(ds(new Date(v.at)))))} · ${cvTime(v.s || 0)}</p>${body}
  <div class="cxseg cxspeed">${[[1, '1×'], [0.5, '½×'], [0.25, '¼×']].map(([s, l]) => `<button class="${p.sp === s ? 'on' : ''}" aria-pressed="${p.sp === s}" data-a="cvspeed" data-v="${s}">${l}</button>`).join('')}</div>
  ${v.note ? `<div class="note">${esc(v.note)}</div>` : ''}${!co && p.ok ? `<div class="cxgood">${IC.check}<b>${esc(LA('Looks good', 'أداء جيد'))}</b></div>` : ''}${list}
  ${co ? `<div class="cxadd"><input type="text" id="cvnt" maxlength="300" autocomplete="off" placeholder="${esc(LA('Pause and add a note', 'أوقف الفيديو وأضف ملاحظة'))}" aria-label="${esc(LA('Note', 'ملاحظة'))}"><button class="mini" data-a="cvnadd" aria-label="${esc(LA('Add note', 'أضف ملاحظة'))}">${IC.plus}</button></div>${tgl(esc(LA('Looks good', 'أداء جيد')), p.ok, 'data-a="cvgood"')}<button class="cta" data-a="cvreply" ${done ? '' : 'disabled'}>${esc(LA('Send answer', 'أرسل الرد'))}</button>` : `${p.notes.length || p.ok ? '' : `<p class="muted u-fs-14 u-ta-center">${esc(LA('No answer yet', 'لا رد بعد'))}</p>`}`}
  <div class="btnrow even"><button class="cta ghost" data-a="cvreport">${esc(LA('Report', 'أبلغ'))}</button><button class="cta ghost u-tc-bad" data-a="cvdel">${esc(LA('Delete', 'احذف'))}</button></div></div>`);
  cvMount();
}
/* the player itself is kept while notes are added, so the video doesn't start over */
function cvMount() { const p = UI.cvp, box = document.getElementById('cvbox'); if (!box || !CV_URL) return; if (!p.el) { const v = p.el = document.createElement('video'); v.controls = true; v.playsInline = true; v.muted = true; v.loop = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); if (cvPic(p.v)) v.poster = cvPic(p.v); v.src = CV_URL; v.addEventListener('error', () => { p.err = LA('This phone can’t play it. Try another phone or browser.', 'لا يستطيع هذا الهاتف تشغيله. جرّب هاتفًا أو متصفحًا آخر.'); p.el = null; cvDropUrl(); if (UI.cvp === p && document.getElementById('cvbox')) cvSheet(); }); } p.el.playbackRate = p.sp; box.replaceChildren(p.el); }
async function cvOpen(side, L, v) {
  cvDropUrl(); const r = side === 'coach' ? (L.vr || {})[v.id] : v.r, p = UI.cvp = { side, L, v, sp: 1, notes: clone((r && r.n) || []), ok: r && r.ok ? 1 : 0 }; cvSheet();
  if (side === 'coach') { L.vs = L.vs || {}; L.vs[v.id] = 1; } else if (v.r) v.seen = 1; save();
  try { const b = await cvFetch(L, v.id); if (UI.cvp !== p) return; CV_URL = URL.createObjectURL(b); }
  catch (e) { if (UI.cvp !== p) return; p.err = e.status === 404 ? LA('This video was deleted', 'حُذف هذا الفيديو') : LA('Couldn’t load it. Check your connection', 'تعذر التحميل. تحقق من الاتصال'); }
  if (document.getElementById('cvbox')) { if (p.err) cvSheet(); else cvMount(); } else cvDropUrl();
}
async function cvSendReplies(c) {
  const alive = new Set(((c.data && c.data.vids) || []).map((v) => v.id)); c.vr = c.vr || {}; Object.keys(c.vr).forEach((k) => { if (!alive.has(k)) delete c.vr[k]; });
  const v = Object.keys(c.vr).map((id) => Object.assign({ id }, c.vr[id])).concat((c.vx || []).filter((id) => alive.has(id)).map((id) => ({ id, x: 1 })));
  await cmApi('PUT', 'id=' + c.id + '&box=reply', c.tok, { enc: await sealState({ v }, await cmKey(c.key)) });
}
/* deletes the stored video, and takes it off both phones */
async function cvRemove(p) {
  await cvApi('DELETE', p.L, '&vid=' + p.v.id).catch((e) => { if (e.status !== 404) throw e; });
  if (p.side === 'coach') { p.L.vx = [...(p.L.vx || []).slice(-40), p.v.id]; if (p.L.vr) delete p.L.vr[p.v.id]; save(); await cvSendReplies(p.L).catch(() => {}); } else { p.L.vids = (p.L.vids || []).filter((x) => x.id !== p.v.id); save(); cmPush(true).catch(() => {}); }
  UI.cvp = null; cvDropUrl(); closeSheet(); rerender();
}
function cvReportSheet() {
  openSheet(`<div data-raw><h4 class="disp">${esc(LA('Report this video', 'أبلغ عن هذا الفيديو'))}</h4><p class="muted u-fs-14 u-m-0-0-8">${esc(LA('IRON can’t watch it, so tell us what is wrong. Reporting deletes the video for both of you.', 'لا يستطيع IRON مشاهدته، فأخبرنا بالمشكلة. الإبلاغ يحذف الفيديو لكما معًا.'))}</p><textarea id="cvwhy" rows="3" maxlength="600" aria-label="${esc(LA('What is wrong?', 'ما المشكلة؟'))}" placeholder="${esc(LA('What is wrong?', 'ما المشكلة؟'))}"></textarea>
  <button class="cta" data-a="cvrepgo">${esc(LA('Report and delete', 'أبلغ واحذف'))}</button><button class="cta ghost" data-a="close">${esc(LA('Cancel', 'إلغاء'))}</button><p class="muted u-fs-13 u-m-8-0-0">${esc(UI.cvp.side === 'coach' ? LA('To block this person, remove them as a client.', 'لحظر هذا الشخص، احذفه من عملائك.') : LA('To block this person, leave your coach.', 'لحظر هذا الشخص، غادر مدربك.'))}</p></div>`);
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v, p = UI.cvp; if (!/^cv/.test(a)) return;
  if (a === 'cvnew') cvNewSheet(v); else if (a === 'cvok') { UI.cv.ok = UI.cv.ok ? 0 : 1; cvNewSheet(); } else if (a === 'cvagree') { S.coachLink.vok = Date.now(); save(); cvNewSheet(); }
  else if (a === 'cvrec') cvAsk(true); else if (a === 'cvpick') cvAsk(false); else if (a === 'cvstop') { if (UI.cv) UI.cv.stop = true; closeSheet(); }
  else if (a === 'cvsee') { const x = S.coachLink && (S.coachLink.vids || []).find((q) => q.id === v); if (x) cvOpen('client', S.coachLink, x); }
  else if (a === 'cvopen') { const [cid, id] = v.split('|'), c = cmById(cid), x = c && cvOf(c).find((q) => q.id === id); if (x) cvOpen('coach', c, x); }
  if (!p) return;
  if (a === 'cvspeed') { p.sp = +v; if (p.el) p.el.playbackRate = p.sp; el.parentNode.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); }
  else if (a === 'cvseek') { if (p.el) { p.el.pause(); p.el.currentTime = +v; document.getElementById('panel').scrollTop = 0; } }
  else if (a === 'cvnadd') { const i = document.getElementById('cvnt'), t = i.value.trim(); if (!t || p.notes.length >= 20) return; p.notes.push([Math.round((p.el ? p.el.currentTime : 0) * 10) / 10, t]); p.notes.sort((x, y) => x[0] - y[0]); const on = p.el && !p.el.paused; cvSheet(); if (on) p.el.play().catch(() => {}); }
  else if (a === 'cvndel') { p.notes.splice(+v, 1); cvSheet(); } else if (a === 'cvgood') { p.ok = p.ok ? 0 : 1; cvSheet(); }
  else if (a === 'cvreply') { const c = p.L; el.disabled = true; const old = (c.vr || {})[p.v.id]; c.vr = c.vr || {}; c.vr[p.v.id] = { at: Date.now(), n: p.notes, ok: p.ok }; cvSendReplies(c).then(() => { save(); UI.cvp = null; cvDropUrl(); closeSheet(); cpDraw(); toast(LA('Answer sent', 'أُرسل الرد')); }).catch(() => { if (old) c.vr[p.v.id] = old; else delete c.vr[p.v.id]; el.disabled = false; toast(LA('Couldn’t send. Check your connection', 'تعذر الإرسال. تحقق من الاتصال')); }); }
  else if (a === 'cvdel') { if (!confirm(LA('Delete this video for both of you?', 'حذف هذا الفيديو لكما معًا؟'))) return; el.disabled = true; cvRemove(p).then(() => toast(LA('Video deleted', 'حُذف الفيديو'))).catch(() => { el.disabled = false; toast(LA('Couldn’t delete. Check your connection', 'تعذر الحذف. تحقق من الاتصال')); }); }
  else if (a === 'cvreport') { if (p.el) p.el.pause(); cvReportSheet(); }
  else if (a === 'cvrepgo') { const t = (document.getElementById('cvwhy').value || '').trim(); el.disabled = true; fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'problem', text: `Coach video reported by the ${p.side} (link ${p.L.id.slice(0, 8)}, video ${p.v.id.slice(0, 8)}): ${t || 'no reason given'}`, tab: 'coaching', v: typeof SW_VERSION !== 'undefined' ? SW_VERSION : '', ua: navigator.userAgent }) }).then((r) => { if (!r.ok) throw new Error('send'); return cvRemove(p); }).then(() => toast(LA('Reported and deleted', 'أُبلغ عنه وحُذف'))).catch(() => { el.disabled = false; toast(LA('Couldn’t report. Check your connection', 'تعذر الإبلاغ. تحقق من الاتصال')); }); }
});
document.addEventListener('input', (ev) => { const k = ev.target.dataset && ev.target.dataset.in; if (!UI.cv) return; if (k === 'cvnote') UI.cv.note = ev.target.value; else if (k === 'cvex') UI.cv.ex = ev.target.value; });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'cvnt') { ev.preventDefault(); const b = document.querySelector('[data-a="cvnadd"]'); if (b) b.click(); } });
