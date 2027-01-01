"use strict";
/* =====================================================================
   RECOVERY SESSIONS YOU ADD YOURSELF: a sauna, a cold plunge or any other kind, on any day, with or without a coach
   They sit in the same list as a coach's (S.recov, from:'me'), with the same kinds, limits and health checks (50-coach-care.js).
   One day: since and to are that day. Every week: since is the day it was added, d the weekdays, and no to.
   skip holds single days that were taken out. UI.rcm is the session being added or changed.
   ===================================================================== */
const rcMine = (x) => x.from !== 'coach';
/* your own health answers. A doctor's OK that you confirm here opens heat and cold, except under 18 and in pregnancy */
const rcOk = () => !!S.recOk && S.recOk === (ccMyAns().health || []).slice().sort().join(); /* it holds for the answers it was given for */
function rcIssue(x) { const a = ccMyAns(); return ccRecIssue(x, rcOk() ? Object.assign({}, a, { cleared: true }) : a); }
const rcAskDoc = (k) => { const a = ccMyAns(), H = a.health || []; return ccRisky(k) && !inMinor(a) && !H.includes('preg') && H.length > 0 && !a.cleared; };
const rcLift = (d) => { const t = T[tplOf(d)]; return !!(t && t.blocks && t.blocks.length); };
/* the days a draft falls on in the week that starts with the day it was opened from */
const rcDays = (q) => (q.rep ? [0, 1, 2, 3, 4, 5, 6].map((i) => addD(q.d0, i)).filter((d) => q.d.includes(dow(d))) : [q.d0]);
function rcHint(q) {
  const iss = rcIssue(q); if (iss) return iss; const days = rcDays(q);
  if (days.some((d) => ccRecFor(d).some((x) => x.k === q.k && x.id !== q.id))) return { lv: 1, t: LA(`${ccRecN(q.k)} is already on ${q.rep ? 'one of these days' : 'this day'}`, `${ccRecN(q.k)} موجودة بالفعل في ${q.rep ? 'أحد هذه الأيام' : 'هذا اليوم'}`) };
  if (['cold', 'both'].includes(ccRec(q.k).g) && ['', 'after'].includes(q.w) && days.some(rcLift)) return { lv: 1, t: LA('Cold soon after lifting can slow muscle growth', 'البرودة بعد رفع الأثقال قد تبطئ نمو العضلات') };
  return null;
}
function rcOpen(d, id) {
  const x = id && (S.recov || []).find((q) => q.id === id);
  UI.rcm = x ? Object.assign(clone(x), { d0: d, rep: x.to !== x.since }) : { k: '', d0: d, rep: false, d: [dow(d)], note: '' }; rcSheet();
}
function rcPick(k) {
  const q = UI.rcm, R = ccRec(k), lift = rcLift(q.d0), g = R.g; ['c', 'r'].forEach((f) => delete q[f]);
  Object.assign(q, { k, min: R.min[2], w: g === 'heat' && lift ? 'after' : ['cold', 'both'].includes(g) && lift ? 'am' : '' }, R.c ? { c: R.c[2] } : {}, R.r ? { r: R.r[2] } : {});
}
const rcChip = (f, v, l, on) => `<button class="${on ? 'on' : ''}" aria-pressed="${!!on}" data-a="rvset" data-f="${f}" data-v="${v}">${esc(l)}</button>`;
const rcStep = (f, l, v, s) => bxStep(f, l, v, s).replace(/data-a="bxadj"/g, 'data-a="rvadj"').replace('data-in="bx"', 'data-in="rc"');
function rcSheet() {
  const q = UI.rcm, title = q.id ? LA('Edit session', 'عدّل الجلسة') : LA('Add recovery', 'أضف تعافيًا');
  if (!q.k) {
    const iss = rcIssue({ k: 'sauna' }), ask = rcAskDoc('sauna');
    openSheet(`<h4 class="disp" data-raw>${esc(title)}</h4><div class="ccgrid" data-raw>${Object.keys(CC_REC).map((k) => `<button data-a="rvkind" data-v="${k}" style="--c:${ccRecCol(k)}" ${(rcIssue({ k }) || {}).lv === 2 ? 'disabled' : ''}><i aria-hidden="true">${ccRecIc(k)}</i><b>${esc(ccRecN(k))}</b></button>`).join('')}</div>
    ${ask ? tgl(esc(LA('My doctor says heat and cold are fine for me', 'طبيبي يقول إن الحرارة والبرودة مناسبتان لي')), rcOk(), 'data-a="rvok"') : ''}${iss && !(ask && iss.lv === 2) ? ccWarn(iss) : ''}
    <button class="cta ghost" data-a="close" data-raw>${esc(LA('Close', 'إغلاق'))}</button>`); return;
  }
  const R = ccRec(q.k), h = rcHint(q), s = ccSafe(q.k), stop = h && h.lv === 2;
  openSheet(`<div class="rchead" data-raw style="--c:${ccRecCol(q.k)}"><i class="ccic" aria-hidden="true">${ccRecIc(q.k)}</i><h4 class="disp">${esc(ccRecN(q.k))}</h4>${q.id ? '' : `<button class="mini" data-a="rvback">${esc(LA('Change', 'غيّر'))}</button>`}</div>
  <div class="grid2 rcnums">${rcStep('min', R.r ? LA('Minutes hot', 'دقائق ساخنة') : LA('Minutes', 'الدقائق'), q.min, R.min[3])}${R.c ? rcStep('c', LA('Temperature, °C', 'الحرارة، °م'), q.c, R.c[3]) : ''}${R.r ? rcStep('r', LA('Rounds', 'الجولات'), q.r, 1) : ''}</div>
  <div class="ccchips four" data-raw>${CC_WHEN.map((w) => rcChip('w', w[0], LA(...w[1]), q.w === w[0])).join('')}</div>
  <div class="ccchips two" data-raw>${rcChip('rep', '', LA('This day only', 'هذا اليوم فقط'), !q.rep)}${rcChip('rep', '1', LA('Every week', 'كل أسبوع'), q.rep)}</div>
  ${q.rep ? `<div class="ccchips seven" data-raw>${BX_DAY.map((d, i) => rcChip('d', i, LA(d[0], d[1]), q.d.includes(i))).join('')}</div>` : ''}
  <input type="text" class="u-mt-12" data-in="rc" data-f="note" maxlength="120" value="${esc(q.note || '')}" placeholder="${esc(LA('Note', 'ملاحظة'))}" aria-label="${esc(LA('Note', 'ملاحظة'))}">
  ${ccWarn(h)}${s ? `<p class="ccsafe rcsafe" data-raw>${esc(s)}</p>` : ''}
  <button class="cta" data-a="rvsave" ${stop ? 'disabled' : ''} data-raw>${esc(q.id ? LA('Save', 'احفظ') : LA('Add', 'أضف'))}</button><button class="cta ghost" data-a="close" data-raw>${esc(LA('Cancel', 'إلغاء'))}</button>`);
}
function rcWrite(f, v) {
  const q = UI.rcm, R = ccRec(q.k); if (f === 'note') { q.note = String(v).slice(0, 120); return; }
  const lim = { min: R.min, c: R.c, r: R.r }[f], n = parseFloat(String(v).replace(',', '.')); if (lim && isFinite(n)) q[f] = Math.round(Math.min(lim[1], Math.max(lim[0], n)));
}
/* a change to a weekly session starts on the day it is made from: the weeks before keep what they had */
function rcSave() {
  const q = UI.rcm, t = todayS(); if (!q || !q.k || (rcHint(q) || {}).lv === 2) return; const was = clone(S.recov || []), logWas = clone(S.recLog || {});
  const clean = ccRecIn([{ k: q.k, min: q.min, c: q.c, r: q.r, d: q.rep ? q.d : [dow(q.d0)], w: q.w, note: q.note }])[0]; if (!clean) return;
  S.recov = S.recov || []; const old = q.id && S.recov.find((x) => x.id === q.id), id = 'rm' + Date.now().toString(36), x = Object.assign(clean, { id, from: 'me', since: q.d0 }); if (!q.rep) x.to = q.d0;
  if (old) { const ended = old.to && old.to !== old.since ? old.to : ''; if (ended && q.rep) x.to = ended; if (old.skip && q.rep) x.skip = old.skip.filter((d) => d >= q.d0);
    Object.keys(S.recLog || {}).forEach((d) => { if (d >= q.d0 && S.recLog[d][old.id]) { ccRecTick(old.id, d, 0); ccRecTick(id, d, 1); } });
    /* one day of a weekly session changed on its own: the other weeks stay */
    if (old.to !== old.since && !q.rep) { old.skip = [...new Set((old.skip || []).concat(q.d0))]; Object.keys(S.recLog || {}).forEach((d) => { if (d !== q.d0 && S.recLog[d][id]) { ccRecTick(id, d, 0); ccRecTick(old.id, d, 1); } }); } else { old.to = addD(q.d0, -1); S.recov = S.recov.filter((o) => o !== old || o.to >= o.since); } }
  S.recov.push(x); if (!old && q.d0 < t && ccRecFor(q.d0).includes(x)) ccRecTick(id, q.d0, 1); /* added to a day that has passed: it was done */
  UI.rcm = null; save(); closeSheet(); rerender();
  toast(old ? LA('Saved', 'حُفظت') : LA(`${ccRecN(x.k)} added`, `أُضيفت: ${ccRecN(x.k)}`), () => { S.recov = was; S.recLog = logWas; });
  setTimeout(() => { const c = document.querySelector(`.ccrec [data-k="${id}"]`); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80);
}
/* taking one out: a weekly one asks whether only this day or from now on */
function rcOut(id, d, how) {
  const x = (S.recov || []).find((q) => q.id === id); if (!x) return; const one = x.since === x.to, n = ccRecN(x.k);
  if (!one && !how) { openSheet(`<h4 class="disp" data-raw>${esc(LA(`Remove ${n}?`, `إزالة ${n}؟`))}</h4><div class="btnrow even" data-raw><button class="cta ghost" data-a="rvout" data-k="${id}" data-d="${d}" data-v="day">${esc(LA('This day only', 'هذا اليوم فقط'))}</button><button class="cta u-c-bad" data-a="rvout" data-k="${id}" data-d="${d}" data-v="all">${esc(LA('Every week', 'كل أسبوع'))}</button></div><button class="cta ghost" data-a="close" data-raw>${esc(LA('Keep it', 'أبقها'))}</button>`); return; }
  const was = clone(S.recov); if (one) S.recov = S.recov.filter((q) => q !== x); else if (how === 'day') x.skip = [...new Set((x.skip || []).concat(d))]; else { x.to = addD(d, -1); S.recov = S.recov.filter((q) => q !== x || q.to >= q.since); }
  save(); closeSheet(); rerender(); toast(LA(`${n} removed`, `أُزيلت: ${n}`), () => { S.recov = was; });
}
/* ---------- beside a coach's plan ---------- */
/* a coach's session takes the place of your own weekly one of the same kind on the same weekdays, so no day has it twice. cut: the coach's plan ended it, and going back to the plan before brings it back */
function rcMakeRoom(list) {
  const t = todayS(), y = addD(t, -1), out = [];
  (S.recov || []).forEach((x) => { const hit = rcMine(x) && !x.to && list.filter((q) => q.k === x.k).flatMap((q) => q.d); if (!hit || !x.d.some((i) => hit.includes(i))) { out.push(x); return; }
    const d = x.d.filter((i) => !hit.includes(i)), done = ccRecDone(x.id, t), from = done ? addD(t, 1) : t; x.to = done ? t : y; x.cut = 1; if (x.to >= x.since) out.push(x); if (d.length) { const n = Object.assign(clone(x), { id: x.id + 'b', d, since: from > x.since ? from : x.since, of: x.id }); delete n.to; delete n.cut; out.push(n); } });
  S.recov = out;
}
/* going back to the plan before: the coach's sessions as they were, your own as they are now */
function rcBack(before) {
  const now = S.recov || [], old = (before || []).filter(rcMine), split = new Set(now.filter((x) => x.of).map((x) => x.of));
  const own = old.map((x) => { const c = now.find((q) => q.id === x.id); return !c ? (split.has(x.id) || x.since === todayS() && !x.to ? x : null) : c.cut ? x : c; }).filter(Boolean);
  return (before || []).filter((x) => !rcMine(x)).concat(own, now.filter((x) => rcMine(x) && !x.of && !old.some((q) => q.id === x.id)));
}
/* the coach's page: what a client does on their own */
const rcOwnCard = (c) => { const l = ((c.data && c.data.rcv) || []).filter((x) => x.own && x.on && ccRec(x.k)); return l.length ? `<div class="card"><h4 class="disp" data-raw>${esc(LA(`${cmName(c)} already does`, `ما يفعله ${cmName(c)} الآن`))}</h4>${l.map((x) => `<div class="cxkv" data-raw><span>${esc(ccRecN(x.k))}</span><b>${esc((x.d || []).filter((i) => BX_DAY[i]).map((i) => LA(...BX_DAY[i])).join(LA(', ', '، ')))}</b></div>`).join('')}</div>` : ''; };

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, v = el.dataset.v, f = el.dataset.f, q = UI.rcm; if (!/^rv(new|edit|out|ok|kind|back|set|adj|save)$/.test(a)) return;
  if (a === 'rvnew') { if (UI.tab !== 'train') { UI.tab = 'train'; UI.date = todayS(); rerender(); } rcOpen(UI.date); } else if (a === 'rvedit') rcOpen(el.dataset.d, el.dataset.k); else if (a === 'rvout') rcOut(el.dataset.k, el.dataset.d, v);
  if (!q) return; const redraw = () => { const p = document.getElementById('panel'), y = p.scrollTop; rcSheet(); p.scrollTop = y; };
  if (a === 'rvok') { S.recOk = rcOk() ? '' : (ccMyAns().health || []).slice().sort().join(); save(); redraw(); }
  else if (a === 'rvkind') { rcPick(v); rcSheet(); document.getElementById('panel').scrollTop = 0; }
  else if (a === 'rvback') { q.k = ''; rcSheet(); }
  else if (a === 'rvset') { if (f === 'rep') q.rep = !!v; else if (f === 'd') { const i = +v; if (!q.d.includes(i)) q.d = q.d.concat(i).sort(); else if (q.d.length > 1) q.d = q.d.filter((x) => x !== i); } else q[f] = v; redraw(); }
  else if (a === 'rvadj') { rcWrite(f, (+q[f] || 0) + +v); redraw(); }
  else if (a === 'rvsave') rcSave();
});
document.addEventListener('input', (ev) => { const el = ev.target; if (el.dataset && el.dataset.in === 'rc' && el.dataset.f === 'note' && UI.rcm) rcWrite('note', el.value); });
document.addEventListener('change', (ev) => { const el = ev.target; if (el.dataset && el.dataset.in === 'rc' && el.dataset.f !== 'note' && UI.rcm) { rcWrite(el.dataset.f, el.value); el.value = UI.rcm[el.dataset.f]; } });
