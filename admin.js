// IRON reports page: lists in-app feedback and error reports for the site owner.
// The report key is sent in a header (never in the address) and is kept only if "Remember" is ticked.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'iron-admin-key';
  let key = localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || '';
  let tab = 'feedback';
  const data = { feedback: null, errors: null };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = (t) => new Date(t).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const time = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const status = (s) => { $('status').textContent = s; };

  async function get(path) {
    const r = await fetch(path, { cache: 'no-store', headers: { 'x-iron-admin': key } });
    if (r.status === 403) throw new Error('forbidden');
    if (r.status === 429) throw new Error('Too many tries. Wait a minute and refresh.');
    if (!r.ok) throw new Error('The server answered ' + r.status + '.');
    return r.json();
  }

  function item(x) {
    const meta = [time(x.t), x.tab && 'screen: ' + x.tab, x.v && 'version ' + x.v, x.ua && x.ua].filter(Boolean).map((m) => '<span>' + esc(m) + '</span>').join('');
    if (tab === 'feedback') return '<div class="card"><span class="tag ' + esc(x.kind) + '">' + esc(x.kind) + '</span><span class="msg">' + esc(x.text) + '</span><div class="meta">' + meta + '</div></div>';
    return '<div class="card"><b class="msg">' + esc(x.msg || '(no message)') + '</b>' + (x.src ? '<div class="meta"><span>' + esc(x.src) + '</span></div>' : '') + '<div class="meta">' + meta + '</div>' + (x.stack ? '<pre>' + esc(x.stack) + '</pre>' : '') + '</div>';
  }

  function render() {
    document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    const list = (data[tab] || []).slice().sort((a, b) => b.t - a.t);
    if (!list.length) { $('list').innerHTML = '<p class="muted">Nothing here yet.</p>'; return; }
    let h = '', last = '';
    for (const x of list) { const d = day(x.t); if (d !== last) { h += '<h2>' + esc(d) + '</h2>'; last = d; } h += item(x); }
    $('list').innerHTML = h;
  }

  async function load() {
    if (!key) return;
    status('Loading…');
    try {
      [data.feedback, data.errors] = await Promise.all([get('/api/feedback'), get('/api/log-error')]);
      $('login').classList.add('hide'); $('out').classList.remove('hide');
      status(data.feedback.length + ' feedback messages, ' + data.errors.length + ' error reports.');
      render();
    } catch (e) {
      if (e.message === 'forbidden') { forget(); status('That key was not accepted. Check ERROR_LOG_KEY in Netlify.'); }
      else status(e.message === 'Failed to fetch' ? 'Could not reach the server.' : e.message);
    }
  }

  function forget() {
    key = ''; localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
    $('out').classList.add('hide'); $('login').classList.remove('hide'); $('list').innerHTML = '';
  }

  $('login').addEventListener('submit', (e) => {
    e.preventDefault();
    key = $('key').value.trim(); $('key').value = '';
    if (!key) return;
    ($('remember').checked ? localStorage : sessionStorage).setItem(KEY, key);
    load();
  });
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
  $('reload').addEventListener('click', load);
  $('forget').addEventListener('click', () => { forget(); status('Key forgotten on this device.'); });
  load();
})();
