"use strict";
/* ---------- COMPACT PAGES: long pages show each section's title, and a tap opens it ----------
   The first two sections of a page stay open; later ones start folded. Every open or close is remembered
   per page and section title (S.prefs.fold), so a page looks the way you left it. Home and Train don't fold. */
const FOLD_TABS = ['progress', 'whoop', 'supps', 'habits', 'goals', 'food', 'plan', 'build', 'travel', 'awards'];
const FOLD_OPEN = 2;
const FOLD_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function foldHead(card) {
  const f = card.firstElementChild; if (!f) return null;
  if (f.tagName === 'H4') return f;
  if (f.tagName === 'DIV' && f.firstElementChild && f.firstElementChild.tagName === 'H4' && f.children.length <= 3 && !f.querySelector('input,select,textarea')) return f;
  return null;
}
function foldKey(card) { return UI.tab + ':' + (card.dataset.fk || ''); }
function foldSet(card, open) {
  card.classList.toggle('folded', !open);
  const b = card.querySelector(':scope > .foldh .foldbtn'); if (b) { b.setAttribute('aria-expanded', String(open)); b.setAttribute('aria-label', open ? LA('Show less', 'عرض أقل') : LA('Show more', 'عرض المزيد')); }
}
function foldApply() {
  if (!FOLD_TABS.includes(UI.tab) || (S.prefs && S.prefs.fold === false)) return;
  const view = document.getElementById('view'), st = (S.prefs && S.prefs.fold) || {};
  let i = 0;
  view.querySelectorAll('.card').forEach((card) => {
    if (card.tagName !== 'DIV' || card.dataset.a || card.parentElement.closest('.card') || card.closest('.sheet')) return;
    const h = foldHead(card); if (!h || card.children.length < 2) return;
    const t = (h.tagName === 'H4' ? h : h.firstElementChild).textContent.replace(/\s+/g, ' ').trim().slice(0, 40); if (!t) return;
    card.dataset.fk = t; card.classList.add('fold'); h.classList.add('foldh');
    if (!h.querySelector(':scope > .foldbtn')) h.insertAdjacentHTML('beforeend', `<button class="foldbtn" data-a="fold" aria-expanded="true">${FOLD_IC}</button>`);
    const k = foldKey(card), open = k in st ? !!st[k] : i < FOLD_OPEN;
    foldSet(card, open); i++;
  });
}
function foldToggle(card) {
  if (!card) return; const open = card.classList.contains('folded');
  foldSet(card, open);
  S.prefs.fold = Object.assign({}, S.prefs.fold || {}, { [foldKey(card)]: open ? 1 : 0 }); save();
}
/* a tap anywhere on a section's title row opens or closes it (its own buttons keep working) */
document.addEventListener('click', (ev) => {
  const h = ev.target.closest('#view .foldh'); if (!h || ev.target.closest('.foldbtn')) return;
  if (ev.target !== h && ev.target.closest('button,a,input,select,label,[data-a]') && h.contains(ev.target.closest('button,a,input,select,label,[data-a]'))) return;
  foldToggle(h.closest('.card'));
});
