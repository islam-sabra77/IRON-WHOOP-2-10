// IRON reports page: anonymous user counts, in-app feedback and error reports for the site owner.
// The report key is sent in a header (never in the address) and is kept only if "Remember" is ticked.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'iron-admin-key';
  let key = localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || '';
  let tab = 'feedback';
  const data = { feedback: null, errors: null, usage: null, ai: null, accts: null };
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

  const num = (n) => Number(n || 0).toLocaleString();
  const stat = (n, label) => '<div class="stat"><b>' + esc(num(n)) + '</b><span>' + esc(label) + '</span></div>';
  const shortDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString([], { day: 'numeric', month: 'short' });

  function bars(daily) {
    const max = Math.max(1, ...daily.map((x) => x.n));
    return '<div class="bars" role="img" aria-label="Phones active each day for the last 30 days">' +
      daily.map((x) => '<i' + (x.n ? '' : ' class="zero"') + ' style="height:' + Math.max(4, Math.round((x.n / max) * 100)) + '%" title="' + esc(shortDay(x.day) + ': ' + x.n) + '"></i>').join('') +
      '</div><div class="axis"><span>' + esc(shortDay(daily[0].day)) + '</span><span>Today</span></div>';
  }

  // How many people use IRON: anonymous counts only, never names or ids.
  function renderUsers() {
    const u = data.usage, el = $('users');
    if (!u || !u.devices) { el.innerHTML = '<h3>Users</h3><p class="note">The user count is not available yet. It appears after the latest version is published.</p>'; return; }
    const d = u.devices, w = u.whoop || {};
    el.innerHTML = '<h3>Users</h3><p class="note">Anonymous counts: each phone and WHOOP account is counted once, with no names or emails. ' +
      (u.since ? 'Counting since ' + esc(day(u.since + 'T12:00:00Z')) + '.' : 'Counting starts when the first phone opens the new version.') + '</p>' +
      '<div class="row-h">Phones using IRON</div><div class="stats">' + stat(d.today, 'Today') + stat(d.d7, 'Last 7 days') + stat(d.d30, 'Last 30 days') + stat(d.total, 'All time') + '</div>' +
      '<div class="row-h">WHOOP accounts</div><div class="stats">' + stat(w.d7, 'Last 7 days') + stat(w.d30, 'Last 30 days') + stat(w.total, 'All time') + stat(w.connectedNow, 'Connected now') + '</div>' +
      (d.daily && d.daily.length ? '<div class="row-h">Phones active each day</div>' + bars(d.daily) : '');
  }



  // ---------- Accounts: every IRON account, with its plan. Setting one to Paid turns AI on for that person. ----------
  let accQ = '';
  function accRow(a) {
    return '<tr data-id="' + esc(a.id) + '"><td class="nm">' + esc(a.username) + '<div class="meta"><span>' + esc(a.email) + '</span></div></td>' +
      '<td>' + (a.joined ? esc(day(a.joined)) : '') + '</td><td class="muted">' + (a.lastSignIn ? esc(day(a.lastSignIn)) : '') + '</td>' +
      '<td>' + (a.confirmed ? '<span class="ok-t">Yes</span>' : '<span class="no-t">Not yet</span>') + '</td>' +
      '<td>' + (a.limit > 0 ? esc(a.used) + ' of ' + esc(a.limit) : '<span class="muted">Coming soon</span>') + '</td>' +
      '<td><select data-acc="plan" aria-label="Plan for ' + esc(a.username) + '"><option value="free"' + (a.plan === 'paid' ? '' : ' selected') + '>Free</option><option value="paid"' + (a.plan === 'paid' ? ' selected' : '') + '>Paid</option></select></td></tr>';
  }
  function renderAccts() {
    const d = data.accts, el = $('accts');
    if (!d || !Array.isArray(d.accounts)) { el.innerHTML = '<h3>Accounts</h3><p class="note">The account list is not available yet. It appears after the latest version is published.</p>'; return; }
    const q = accQ.trim().toLowerCase(), list = q ? d.accounts.filter((a) => a.username.toLowerCase().includes(q)) : d.accounts;
    el.innerHTML = '<h3>Accounts</h3><p class="note">Everyone with an IRON account, newest first. Emails are shown shortened. Set an account to Paid to turn AI on for that person, your own included; Free shows AI as Coming soon.</p>' +
      '<div class="stats">' + stat(d.total, 'Accounts') + stat(d.confirmed, 'Email confirmed') + stat(d.paid, 'Paid') + stat(d.total - d.paid, 'Free') + '</div>' +
      '<input class="acc-search" id="acc-q" type="search" placeholder="Search by username" aria-label="Search accounts by username" value="' + esc(accQ) + '" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      (list.length ? '<div class="ai-wrap"><table class="ai-t"><thead><tr><th>Account</th><th>Joined</th><th>Last sign-in</th><th>Email confirmed</th><th>AI this month</th><th>Plan</th></tr></thead><tbody>' + list.map(accRow).join('') + '</tbody></table></div>' : '<p class="note">' + (q ? 'No account matches that username.' : 'No accounts yet.') + '</p>') +
      (d.more ? '<p class="note">' + esc(d.more) + ' older accounts are not shown.</p>' : '') + '<p class="note" id="acc-msg" role="status"></p>';
  }
  async function loadAccts() {
    try { data.accts = await get('/api/ai-usage?view=accounts'); } catch (e) { data.accts = null; }
    renderAccts();
  }
  $('accts').addEventListener('input', (e) => {
    if (e.target.id !== 'acc-q') return;
    accQ = e.target.value; const pos = e.target.selectionStart; renderAccts();
    const i = $('acc-q'); i.focus(); try { i.setSelectionRange(pos, pos); } catch (er) { /* not a text field */ }
  });
  $('accts').addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-acc="plan"]'); if (!sel) return;
    const id = sel.closest('tr').dataset.id, m = () => $('acc-msg');
    sel.disabled = true; if (m()) m().textContent = 'Saving…';
    try { await post('/api/ai-usage', { action: 'user', id, plan: sel.value }); await loadAccts(); await loadAi(); if (m()) m().textContent = 'Saved: ' + id.slice(2) + ' is now ' + (sel.value === 'paid' ? 'Paid' : 'Free') + '.'; }
    catch (err) { sel.disabled = false; if (m()) m().textContent = err.message; }
  });

  // ---------- AI usage: each person's monthly uses and cost, and the controls for the allowance ----------
  // Cost is the model's list price from the tokens each call used. On Netlify's AI credits that is about
  // 180 credits per USD, at USD 0.01 a credit; with your own Anthropic key you pay the list price itself.
  const CREDITS_PER_USD = 180, CREDIT_USD = 0.01, SAR = 3.75;
  const sarNetlify = (usd) => usd * CREDITS_PER_USD * CREDIT_USD * SAR, sarOwn = (usd) => usd * SAR;
  const sar = (v) => 'SAR ' + (v < 10 ? v.toFixed(2) : Math.round(v).toLocaleString());
  const FEAT = { ask: ['chat', 'chat'], meal: ['meal photo', 'meal photos'], inbody: ['InBody read', 'InBody reads'], coach: ['coach review', 'coach reviews'], plan: ['AI plan', 'AI plans'] };
  const PLAN = { guest: 'Guest', free: 'Free', paid: 'Paid' };
  let aiMonth = null;
  const monthName = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString([], { month: 'long', year: 'numeric' });
  const shiftMonth = (m, d) => { const [y, mo] = m.split('-').map(Number), t = new Date(Date.UTC(y, mo - 1 + d, 15)); return t.toISOString().slice(0, 7); };

  async function post(path, body) {
    const r = await fetch(path, { method: 'POST', cache: 'no-store', headers: { 'x-iron-admin': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error({ no_account: 'There is no account with that username.', bad_id: 'Check the username.', guest_plan: 'A guest needs an account before they can be on the paid plan.', forbidden: 'That key was not accepted.' }[j.error] || 'The server answered ' + r.status + '.');
    return j;
  }

  function aiRow(u) {
    const pct = u.limit > 0 ? Math.min(100, Math.round((u.used / u.limit) * 100)) : 100, cls = u.used >= u.limit ? 'full' : pct >= 80 ? 'near' : '';
    const by = Object.entries(u.by || {}).map(([k, n]) => n + ' ' + (FEAT[k] ? FEAT[k][n === 1 ? 0 : 1] : k)).join(', ');
    const planCell = u.kind === 'guest' ? '<span class="pl guest">Guest</span>' : '<select data-f="plan" aria-label="Plan"><option value="free"' + (u.plan === 'free' ? ' selected' : '') + '>Free</option><option value="paid"' + (u.plan === 'paid' ? ' selected' : '') + '>Paid</option></select>';
    return '<tr data-id="' + esc(u.id) + '"><td class="nm">' + esc(u.label) + (by ? '<div class="meta"><span>' + esc(by) + '</span></div>' : '') + '</td><td>' + planCell + '</td>' +
      '<td><b>' + esc(u.used) + '</b> of ' + esc(u.limit) + (u.extra ? ' <span class="muted">(+' + esc(u.extra) + ')</span>' : '') + '<div class="meter"><i class="' + cls + '" style="width:' + pct + '%"></i></div></td>' +
      '<td>' + esc(sar(sarNetlify(u.usd))) + '</td><td class="muted">' + (u.last ? esc(day(u.last)) : '') + '</td>' +
      '<td><input type="number" min="0" data-f="extra" placeholder="0" value="' + (u.extra || '') + '" aria-label="Extra uses this month"></td>' +
      '<td><input type="number" min="0" data-f="limit" placeholder="plan" value="' + (u.custom ? esc(u.limit - (u.extra || 0)) : '') + '" aria-label="Own monthly limit"></td>' +
      '<td><button type="button" data-ai="saveuser">Save</button></td></tr>';
  }

  function renderAi() {
    const a = data.ai, el = $('ai');
    if (!a || !a.tiers) { el.innerHTML = '<h3>AI usage</h3><p class="note">AI usage per person is not available yet. It appears after the latest version is published.</p>'; return; }
    const t = a.totals, b = a.brake;
    el.innerHTML = '<h3>AI usage</h3><p class="note">Each person\u2019s AI uses this month and what they cost. Accounts show by username, people without an account as a guest phone. Costs are estimates from the tokens each answer used.</p>' +
      '<div class="mon"><button type="button" class="ghost" data-ai="prev" aria-label="Previous month">\u2039</button><b>' + esc(monthName(a.month)) + '</b><button type="button" class="ghost" data-ai="next" aria-label="Next month">\u203a</button></div>' +
      '<div class="stats">' + stat(t.people, 'People using AI') + stat(t.uses, 'AI uses') + stat(t.atLimit, 'At their limit') + '<div class="stat"><b>' + esc(sar(sarNetlify(t.usd))) + '</b><span>Cost on Netlify credits</span></div></div>' +
      '<p class="note">About ' + esc(num(Math.round(t.usd * CREDITS_PER_USD))) + ' Netlify AI credits. With your own Anthropic key the same use would cost about ' + esc(sar(sarOwn(t.usd))) + '.' + (a.shared ? ' Translations, which count for nobody, cost ' + esc(sar(sarNetlify(a.shared.usd))) + ' of that.' : '') + '</p>' +
      '<div class="row-h">Monthly AI uses per plan</div><p class="note">A plan set to 0 sees the AI features as Coming soon and can\u2019t use them. To let one person in now, set their plan to Paid below.</p><form class="ctl" id="ai-tiers">' +
      ['guest', 'free', 'paid'].map((p) => '<label>' + PLAN[p] + '<input type="number" min="0" name="' + p + '" value="' + esc(a.tiers[p]) + '"></label>').join('') + '<button type="submit">Save</button></form>' +
      '<div class="row-h">Monthly brake for everyone</div><p class="note">The most AI calls the whole app makes in a month, whatever anyone has left. ' + esc(num(b.used)) + ' of ' + esc(num(b.cap)) + ' used this month.' + (b.set ? '' : ' Now the default from AI_MONTHLY_CAP.') + '</p>' +
      '<form class="ctl" id="ai-brake"><label>AI calls a month<input type="number" min="0" class="wide" name="cap" value="' + esc(b.set || '') + '" placeholder="' + esc(b.env) + '"></label><button type="submit">Save</button></form>' +
      (a.video ? '<div class="row-h">Client videos</div><p class="note">' + (a.video.on ? esc(a.video.used) + ' of ' + esc(a.video.cap) + ' GB sent this month.' : 'Storage isn\u2019t set up yet, so nobody sees videos.') + (a.video.who === 'off' ? ' Off for everyone.' : ' Paid only stops new videos; sent ones stay until their 30 days are over.') + '</p><form class="ctl" id="ai-video"><label>Who can send<select name="who" class="wide">' + [['off', 'Nobody, for now'], ['coach', 'If the coach is on Paid'], ['client', 'If the client is on Paid'], ['free', 'Everyone, free']].filter((x) => x[0] !== 'free' || a.video.who === 'free').map((x) => '<option value="' + x[0] + '"' + (a.video.who === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label><label>GB a month<input type="number" min="0" class="wide" name="gb" value="' + esc(a.video.gb || '') + '" placeholder="' + esc(a.video.env) + '"></label><button type="submit">Save</button></form>' : '') +
      '<div class="row-h">Change one account</div><form class="ctl" id="ai-find"><label>Username<input class="wide" name="username" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Plan<select name="plan" class="wide"><option value="">No change</option><option value="free">Free</option><option value="paid">Paid</option></select></label><label>Extra this month<input type="number" min="0" name="extra"></label><button type="submit">Save</button></form>' +
      '<div class="row-h">People this month</div>' +
      (a.users.length ? '<div class="ai-wrap"><table class="ai-t"><thead><tr><th>Person</th><th>Plan</th><th>Uses</th><th>Cost</th><th>Last used</th><th>Extra</th><th>Own limit</th><th></th></tr></thead><tbody>' + a.users.map(aiRow).join('') + '</tbody></table></div>' + (a.more ? '<p class="note">' + esc(a.more) + ' more people are not shown.</p>' : '') : '<p class="note">Nobody has used AI this month yet.</p>') +
      '<p class="note" id="ai-msg" role="status"></p>';
  }
  const aiMsg = (t) => { const m = $('ai-msg'); if (m) m.textContent = t; };
  async function loadAi() {
    try { data.ai = await get('/api/ai-usage' + (aiMonth ? '?month=' + aiMonth : '')); aiMonth = data.ai.month; } catch (e) { data.ai = null; }
    renderAi();
  }
  $('ai').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-ai]'); if (!btn) return;
    if (btn.dataset.ai === 'prev' || btn.dataset.ai === 'next') { aiMonth = shiftMonth(aiMonth, btn.dataset.ai === 'prev' ? -1 : 1); loadAi(); return; }
    if (btn.dataset.ai === 'saveuser') {
      const tr = btn.closest('tr'), body = { action: 'user', id: tr.dataset.id }, f = (n) => tr.querySelector('[data-f="' + n + '"]');
      if (f('plan')) body.plan = f('plan').value;
      body.extra = f('extra').value === '' ? 0 : +f('extra').value;
      body.limit = f('limit').value === '' ? null : +f('limit').value;
      aiMsg('Saving…');
    try { await post('/api/ai-usage', body); await loadAi(); aiMsg('Saved.'); } catch (err) { aiMsg(err.message); }
    }
  });
  $('ai').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, v = (n) => f.elements[n] && f.elements[n].value;
    let body = null;
    if (f.id === 'ai-tiers') body = { action: 'tiers', guest: +v('guest'), free: +v('free'), paid: +v('paid') };
    if (f.id === 'ai-brake') body = { action: 'brake', cap: v('cap') === '' ? 0 : +v('cap') };
    if (f.id === 'ai-video') body = { action: 'video', who: v('who'), gb: v('gb') === '' ? 0 : +v('gb') };
    if (f.id === 'ai-find') { if (!v('username').trim()) return; body = { action: 'user', username: v('username').trim() }; if (v('plan')) body.plan = v('plan'); if (v('extra') !== '') body.extra = +v('extra'); }
    if (!body) return;
    aiMsg('Saving…');
    try { await post('/api/ai-usage', body); await loadAi(); aiMsg('Saved.'); } catch (err) { aiMsg(err.message); }
  });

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
      [data.feedback, data.errors, data.usage] = await Promise.all([get('/api/feedback'), get('/api/log-error'), get('/api/usage').catch(() => null)]);
      $('login').classList.add('hide'); $('out').classList.remove('hide');
      status(data.feedback.length + ' feedback messages, ' + data.errors.length + ' error reports.');
      renderUsers(); render(); loadAccts(); loadAi();
    } catch (e) {
      if (e.message === 'forbidden') { forget(); status('That key was not accepted. Check ERROR_LOG_KEY in Netlify.'); }
      else status(e.message === 'Failed to fetch' ? 'Could not reach the server.' : e.message);
    }
  }

  function forget() {
    key = ''; localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
    $('out').classList.add('hide'); $('login').classList.remove('hide'); $('list').innerHTML = ''; $('users').innerHTML = ''; $('ai').innerHTML = ''; data.ai = null; aiMonth = null; $('accts').innerHTML = ''; data.accts = null; accQ = '';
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
