"use strict";
/* =====================================================================
   MOVEMENT VIDEOS FOR A COACH
   The client records or picks a video of one exercise. The phone shrinks it (540p, no sound, no location or other
   details), encrypts it in pieces with the coach link's own key and sends it (/api/coachvideo). The server can't watch it.
   The coach watches it at normal, half or quarter speed and answers with notes at the second they belong to; the notes
   travel in the link's third box ("reply"). Either side can delete a video, or report it. After 30 days it is gone.
   What each phone keeps: L.vids on the client (S.coachLink), c.vr (notes) and c.vs (watched) on the coach.
   ===================================================================== */
const CV_SECS = 60, CV_DAYS = 30, CV_PIECE = 3 * 1024 * 1024, CV_MAX = 150, CV_PICS = 12; // about a month of one video per move
const cvAlive = (v) => Date.now() - v.at < CV_DAYS * 864e5;
const cvOn = (x) => !!x && x.video === 'on' && (!NATIVE || NAPP.videos);
const cvMine = (L) => (L.vids || []).filter(cvAlive);
/* the still pictures are the heavy part of an update, so only the newest carry one */
const cvPics = (l, skip) => { l.forEach((v, i) => { if (v.th && (i >= CV_PICS || (skip && i > 2 && skip(v)))) delete v.th; }); return l; };
/* what goes to the coach with the progress update */
const cvList = (L) => cvMine(L).map((v) => ({ id: v.id, ex: v.ex, at: v.at, s: v.s, n: v.n, note: v.note || '', th: v.th || '' }));
const cvOf = (c) => ((c.data && c.data.vids) || []).filter((v) => v && /^[a-f0-9]{24}$/.test(v.id) && cvAlive(v) && !(c.vx || []).includes(v.id));
const cvNew = (c) => cvOf(c).filter((v) => !(c.vs || {})[v.id] && !(c.vr || {})[v.id]);
const cvEx = (v) => (E[v.ex] ? trText(E[v.ex].n) : LA('Movement', 'حركة'));
const cvTime = (s) => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
const cvPic = (v) => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.th || '') ? v.th : '');
async function cvApi(method, L, qs, body) {
  const me = typeof acct === 'function' && acct(), h = { 'Content-Type': 'application/json', 'x-cl-tok': L.tok }; if (me && me.token) h['x-iron-session'] = me.token;
  const r = await fetch('/api/coachvideo?id=' + L.id + (qs || ''), { method, headers: h, body: body ? JSON.stringify(body) : undefined }), j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'http ' + r.status); e.status = r.status; throw e; } return j;
}

/* ---------- shrinking on the phone ---------- */
const cvType = () => (typeof MediaRecorder === 'undefined' ? '' : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || '');
const cvWait = (el, ok, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('slow')), ms || 120000); el.addEventListener(ok, () => { clearTimeout(t); res(); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); rej(new Error('read')); }, { once: true }); });
async function cvShrink(file, step, stop) {
  const type = cvType(); if (!type || !HTMLCanvasElement.prototype.captureStream) throw new Error('phone');
  const v = document.createElement('video'), url = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await cvWait(v, 'loadeddata');
    if (!isFinite(v.duration)) { v.currentTime = 1e7; await cvWait(v, 'seeked').catch(() => {}); v.currentTime = 0; await cvWait(v, 'seeked'); }
    const secs = Math.min(CV_SECS, isFinite(v.duration) ? v.duration : CV_SECS), k = Math.min(1, 540 / Math.min(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k / 2) * 2, h = Math.round(v.videoHeight * k / 2) * 2; if (!w || !h) throw new Error('read');
    const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = w; cv.height = h; x.drawImage(v, 0, 0, w, h);
    const th = document.createElement('canvas'); let pic = ''; const snap = () => { const r = 150 / Math.max(w, h); th.width = Math.round(w * r); th.height = Math.round(h * r); th.getContext('2d').drawImage(cv, 0, 0, th.width, th.height); pic = th.toDataURL('image/jpeg', 0.5); }; snap();
    const rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 1500000 }), parts = [], end = new Promise((res, rej) => { rec.onstop = res; rec.onerror = () => rej(new Error('phone')); }); rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    rec.start(1000); await v.play(); let snapped = false, last = Date.now(), lt = -1;
    await new Promise((res, rej) => { const f = () => { if (stop && stop()) { rej(new Error('stopped')); return; } x.drawImage(v, 0, 0, w, h); if (!snapped && v.currentTime > secs / 3) { snap(); snapped = true; } if (v.currentTime !== lt) { lt = v.currentTime; last = Date.now(); } step(Math.min(1, v.currentTime / secs)); if (v.ended || v.currentTime >= secs) { res(); return; } if (Date.now() - last > 12000) { rej(new Error('paused')); return; } requestAnimationFrame(f); }; f(); }).finally(() => { v.pause(); if (rec.state !== 'inactive') rec.stop(); });
    await end; const b = new Blob(parts, { type: type.split(';')[0] }); if (b.size < 200) throw new Error('phone');
    return { b, th: pic.length < 9000 ? pic : '', s: Math.round(secs * 10) / 10 };
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}

/* ---------- pieces: [12-byte iv][encrypted], bound to the video and to their place in it ---------- */
const cvAad = (vid, i) => TXT.encode('iron-video:' + vid + ':' + i);
async function cvSend(L, b, step, stop) {
  const all = new Uint8Array(await b.arrayBuffer()), kind = b.type === 'video/mp4' ? 1 : 2, buf = new Uint8Array(all.length + 1); buf[0] = kind; buf.set(all, 1);
  const n = Math.ceil(buf.length / CV_PIECE), sizes = Array.from({ length: n }, (_, i) => Math.min(CV_PIECE, buf.length - i * CV_PIECE) + 28), key = await cmKey(L.key), j = await cvApi('POST', L, '', { op: 'start', sizes });
  try {
    for (let i = 0; i < n; i++) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: cvAad(j.vid, i) }, key, buf.subarray(i * CV_PIECE, (i + 1) * CV_PIECE))), out = new Uint8Array(ct.length + 12); out.set(iv); out.set(ct, 12);
      if (stop && stop()) throw new Error('stopped');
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
  if (cvMine(L).length + CVQ.l.length >= CV_MAX) { toast(LA('Storage for your videos is full. Delete some first', 'مساحة فيديوهاتك ممتلئة. احذف بعضها أولًا')); return; }
  UI.cv = Object.assign({ ex: ex || '', note: '' }, UI.cv, ex ? { ex } : {});
  if (!L.vok) {
    openSheet(`<h4 class="disp" data-raw>${esc(LA('Show your coach', 'أرِ مدربك'))}</h4><ul class="cxrules" data-raw><li>${esc(LA('Only you and your coach can watch it. It is encrypted on your phone.', 'لا يشاهده إلا أنت ومدربك، فهو يُشفَّر على هاتفك.'))}</li><li>${esc(LA('No sound, and it is deleted after 30 days.', 'بلا صوت، ويُحذف بعد 30 يومًا.'))}</li><li>${esc(LA('Your coach could still save what they see. Send it only to someone you trust.', 'يمكن لمدربك حفظ ما يراه، فأرسله فقط لمن تثق به.'))}</li></ul>
    ${tgl(esc(LA('I’m 18 or older, and only I am in the video', 'عمري 18 عامًا أو أكثر، ولا يظهر في الفيديو غيري')), UI.cv.ok, 'data-a="cvok"')}<button class="cta" data-a="cvagree" ${UI.cv.ok ? '' : 'disabled'} data-raw>${esc(LA('Continue', 'متابعة'))}</button>`); return;
  }
  const q = cvChoices(), opt = (l) => l.map((id) => `<option value="${id}" ${UI.cv.ex === id ? 'selected' : ''}>${esc(trText(E[id].n))}</option>`).join('');
  openSheet(`<h4 class="disp" data-raw>${esc(LA('Show your coach', 'أرِ مدربك'))}</h4>
  <select data-in="cvex" aria-label="${esc(LA('Exercise', 'التمرين'))}" data-raw>${q.ask.length ? `<optgroup label="${esc(LA('Your coach asked for', 'طلبها مدربك'))}">${opt(q.ask)}</optgroup><optgroup label="${esc(LA('In your plan', 'في خطتك'))}">${opt(q.rest)}</optgroup>` : opt(q.rest)}<option value="other" ${UI.cv.ex === 'other' ? 'selected' : ''}>${esc(LA('Something else', 'شيء آخر'))}</option></select>
  <textarea class="u-mt-12" data-in="cvnote" rows="2" maxlength="240" placeholder="${esc(LA('Anything to look at?', 'ما الذي تريد أن ينظر إليه؟'))}" aria-label="${esc(LA('Note for your coach', 'ملاحظة لمدربك'))}">${esc(UI.cv.note)}</textarea>
  <div class="btnrow even"><button class="cta" data-a="cvrec">${IC.cam}<span data-raw>${esc(LA('Record', 'سجّل'))}</span></button><button class="cta ghost" data-a="cvpick" data-raw>${esc(LA('Choose', 'اختر'))}</button></div><p class="muted u-fs-13 u-ta-center u-m-8-0-0" data-raw>${esc(LA('Up to 60 seconds', 'حتى 60 ثانية'))}</p>`);
}
function cvAsk(rec) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/*'; if (rec) i.setAttribute('capture', 'environment'); i.className = 'hide'; document.body.append(i); i.addEventListener('change', () => { const f = i.files && i.files[0]; i.remove(); if (f) cvGo(f); }); i.addEventListener('cancel', () => i.remove()); i.click(); }
const CV_ERR = () => ({ locked: LA('Sending videos isn’t available right now.', 'إرسال الفيديوهات غير متاح الآن.'), phone: LA('This phone can’t prepare videos. Update it and try again.', 'لا يستطيع هذا الهاتف تجهيز الفيديو. حدّثه وحاول مجددًا.'), read: LA('This video couldn’t be opened. Try another one.', 'تعذر فتح هذا الفيديو. جرّب غيره.'), slow: LA('This video couldn’t be opened. Try another one.', 'تعذر فتح هذا الفيديو. جرّب غيره.'), paused: LA('It stopped because IRON was closed. Try again.', 'توقف لأن IRON أُغلق. حاول مجددًا.'), full: LA('Storage for your videos is full. Delete some first.', 'مساحة فيديوهاتك ممتلئة. احذف بعضها أولًا.'), month: LA('Videos are full for this month. Try again next month.', 'اكتملت سعة الفيديو لهذا الشهر. حاول الشهر القادم.'), too_large: LA('This video is too big. Try a shorter one.', 'هذا الفيديو كبير جدًا. جرّب مقطعًا أقصر.') });
/* ---------- the waiting line: the client carries on training while videos are made ready and sent, one at a time.
   A copy waits in the phone's own storage, so closing IRON halfway doesn't lose a recording ---------- */
const CVQ = { l: [], busy: 0, boot: 0 };
const cvDb = (f) => new Promise((res) => { setTimeout(() => res(null), 5000); try { const o = indexedDB.open('iron-videos', 1); o.onupgradeneeded = () => o.result.createObjectStore('q'); o.onerror = () => res(null); o.onsuccess = () => { const db = o.result; try { const t = db.transaction('q', 'readwrite'), r = f(t.objectStore('q')); t.oncomplete = () => { res(r && r.result); db.close(); }; t.onabort = t.onerror = () => { res(null); db.close(); }; } catch (e) { res(null); db.close(); } }; } catch (e) { res(null); } });
const cvKeep = (q) => cvDb((o) => o.put({ k: q.k, link: q.link, f: q.f, ex: q.ex, note: q.note, at: q.at }, q.k));
const cvForget = (q) => { CVQ.l = CVQ.l.filter((x) => x !== q); return cvDb((o) => o.delete(q.k)); };
function cvClear() { CVQ.l.forEach((q) => { q.stop = 1; }); CVQ.l = []; cvPill(); return cvDb((o) => o.clear()); }
async function cvResume() {
  if (CVQ.boot) return; CVQ.boot = 1; if (typeof indexedDB === 'undefined') return; const L = S.coachLink; if (!L || L.ended) { if (L) cvClear(); return; }
  const all = (await cvDb((o) => o.getAll())) || []; all.sort((a, b) => a.at - b.at).forEach((q) => { if (q.link !== L.id || !q.f || !cvAlive(q)) cvDb((o) => o.delete(q.k)); else if (!CVQ.l.some((x) => x.k === q.k)) CVQ.l.push(Object.assign(q, { st: 'wait', p: 0, n: 0 })); }); cvRun();
}
function cvGo(file) {
  const L = S.coachLink, st = UI.cv; if (!L || !st) return; const sel = document.querySelector('[data-in="cvex"]'); if (sel) st.ex = sel.value;
  const q = { k: 'q' + Date.now() + Math.random().toString(36).slice(2, 6), link: L.id, f: file, ex: st.ex || 'other', note: (st.note || '').trim(), at: Date.now(), st: 'wait', p: 0, n: 0 };
  CVQ.l.push(q); cvKeep(q); UI.cv = null; closeSheet(); if (UI.tab === 'train' || UI.tab === 'coaching') rerender(); if (UI.fx) drawFocus(); toast(LA('Sending. Carry on, and keep IRON open', 'جارٍ الإرسال. تابع وأبقِ IRON مفتوحًا')); cvRun();
}
async function cvRun() {
  const L = S.coachLink; if (CVQ.busy) return; if (CVQ.l.length && (!L || L.ended)) { cvClear(); return; } const q = CVQ.l.find((x) => x.st === 'wait'); cvPill(); if (!q) return; CVQ.busy = 1; const stop = () => !!q.stop || S.coachLink !== L, at = (st, p) => { q.st = st; q.p = p; cvPill(); };
  try {
    if (!q.r) q.r = await cvShrink(q.f, (p) => at('prep', p), stop); at('send', 0);
    const o = await cvSend(L, q.r.b, (p) => at('send', p), stop);
    L.vids = cvPics([{ id: o.id, n: o.n, ex: q.ex, note: q.note, at: q.at, s: q.r.s, th: q.r.th }, ...cvMine(L)].sort((a, b) => b.at - a.at).slice(0, CV_MAX)); delete L.vfull; L.lastPush = 0; save(); await cvForget(q);
    if (!CVQ.l.some((x) => x.st === 'wait')) { try { await cmPush(true); toast(LA('Sent to your coach', 'أُرسل إلى مدربك')); } catch (e) { L.lastPush = 0; toast(LA('Saved. Your coach sees it when you’re back online', 'حُفظ، وسيراه مدربك عند عودة الاتصال')); } }
    if (UI.fx) drawFocus(); else if (UI.tab === 'coaching') cpSoft(); else if (UI.tab === 'train' && document.getElementById('sheet').classList.contains('hide') && !fxTyping()) rerender();
  } catch (e) {
    const m = e.message; if (stop() || m === 'stopped') await cvForget(q);
    /* the camera or another app was in front, or the connection dropped: it goes again by itself */
    else if ((m === 'paused' || m === 'slow' || !CV_ERR()[m]) && ++q.n < 4) { q.st = 'wait'; q.p = 0; await new Promise((r) => setTimeout(r, m === 'paused' ? 500 : 3000 * q.n)); }
    else { q.st = 'err'; q.err = CV_ERR()[m] || LA('Couldn’t send it. Check your connection.', 'تعذر الإرسال. تحقق من الاتصال.'); if (m === 'locked') { L.video = 'off'; save(); } if (m === 'month') { L.vfull = cvMonth(); save(); cmPush(true).catch(() => {}); } }
  }
  CVQ.busy = 0; cvPill(); cvQDraw(); if (CVQ.l.some((x) => x.st === 'wait')) cvRun();
}
/* the month's storage is used up: said to both sides, until the month ends or a send works again */
const cvMonth = () => new Date().toISOString().slice(0, 7), cvFull = (x) => !!x && x.vfull === cvMonth(), cvBack = () => { const d = new Date(); d.setUTCMonth(d.getUTCMonth() + 1, 1); return trText(short(d.toISOString().slice(0, 10))); };
const cvPct = (q) => Math.round((q.st === 'prep' ? q.p * 0.6 : q.st === 'send' ? 0.6 + q.p * 0.4 : 0) * 100);
function cvPill() {
  let b = document.getElementById('cvpill'); const l = CVQ.l, bad = l.filter((q) => q.st === 'err').length, go = l.length - bad; if (!l.length) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('button'); b.id = 'cvpill'; b.dataset.a = 'cvq'; b.setAttribute('data-raw', ''); document.body.append(b); }
  const cur = l.find((q) => q.st === 'prep' || q.st === 'send'), t = go ? (go > 1 ? LA(`Sending ${go} videos`, `جارٍ إرسال ${chArN(go, 'فيديوهين', 'فيديوهات', 'فيديو')}`) : LA('Sending 1 video', 'جارٍ إرسال فيديو واحد')) + ` · ${cur ? cvPct(cur) : 0}%` : LA(bad > 1 ? `${bad} videos not sent` : '1 video not sent', bad > 1 ? `لم يُرسل ${chArN(bad, 'فيديوهان', 'فيديوهات', 'فيديو')}` : 'لم يُرسل فيديو واحد');
  if (b.textContent !== t) b.textContent = t; b.className = 'cvpill' + (go ? '' : ' bad'); const s = document.getElementById('cvqs'); if (s && cur) { const e = s.querySelector(`[data-q="${cur.k}"]`); if (e) e.textContent = cvPct(cur) + '%'; }
}
function cvQSheet() {
  openSheet(`<div id="cvqs" data-raw><h4 class="disp">${esc(LA('Videos on the way', 'فيديوهات في الطريق'))}</h4>${CVQ.l.map((q) => `<div class="cxline"><span class="cvql"><b>${esc(cvEx(q))}</b><small class="${q.st === 'err' ? 'errtxt' : 'muted'}">${esc(q.st === 'err' ? q.err : q.st === 'wait' ? LA('Waiting', 'في الانتظار') : q.st === 'prep' ? LA('Getting it ready', 'جارٍ التجهيز') : LA('Sending', 'جارٍ الإرسال'))}</small></span>${q.st === 'err' ? `<button class="mini" data-a="cvagain" data-v="${q.k}">${esc(LA('Retry', 'أعد'))}</button>` : `<em class="num" data-q="${q.k}">${cvPct(q)}%</em>`}<button class="mini" data-a="cvstop" data-v="${q.k}" aria-label="${esc(LA('Cancel', 'إلغاء'))}">✕</button></div>`).join('') || `<p class="muted">${esc(LA('Everything is sent.', 'أُرسل كل شيء.'))}</p>`}</div>`);
}
const cvQDraw = () => { if (document.getElementById('cvqs') && !document.getElementById('sheet').classList.contains('hide')) cvQSheet(); };
const cpSoft = () => { if (!cpTyping() && ['home', 'client'].includes(cpAt().v)) cpDraw(); };
window.addEventListener('online', () => { CVQ.l.forEach((q) => { if (q.st === 'err' && q.n >= 4) { q.st = 'wait'; q.n = 0; } }); cvRun(); });
/* is this move one the coach asked to see, and is today's video on its way or there? */
function cvAsked(it) { const L = S.coachLink; return !!L && !L.ended && cvOn(L) && !cvFull(L) && !!it.rx.co && !!it.rx.co.v && !cvMinor(); }
const cvToday = (ex) => (CVQ.l.some((q) => q.ex === ex && q.st !== 'err' && ds(new Date(q.at)) === todayS()) ? { wait: 1 } : cvMine(S.coachLink).find((x) => x.ex === ex && ds(new Date(x.at)) === todayS()));
/* on the exercise card: only where the coach asked to see it */
function cvAskBtn(d, it) {
  if (!cvAsked(it)) return ''; const v = cvToday(it.ex);
  return v && v.wait ? `<button class="cxask done" data-a="cvq" data-raw><span>${esc(LA('Sending', 'جارٍ الإرسال'))}</span></button>` : v ? `<button class="cxask done" data-a="cvsee" data-v="${v.id}" data-raw>${IC.check}<span>${esc(LA('Video sent', 'أُرسل الفيديو'))}</span></button>` : `<button class="cxask" data-a="cvnew" data-v="${it.ex}" data-raw>${IC.cam}<span>${esc(LA('Your coach wants to see this', 'يريد مدربك رؤية هذا'))}</span></button>`;
}
const cvTile = (v, a, id, tag, hot) => `<button class="cxvid" data-a="${a}" data-v="${id}" data-raw aria-label="${esc(cvEx(v) + ', ' + trText(short(ds(new Date(v.at)))))}">${cvPic(v) ? `<img src="${cvPic(v)}" alt="">` : `<i>${IC.play}</i>`}<em>${cvTime(v.s || 0)}</em><b>${esc(cvEx(v))}</b><small class="${hot ? 'hot' : ''}">${esc(tag)}</small></button>`;
/* the newest day in pictures, earlier days one line each */
function cvDays(l, tile) {
  const g = []; l.slice().sort((a, b) => b.at - a.at).forEach((v) => { const d = ds(new Date(v.at)); let x = g[g.length - 1]; if (!x || x.d !== d) g.push(x = { d, l: [] }); x.l.push(v); });
  return g.map((x, i) => (i ? `<details class="cxday"><summary data-raw><b>${esc(trText(short(x.d)))}</b><small>${x.l.length}</small><span class="chev">${CHEV}</span></summary><div class="cxvids">${x.l.map(tile).join('')}</div></details>` : `<div class="cxvids">${x.l.map(tile).join('')}</div>`)).join('');
}
const cvFullNote = (t) => `<div class="note u-m-0" data-raw>${esc(t)}</div>`;
function cvMineCard(L) {
  const l = cvMine(L); if (!cvOn(L) && !l.length) return '';
  return `<div class="card"><h4 class="disp" data-raw>${esc(LA('Videos', 'الفيديوهات'))}</h4>${cvDays(l, (v) => cvTile(v, 'cvsee', v.id, v.r ? (v.seen ? LA('Answered', 'تم الرد') : LA('New answer', 'رد جديد')) : LA('Sent ', 'أُرسل ') + cmAgo(v.at), v.r && !v.seen))}${cvFull(L) ? cvFullNote(LA(`Videos are full for this month. They’re back on ${cvBack()}.`, `اكتملت سعة الفيديو لهذا الشهر. تعود في ${cvBack()}.`)) : ''}${cvOn(L) && !cvMinor() ? `<button class="cta ghost" data-a="cvnew">${IC.cam}<span data-raw>${esc(LA('Send a video', 'أرسل فيديو'))}</span></button>` : ''}</div>`;
}
/* the coach's notes came in */
function cvTakeReplies(L, r) {
  ((r && r.v) || []).slice(0, 200).forEach((x) => { const v = (L.vids || []).find((q) => q.id === x.id); if (!v) return; if (x.x) { v.gone = 1; return; } if (v.r && v.r.at >= x.at) return;
    v.r = { at: +x.at || Date.now(), ok: x.ok ? 1 : 0, n: (Array.isArray(x.n) ? x.n : []).slice(0, 20).map((q) => [Math.max(0, +q[0] || 0), String(q[1] || '').slice(0, 300)]).filter((q) => q[1]) }; delete v.seen; });
  L.vids = (L.vids || []).filter((v) => !v.gone);
}
function cvHomeCard() {
  const L = S.coachLink, v = L && !L.ended && cvMine(L).find((x) => x.r && !x.seen); if (!v) return '';
  return `<section class="card cmcard" aria-label="${esc(LA('Coach', 'المدرب'))}"><h3 class="disp" data-raw>${esc(LA(`Your coach answered: ${cvEx(v)}`, `رد مدربك: ${cvEx(v)}`))}</h3><button class="cta u-m-0" data-a="cvsee" data-v="${v.id}" data-raw>${esc(LA('See the notes', 'اعرض الملاحظات'))}</button></section>`;
}

/* =========================== COACH: WATCHING AND ANSWERING =========================== */
function cvCoachCard(c) {
  const l = cvOf(c), full = cvFull(c.data) ? cvFullNote(LA(`${cmName(c)} can’t send videos until ${cvBack()}. Storage is full.`, `لا يستطيع ${cmName(c)} إرسال فيديوهات حتى ${cvBack()}. المساحة ممتلئة.`)) : ''; if (!l.length && !full) return ''; const nw = cvNew(c).map((v) => v.id);
  return `<div class="card"><div class="cxtop" data-raw><h4 class="disp">${esc(LA('Videos', 'الفيديوهات'))}</h4>${nw.length > 1 ? `<span class="cxpill">${esc(LA(`${nw.length} new`, `${nw.length} جديد`))}</span>` : ''}</div>${cvDays(l, (v) => cvTile(v, 'cvopen', c.id + '|' + v.id, nw.includes(v.id) ? LA('New', 'جديد') : (c.vr || {})[v.id] ? LA('Answered', 'تم الرد') : LA('Watched', 'شوهد'), nw.includes(v.id)))}${full}</div>`;
}
/* the ones still to watch, in the order they were filmed */
const cvLeft = (c, id) => cvNew(c).filter((v) => v.id !== id).sort((a, b) => a.at - b.at);
let CV_URL = '', CV_PRE = null;
const cvDropUrl = () => { if (CV_URL) { URL.revokeObjectURL(CV_URL); CV_URL = ''; } };
function cvSheet() {
  const p = UI.cvp, v = p.v, co = p.side === 'coach', left = co ? cvLeft(p.L, v.id) : [];
  const list = p.notes.map((q, i) => `<div class="cxline"><button class="cxnote" data-a="cvseek" data-v="${q[0]}"><em class="num">${cvTime(q[0])}</em><span>${esc(q[1])}</span></button>${co ? `<button class="mini" data-a="cvndel" data-v="${i}" aria-label="${esc(LA('Remove', 'احذف'))}">✕</button>` : ''}</div>`).join('');
  const body = `<div class="cxplay" id="cvbox">${CV_URL ? '' : `<div class="cxload">${p.err ? `<b>${esc(p.err)}</b>` : `<i></i>`}</div>`}</div>`;
  openSheet(`<div data-raw><h4 class="disp">${esc(cvEx(v))}</h4><p class="muted u-fs-13 u-m-0-0-8">${esc(trText(short(ds(new Date(v.at)))))} · ${cvTime(v.s || 0)}${left.length ? ' · ' + esc(LA(`${left.length} more to watch`, `بقي ${left.length}`)) : ''}</p>${body}
  <div class="cxseg cxspeed">${[[1, '1×'], [0.5, '½×'], [0.25, '¼×']].map(([s, l]) => `<button class="${p.sp === s ? 'on' : ''}" aria-pressed="${p.sp === s}" data-a="cvspeed" data-v="${s}">${l}</button>`).join('')}</div>
  ${v.note ? `<div class="note">${esc(v.note)}</div>` : ''}${!co && p.ok ? `<div class="cxgood">${IC.check}<b>${esc(LA('Looks good', 'أداء جيد'))}</b></div>` : ''}${list}
  ${co ? `<div class="cxadd"><input type="text" id="cvnt" maxlength="300" autocomplete="off" placeholder="${esc(LA('Pause and add a note', 'أوقف الفيديو وأضف ملاحظة'))}" aria-label="${esc(LA('Note', 'ملاحظة'))}"><button class="mini" data-a="cvnadd" aria-label="${esc(LA('Add note', 'أضف ملاحظة'))}">${IC.plus}</button></div><div class="btnrow even cvact"><button class="cta u-c-ok" data-a="cvgood">${IC.check}<span>${esc(LA('Looks good', 'أداء جيد'))}</span></button><button class="cta" data-a="cvreply" ${p.notes.length ? '' : 'disabled'}>${esc(LA('Send notes', 'أرسل الملاحظات'))}</button></div>` : `${p.notes.length || p.ok ? '' : `<p class="muted u-fs-14 u-ta-center">${esc(LA('No answer yet', 'لا رد بعد'))}</p>`}`}
  <div class="btnrow even">${left.length ? `<button class="cta ghost" data-a="cvnext">${esc(LA('Next', 'التالي'))}</button>` : ''}<button class="cta ghost" data-a="cvreport">${esc(LA('Report', 'أبلغ'))}</button><button class="cta ghost u-tc-bad" data-a="cvdel">${esc(LA('Delete', 'احذف'))}</button></div></div>`);
  cvMount();
}
/* the player itself is kept while notes are added, so the video doesn't start over */
function cvMount() { const p = UI.cvp, box = document.getElementById('cvbox'); if (!box || !CV_URL) return; if (!p.el) { const v = p.el = document.createElement('video'); v.controls = true; v.playsInline = true; v.muted = true; v.loop = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); if (cvPic(p.v)) v.poster = cvPic(p.v); v.src = CV_URL; v.addEventListener('error', () => { p.err = LA('This phone can’t play it. Try another phone or browser.', 'لا يستطيع هذا الهاتف تشغيله. جرّب هاتفًا أو متصفحًا آخر.'); p.el = null; cvDropUrl(); if (UI.cvp === p && document.getElementById('cvbox')) cvSheet(); }); } p.el.playbackRate = p.sp; box.replaceChildren(p.el); }
async function cvOpen(side, L, v) {
  cvDropUrl(); const r = side === 'coach' ? (L.vr || {})[v.id] : v.r, p = UI.cvp = { side, L, v, sp: 1, notes: clone((r && r.n) || []), ok: r && r.ok ? 1 : 0 }; cvSheet();
  if (side === 'coach') { L.vs = L.vs || {}; L.vs[v.id] = 1; const on = new Set(cvOf(L).map((x) => x.id)); Object.keys(L.vs).forEach((k) => { if (!on.has(k)) delete L.vs[k]; }); } else if (v.r) v.seen = 1; save();
  const pre = CV_PRE; CV_PRE = null;
  try { const b = (pre && pre.id === v.id && await pre.b) || await cvFetch(L, v.id); if (UI.cvp !== p) return; const nx = side === 'coach' && cvLeft(L, v.id)[0]; if (nx) CV_PRE = { id: nx.id, b: cvFetch(L, nx.id).catch(() => null) }; /* the next one is ready when this one is done */ CV_URL = URL.createObjectURL(b); }
  catch (e) { if (UI.cvp !== p) return; p.err = e.status === 404 ? LA('This video was deleted', 'حُذف هذا الفيديو') : LA('Couldn’t load it. Check your connection', 'تعذر التحميل. تحقق من الاتصال'); }
  if (document.getElementById('cvbox')) { if (p.err) cvSheet(); else cvMount(); } else cvDropUrl();
}
/* answers go out together a moment after the last one, so ten in a row are one send; what fails goes with the next check */
let CV_LT = 0;
function cvLater(c) { c.vrDue = 1; save(); clearTimeout(CV_LT); CV_LT = setTimeout(() => cvFlush(true), 2500); }
async function cvFlush(say) { clearTimeout(CV_LT); for (const c of cmClients().filter((x) => x.vrDue && !x.gone)) { c.vrDue = 0; try { await cvSendReplies(c); save(); if (say) toast(LA('Answer sent', 'أُرسل الرد')); } catch (e) { c.vrDue = 1; save(); if (say) toast(LA('Saved. It’s sent when you’re back online', 'حُفظ، ويُرسل عند عودة الاتصال')); } } }
async function cvSendReplies(c) {
  const alive = new Set(((c.data && c.data.vids) || []).map((v) => v.id)); c.vr = c.vr || {}; Object.keys(c.vr).forEach((k) => { if (!alive.has(k)) delete c.vr[k]; });
  let room = 60000; const v = Object.keys(c.vr).map((id) => Object.assign({ id }, c.vr[id])).sort((a, b) => b.at - a.at).filter((x) => (room -= JSON.stringify(x).length) > 0).concat((c.vx || []).filter((id) => alive.has(id)).map((id) => ({ id, x: 1 })));
  await cmApi('PUT', 'id=' + c.id + '&box=reply', c.tok, { enc: await sealState({ v }, await cmKey(c.key)) });
}
/* on to the next one to watch, or back to the client */
function cvForward(p) { const n = cvLeft(p.L, p.v.id)[0]; UI.cvp = null; cvDropUrl(); if (n) cvOpen('coach', p.L, n); else { CV_PRE = null; closeSheet(); cpDraw(); } }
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
  else if (a === 'cvrec') cvAsk(true); else if (a === 'cvpick') cvAsk(false); else if (a === 'cvq') cvQSheet(); else if (a === 'cvstop') { const q = CVQ.l.find((x) => x.k === v); if (q) { q.stop = 1; if (q.st === 'wait' || q.st === 'err') cvForget(q); else CVQ.l = CVQ.l.filter((x) => x !== q); cvPill(); if (CVQ.l.length) cvQSheet(); else closeSheet(); if (UI.tab === 'train') rerender(); } }
  else if (a === 'cvagain') { const q = CVQ.l.find((x) => x.k === v); if (q) { q.st = 'wait'; q.n = 0; cvQSheet(); cvRun(); } }
  else if (a === 'cvsee') { const x = S.coachLink && (S.coachLink.vids || []).find((q) => q.id === v); if (x) cvOpen('client', S.coachLink, x); }
  else if (a === 'cvopen') { const [cid, id] = v.split('|'), c = cmById(cid), x = c && cvOf(c).find((q) => q.id === id); if (x) cvOpen('coach', c, x); }
  if (!p) return;
  if (a === 'cvspeed') { p.sp = +v; if (p.el) p.el.playbackRate = p.sp; el.parentNode.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); }
  else if (a === 'cvseek') { if (p.el) { p.el.pause(); p.el.currentTime = +v; document.getElementById('panel').scrollTop = 0; } }
  else if (a === 'cvnadd') { const i = document.getElementById('cvnt'), t = i.value.trim(); if (!t || p.notes.length >= 20) return; p.notes.push([Math.round((p.el ? p.el.currentTime : 0) * 10) / 10, t]); p.notes.sort((x, y) => x[0] - y[0]); const on = p.el && !p.el.paused; cvSheet(); if (on) p.el.play().catch(() => {}); }
  else if (a === 'cvndel') { p.notes.splice(+v, 1); cvSheet(); }
  else if (a === 'cvreply' || a === 'cvgood') { const c = p.L, i = document.getElementById('cvnt'), t = i && i.value.trim(); if (t && p.notes.length < 20) p.notes.push([Math.round((p.el ? p.el.currentTime : 0) * 10) / 10, t]); c.vr = c.vr || {}; c.vr[p.v.id] = { at: Date.now(), n: p.notes, ok: a === 'cvgood' ? 1 : 0 }; cvLater(c); cvForward(p); }
  else if (a === 'cvnext') cvForward(p);
  else if (a === 'cvdel') { if (!confirm(LA('Delete this video for both of you?', 'حذف هذا الفيديو لكما معًا؟'))) return; el.disabled = true; cvRemove(p).then(() => toast(LA('Video deleted', 'حُذف الفيديو'))).catch(() => { el.disabled = false; toast(LA('Couldn’t delete. Check your connection', 'تعذر الحذف. تحقق من الاتصال')); }); }
  else if (a === 'cvreport') { if (p.el) p.el.pause(); cvReportSheet(); }
  else if (a === 'cvrepgo') { const t = (document.getElementById('cvwhy').value || '').trim(); el.disabled = true; fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'problem', text: `Coach video reported by the ${p.side} (link ${p.L.id.slice(0, 8)}, video ${p.v.id.slice(0, 8)}): ${t || 'no reason given'}`, tab: 'coaching', v: typeof SW_VERSION !== 'undefined' ? SW_VERSION : '', ua: navigator.userAgent }) }).then((r) => { if (!r.ok) throw new Error('send'); return cvRemove(p); }).then(() => toast(LA('Reported and deleted', 'أُبلغ عنه وحُذف'))).catch(() => { el.disabled = false; toast(LA('Couldn’t report. Check your connection', 'تعذر الإبلاغ. تحقق من الاتصال')); }); }
});
document.addEventListener('input', (ev) => { const k = ev.target.dataset && ev.target.dataset.in; if (!UI.cv) return; if (k === 'cvnote') UI.cv.note = ev.target.value; else if (k === 'cvex') UI.cv.ex = ev.target.value; });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'cvnt') { ev.preventDefault(); const b = document.querySelector('[data-a="cvnadd"]'); if (b) b.click(); } });
