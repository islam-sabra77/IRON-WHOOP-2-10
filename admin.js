// IRON reports page: who uses IRON, what AI costs, and what users report, for the site owner.
// The overview holds counts only. Usernames show only in the two lists under People and AI, which start closed.
// The report key is sent in a header (never in the address) and is kept only if "Remember" is ticked.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'iron-admin-key', DAY = 864e5;
  let key = localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || '';
  const data = { feedback: null, errors: null, usage: null, ai: null, aiPrev: null, aiNow: null, accts: null, live: '' };
  const ui = { tab: 'over', chart: 'devices', day: null, list: 'errors', days: 7, kind: '', open: new Set() };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => Number(n || 0).toLocaleString('en');
  const many = (n, one, more) => num(n) + ' ' + (n === 1 ? one : more || one + 's');
  const day = (t) => new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  const time = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const shortDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const longDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const status = (s) => { $('status').textContent = s; };
  const vs = (now, was, then) => (was == null ? '' : now === was ? 'Same as ' + then : (now > was ? '+' : '\u2212') + num(Math.abs(now - was)) + ' on ' + then);

  async function get(path) {
    const r = await fetch(path, { cache: 'no-store', headers: { 'x-iron-admin': key } });
    if (r.status === 403) throw new Error('forbidden');
    if (r.status === 429) throw new Error('Too many tries. Wait a minute and refresh.');
    if (!r.ok) throw new Error('The server answered ' + r.status + '.');
    return r.json();
  }
  async function post(path, body) {
    const r = await fetch(path, { method: 'POST', cache: 'no-store', headers: { 'x-iron-admin': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error({ no_account: 'There is no account with that username.', bad_id: 'Check the username.', bad_limit: 'Enter a number of 1 or more.', guest_plan: 'A guest needs an account before they can be on the paid plan.', forbidden: 'That key was not accepted.' }[j.error] || 'The server answered ' + r.status + '.');
    return j;
  }

  // ---------- pieces ----------
  const st = (v, label, sub) => '<div class="st"><span class="lb">' + esc(label) + '</span><b class="val">' + (typeof v === 'number' ? esc(num(v)) : v) + '</b>' + (sub ? '<span class="dl">' + esc(sub) + '</span>' : '') + '</div>';
  const tile = (v, label, sub, extra) => '<div class="card tile"><span class="lb">' + esc(label) + '</span><b class="val">' + v + '</b>' + (extra || '') + '<span class="dl">' + esc(sub || '\u00a0') + '</span></div>';
  const meter = (n, cap) => { const p = cap > 0 ? Math.min(100, (n / cap) * 100) : 100; return '<div class="meter"><i class="' + (p >= 100 ? 'full' : p >= 80 ? 'near' : '') + '" style="width:' + (n > 0 ? Math.max(2, p) : 0) + '%"></i></div>'; };
  // A section keeps the state it has on screen: the toggle event comes a moment after the click, and a redraw in between must not close it again.
  const isOpen = (id) => { const d = document.querySelector('[data-fold="' + id + '"]'); return d ? d.open : ui.open.has(id); };
  const fold = (id, title, body) => '<details data-fold="' + id + '"' + (isOpen(id) ? ' open' : '') + '><summary>' + esc(title) + '</summary><div class="bd">' + body + '</div></details>';
  const rows = (list) => '<dl class="rows">' + list.map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl>';
  const seg = (name, now, list, cls) => '<div class="seg ' + (cls || '') + '" role="group">' + list.map((x) => '<button type="button" data-' + name + '="' + esc(x[0]) + '" aria-pressed="' + (String(now) === String(x[0])) + '">' + esc(x[1]) + '</button>').join('') + '</div>';
  const members = (w) => num(w.connected.members) + (w.connected.unknown ? '+' : '') + '<small>of ' + num(w.limit) + '</small>'; // "+": some logins have no known owner yet
  const missing = (title) => '<div class="hd"><h2>' + title + '</h2></div><p class="msg">These numbers couldn\u2019t be loaded. Refresh to try again.</p>';
  document.addEventListener('toggle', (e) => { const id = e.target.dataset && e.target.dataset.fold; if (id) ui.open[e.target.open ? 'add' : 'delete'](id); }, true);

  // ---------- counting what the lists hold ----------
  const inDays = (list, get, from, to) => { const now = Date.now(); return list.filter((x) => { const age = now - get(x); return age >= to * DAY && age < from * DAY; }); };
  const week = (list, get) => inDays(list, get, 7, 0), weekBefore = (list, get) => inDays(list, get, 14, 7);
  const at = (x) => x.t;
  // the server keeps only the latest reports: a full list may have lost the week before
  const reaches = (list, cap, days) => list.length < cap || Date.now() - Math.min(...list.map(at)) >= days * DAY;

  // The same problem, however many times it was reported: numbers in the text don't make it a different one.
  function groupErrors(list) {
    const by = new Map();
    for (const x of list) {
      const k = String(x.msg || '').replace(/\d+/g, '#') + '|' + String(x.src || '').replace(/^https?:\/\/[^/]+\//, '').replace(/[?#].*$/, '').replace(/:\d+$/, '');
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(x);
    }
    return [...by.values()].map((l) => { l.sort((a, b) => b.t - a.t); return { n: l.length, last: l[0], first: l[l.length - 1], newest: !!data.live && l.some((x) => x.v && data.live.endsWith(x.v.replace(/^iron-/, ''))), all: l }; }).sort((a, b) => b.n - a.n || b.last.t - a.last.t);
  }
  function phoneOf(ua) {
    const s = String(ua || ''), v = s.match(/OS (\d+)[_.](\d+)/);
    if (/iPhone|iPad/.test(s)) return (/iPad/.test(s) ? 'iPad' : 'iPhone') + (v ? ', iOS ' + v[1] + '.' + v[2] : '');
    const a = s.match(/Android (\d+)/); if (a) return 'Android ' + a[1];
    return /Macintosh/.test(s) ? 'Mac' : /Windows/.test(s) ? 'Windows' : '';
  }

  // ---------- Overview ----------
  function changes() {
    const out = [], u = data.usage, a = data.accts, add = (b, t, act) => out.push({ b, t, act });
    if (u && u.whoop) {
      const w = u.whoop, c = w.connected, left = w.limit - c.members;
      if (c.unknown) add('WHOOP', 'at least ' + many(c.members, 'member') + '. ' + many(c.unknown, 'login') + (c.unknown === 1 ? ' has' : ' have') + ' no known owner yet' + (c.unknownWeek ? ', and ' + num(c.unknownWeek) + (c.unknownWeek === 1 ? ' was' : ' were') + ' used this week' : '') + ', so there can be more. IRON asks WHOOP about them one at a time.', true);
      if (left <= Math.max(2, w.limit * 0.2)) add('WHOOP places', left > 0 ? (c.unknown ? 'at most ' : 'only ') + many(left, 'place') + ' left of ' + num(w.limit) + '.' : 'all ' + num(w.limit) + ' are taken, so nobody new can connect.', true);
      if (c.idle) add('WHOOP', many(c.idle, 'connected member hasn\u2019t', 'connected members haven\u2019t') + ' used it in IRON for 30 days.', true);
    }
    if (data.errors) {
      const e = week(data.errors, at), top = groupErrors(e)[0], was = reaches(data.errors, 200, 14) ? weekBefore(data.errors, at).length : null;
      add('Errors', !e.length ? 'none reported.' : many(e.length, 'report') + (was == null ? '' : ', ' + (was === e.length ? 'the same as' : was < e.length ? 'up from ' + num(was) : 'down from ' + num(was)) + ' the week before') + '.' + (top.n > 1 ? ' One problem makes up ' + num(top.n) + ' of them' + (data.live ? (top.newest ? ' and is still in the latest version.' : ', not in the latest version so far.') : '.') : ''), top && top.n > 1 && top.newest);
    }
    if (data.feedback) {
      const f = week(data.feedback, at), n = (k) => f.filter((x) => x.kind === k).length, parts = [n('problem') && many(n('problem'), 'problem'), n('idea') && many(n('idea'), 'idea'), n('love') && many(n('love'), 'compliment')].filter(Boolean);
      add('Feedback', (parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' and $1') + ' from users.' : 'nothing new.'), n('problem') > 0);
    }
    if (u && u.devices) { const d = u.devices; add('Phones', num(d.d7) + ' used IRON' + (d.prev7 == null ? '' : ', ' + (d.d7 === d.prev7 ? 'the same as' : (d.d7 > d.prev7 ? 'up from ' : 'down from ') + num(d.prev7)) + ' the week before') + '. ' + (d.new7 ? num(d.new7) + (d.new7 === 1 ? ' was' : ' were') + ' new.' : 'None were new.')); }
    if (a) { const n = week(a.accounts, (x) => x.joined).length, wait = a.total - a.confirmed; add('Accounts', (n ? num(n) + ' new' : 'none new') + ', ' + num(a.total) + ' in total.' + (wait ? ' ' + num(wait) + (wait === 1 ? ' hasn\u2019t' : ' haven\u2019t') + ' confirmed their email yet.' : '')); }
    const ai = data.aiNow; if (ai && ai.brake.cap && ai.brake.used >= ai.brake.cap * 0.8) add('AI budget', num(ai.brake.used) + ' of ' + num(ai.brake.cap) + ' calls are used this month.', true);
    return out.sort((x, y) => !!y.act - !!x.act);
  }

  function chart(which) {
    const src = data.usage && data.usage[which], daily = (src && src.daily) || [], one = which === 'devices' ? 'phone' : 'member';
    if (!daily.length) return '<p class="read">Counting starts when the first phone opens IRON.</p>';
    const max = Math.max(1, ...daily.map((x) => x.n)), step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 1e5].find((s) => max / s <= 4) || max, top = Math.ceil(max / step) * step;
    const sel = daily.find((x) => x.day === ui.day) || daily[daily.length - 1], today = daily[daily.length - 1].day, name = (d) => (d === today ? 'Today' : longDay(d));
    const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
    const h = (n) => (n / top) * 132;
    return '<p class="read" role="status"><b>' + esc(name(sel.day)) + ':</b> ' + many(sel.n, one) + (sel.day === today ? ' so far' : '') + (sel.fresh ? ', ' + num(sel.fresh) + ' new' : '') + '</p>' +
      '<div class="plot">' + ticks.map((v) => '<div class="gl" style="bottom:' + (v / top) * 100 + '%"><span>' + num(v) + '</span></div>').join('') + '<div class="cols">' +
      daily.map((x) => { const back = x.n - x.fresh; return '<button type="button" data-day="' + x.day + '" aria-pressed="' + (x.day === ui.day) + '" aria-label="' + esc(name(x.day) + ': ' + many(x.n, one) + ', ' + x.fresh + ' new') + '">' + (x.fresh ? '<i class="new" style="height:' + Math.max(2, h(x.fresh) - (back ? 2 : 0)) + 'px"></i>' : '') + (back ? '<i style="height:' + h(back) + 'px"></i>' : '') + '</button>'; }).join('') +
      '</div></div><div class="ax"><span>' + esc(shortDay(daily[0].day)) + '</span>' + (daily.length > 8 ? '<span>' + esc(shortDay(daily[Math.floor((daily.length - 1) / 2)].day)) + '</span>' : '') + '<span>Today</span></div>' +
      '<div class="lg"><span><i></i>Came back</span><span><i class="new"></i>First time</span></div>' +
      fold('chart', 'Show as a table', '<div class="scroll"><table><thead><tr><th>Day</th><th>' + (which === 'devices' ? 'Phones' : 'WHOOP members') + '</th><th>First time</th></tr></thead><tbody>' + daily.slice().reverse().map((x) => '<tr><td>' + esc(name(x.day)) + '</td><td>' + num(x.n) + '</td><td>' + num(x.fresh) + '</td></tr>').join('') + '</tbody></table></div>');
  }

  function renderOver() {
    const u = data.usage, d = u && u.devices, w = u && u.whoop, a = data.accts, ai = data.aiNow, dash = '\u2013';
    const nNew = a ? week(a.accounts, (x) => x.joined).length : 0, list = changes();
    const cell = (n, was, then) => '<td><b>' + num(n) + '</b><span>' + (was == null ? '\u00a0' : num(was) + ' ' + then) + '</span></td>';
    const line = (name, x) => '<tr><td>' + name + '</td>' + cell(x.today, x.yesterday, 'before') + cell(x.d7, x.prev7, 'before') + cell(x.d30, x.prev30, 'before') + '</tr>';
    $('p-over').innerHTML =
      '<div class="card" id="week"><div class="hd"><h2>This week</h2><span class="sm">Last 7 days</span></div>' + (list.length ? '<ul class="sum">' + list.map((x) => '<li><i class="' + (x.act ? 'act' : '') + '"></i><span><b>' + esc(x.b) + ':</b> ' + esc(x.t) + '</span></li>').join('') + '</ul>' : '<p class="msg">Loading\u2026</p>') + '</div>' +
      '<div class="g4 out" id="tiles">' +
      tile(w ? members(w) : dash, 'WHOOP members', w ? (w.limit > w.connected.members ? (w.connected.unknown ? 'At most ' : '') + many(w.limit - w.connected.members, 'place') + ' left' : 'No places left') : '', w ? meter(w.connected.members, w.limit) : '') +
      tile(a ? num(a.total) : dash, 'Accounts', a ? (nNew ? '+' + num(nNew) + ' this week' : 'None new this week') : '') +
      tile(d ? num(d.d7) : dash, 'Phones this week', d ? vs(d.d7, d.prev7, 'last week') || many(d.new7, 'new one') : '') +
      tile(ai ? num(ai.totals.uses) : dash, 'AI uses this month', ai ? 'About ' + sar(sarNetlify(ai.totals.usd)) : '') + '</div>' +
      '<div class="card" id="daily"><div class="hd"><h2>Active each day</h2>' + seg('chart', ui.chart, [['devices', 'Phones'], ['whoop', 'WHOOP']]) + '</div>' + (u ? chart(ui.chart) : '<p class="msg">These numbers couldn\u2019t be loaded. Refresh to try again.</p>') + '</div>' +
      (u ? '<div class="card" id="active"><div class="hd"><h2>Active in total</h2><span class="sm">' + (u.since ? 'Counted since ' + esc(shortDay(u.since)) : '') + '</span></div><table class="cmp"><thead><tr><th></th><th>Today</th><th>7 days</th><th>30 days</th></tr></thead><tbody>' + line('Phones', d) + line('WHOOP members', w) + '</tbody></table></div>' : '');
  }

  // ---------- People ----------
  function renderWhoop() {
    const w = data.usage && data.usage.whoop, el = $('whoop');
    if (!w) { el.innerHTML = missing('WHOOP members'); return; }
    const c = w.connected;
    el.innerHTML = '<div class="hd"><h2>WHOOP members</h2><span class="sm">' + (c.unknown ? 'At least, each once' : 'Each person once') + '</span></div><div class="g3">' +
      st(members(w), 'Connected') + st(c.week, 'Used, 7 days') + st(c.idle, 'Idle, 30 days') + '</div>' +
      rows([['Their logins, on all phones and browsers', num(c.logins)]].concat(c.unknown ? [['Other logins, owner not known', num(c.unknown) + (c.unknownLast ? ', last used ' + day(c.unknownLast) : '')]] : [], c.unknownWeek ? [['Of those, used this week', num(c.unknownWeek)]] : [], c.ended ? [['Logins that ended', num(c.ended)]] : [], c.leaving ? [['Disconnects WHOOP hasn\u2019t confirmed', num(c.leaving)]] : [], [['Every member seen so far', num(w.total)]])) +
      fold('limit', 'Change the member limit', '<form class="ctl" id="wlimit"><label>Members WHOOP allows<input type="number" min="1" name="limit" class="wide" value="' + esc(w.limit) + '"></label><button type="submit" class="btn">Save</button></form>') + '<p class="msg" id="w-msg" role="status" hidden></p>';
  }
  $('whoop').addEventListener('submit', async (e) => {
    e.preventDefault(); const say = (t) => { const m = $('w-msg'); m.hidden = false; m.textContent = t; };
    try { const j = await post('/api/usage', { whoopLimit: +e.target.elements.limit.value }); data.usage.whoop.limit = j.whoopLimit; renderWhoop(); renderOver(); say('Saved.'); } catch (err) { say(err.message); }
  });

  function renderPhones() {
    const d = data.usage && data.usage.devices, el = $('phones');
    if (!d) { el.innerHTML = missing('Phones this week'); return; }
    const back = d.d7 - d.new7;
    el.innerHTML = '<div class="hd"><h2>Phones this week</h2><span class="sm">' + many(d.d7, 'phone or browser', 'phones and browsers') + '</span></div>' +
      (d.d7 ? '<div class="split" role="img" aria-label="' + esc(back + ' came back, ' + d.new7 + ' for the first time') + '">' + (back ? '<i style="flex:' + back + '">' + num(back) + '</i>' : '') + (d.new7 ? '<i class="new" style="flex:' + d.new7 + '">' + num(d.new7) + '</i>' : '') + '</div><div class="lg"><span><i></i>Came back</span><span><i class="new"></i>First time</span></div>' : '') +
      rows([].concat(d.newPrev7 == null ? [] : [['First time, the week before', num(d.newPrev7)]], [['Every phone and browser so far', num(d.total)]], d.once ? [['Opened once, not counted', num(d.once)]] : []));
  }

  // Accounts: every IRON account, with its plan. Setting one to Paid turns AI on for that person.
  let accQ = '';
  function accRow(a) {
    return '<tr data-id="' + esc(a.id) + '"><td class="nm">' + esc(a.username) + '<span>' + esc(a.email) + '</span></td>' +
      '<td><select data-acc="plan" aria-label="Plan for ' + esc(a.username) + '"><option value="free"' + (a.plan === 'paid' ? '' : ' selected') + '>Free</option><option value="paid"' + (a.plan === 'paid' ? ' selected' : '') + '>Paid</option></select></td>' +
      '<td>' + (a.limit > 0 ? esc(a.used) + ' of ' + esc(a.limit) : '<span class="muted">Off</span>') + '</td><td>' + (a.joined ? esc(day(a.joined)) : '') + '</td><td class="muted">' + (a.lastSignIn ? esc(day(a.lastSignIn)) : '') + '</td><td>' + (a.confirmed ? 'Yes' : '<span class="muted">Not yet</span>') + '</td></tr>';
  }
  function renderAccts() {
    const d = data.accts, el = $('accts');
    if (!d) { el.innerHTML = missing('Accounts'); return; }
    const q = accQ.trim().toLowerCase(), list = q ? d.accounts.filter((a) => a.username.toLowerCase().includes(q)) : d.accounts, joined = (x) => x.joined;
    const now = week(d.accounts, joined).length, was = weekBefore(d.accounts, joined).length;
    el.innerHTML = '<div class="hd"><h2>Accounts</h2><span class="sm">' + num(d.total) + ' in total</span></div><div class="g3">' + st(now, 'New, 7 days', num(was) + ' before') + st(d.confirmed, 'Confirmed', num(d.total - d.confirmed) + ' waiting') + st(d.paid, 'On Paid', num(d.total - d.paid) + ' on Free') + '</div>' +
      fold('accts', 'See and change accounts', '<input class="full" id="acc-q" type="search" placeholder="Search by username" aria-label="Search accounts by username" value="' + esc(accQ) + '" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      (list.length ? '<div class="scroll"><table class="list"><thead><tr><th>Account</th><th>Plan</th><th>AI uses</th><th>Joined</th><th>Last sign-in</th><th>Confirmed</th></tr></thead><tbody>' + list.map(accRow).join('') + '</tbody></table></div>' : '<p class="msg">' + (q ? 'No account matches that username.' : 'No accounts yet.') + '</p>') +
      (d.more ? '<p class="msg">' + esc(d.more) + ' older accounts are not shown.</p>' : '') + '<p class="msg" id="acc-msg" role="status">Paid turns AI on for that person.</p>');
  }
  async function loadAccts() { const a = await get('/api/ai-usage?view=accounts').catch(() => null); data.accts = a && Array.isArray(a.accounts) ? a : null; renderAccts(); renderOver(); }
  $('accts').addEventListener('input', (e) => {
    if (e.target.id !== 'acc-q') return;
    accQ = e.target.value; const pos = e.target.selectionStart; renderAccts();
    const i = $('acc-q'); i.focus(); try { i.setSelectionRange(pos, pos); } catch { /* not a text field */ }
  });
  $('accts').addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-acc="plan"]'); if (!sel) return;
    const id = sel.closest('tr').dataset.id, say = (t) => { const m = $('acc-msg'); if (m) m.textContent = t; };
    sel.disabled = true; say('Saving…');
    try { await post('/api/ai-usage', { action: 'user', id, plan: sel.value }); await loadAccts(); await loadAi(); say('Saved: ' + id.slice(2) + ' is now ' + (sel.value === 'paid' ? 'Paid' : 'Free') + '.'); }
    catch (err) { sel.disabled = false; say(err.message); }
  });

  // ---------- AI: uses, cost and the controls for the allowance ----------
  // Cost is the model's list price from the tokens each call used. On Netlify's AI credits that is about
  // 180 credits per USD, at USD 0.01 a credit; with your own Anthropic key you pay the list price itself.
  const CREDITS_PER_USD = 180, CREDIT_USD = 0.01, SAR = 3.75;
  const sarNetlify = (usd) => usd * CREDITS_PER_USD * CREDIT_USD * SAR, sarOwn = (usd) => usd * SAR;
  const sar = (v) => 'SAR ' + (v < 10 ? v.toFixed(2) : num(Math.round(v)));
  const FEAT = { ask: ['chat', 'chats', 'Chat'], meal: ['meal photo', 'meal photos', 'Meal photos'], inbody: ['InBody read', 'InBody reads', 'InBody reads'], coach: ['coach review', 'coach reviews', 'Coach reviews'], plan: ['AI plan', 'AI plans', 'AI plans'] };
  let aiMonth = null;
  const thisMonth = () => new Date().toISOString().slice(0, 7);
  const monthName = (m, y) => new Date(m + '-15T12:00:00Z').toLocaleDateString('en', y ? { month: 'long', year: 'numeric' } : { month: 'long' });
  const shiftMonth = (m, d) => { const [y, mo] = m.split('-').map(Number), t = new Date(Date.UTC(y, mo - 1 + d, 15)); return t.toISOString().slice(0, 7); };

  function aiRow(u) {
    const by = Object.entries(u.by || {}).map(([k, n]) => n + ' ' + (FEAT[k] ? FEAT[k][n === 1 ? 0 : 1] : k)).join(', ');
    const planCell = u.kind === 'guest' ? '<span class="muted">Guest</span>' : '<select data-f="plan" aria-label="Plan"><option value="free"' + (u.plan === 'free' ? ' selected' : '') + '>Free</option><option value="paid"' + (u.plan === 'paid' ? ' selected' : '') + '>Paid</option></select>';
    return '<tr data-id="' + esc(u.id) + '"><td class="nm">' + esc(u.label) + (by ? '<span>' + esc(by) + '</span>' : '') + '</td><td>' + planCell + '</td>' +
      '<td>' + (u.limit > 0 ? '<b>' + esc(u.used) + '</b> of ' + esc(u.limit) + meter(u.used, u.limit) : '<b>' + esc(u.used) + '</b> <span class="muted">AI off</span>') + '</td>' +
      '<td>' + esc(sar(sarNetlify(u.usd))) + '</td><td class="muted">' + (u.last ? esc(day(u.last)) : '') + '</td>' +
      '<td><input type="number" min="0" data-f="extra" placeholder="0" value="' + (u.extra || '') + '" aria-label="Extra uses this month"></td>' +
      '<td><input type="number" min="0" data-f="limit" placeholder="Plan" value="' + (u.custom ? esc(u.limit - (u.extra || 0)) : '') + '" aria-label="Own monthly limit"></td>' +
      '<td><button type="button" class="btn" data-ai="saveuser">Save</button></td></tr>';
  }

  function renderAi() {
    const a = data.ai, el = $('ai');
    if (!a || !a.tiers) { el.innerHTML = missing('AI'); return; }
    const t = a.totals, b = a.brake, p = data.aiPrev && data.aiPrev.totals, now = a.month === thisMonth(), before = monthName(shiftMonth(a.month, -1));
    const by = Object.keys(FEAT).map((k) => [k, (t.by && t.by[k]) || 0]).sort((x, y) => y[1] - x[1]), top = Math.max(1, ...by.map((x) => x[1]));
    const had = p && (p.uses || p.people);
    el.innerHTML = '<div class="hd"><h2>AI</h2><div class="mon"><button type="button" class="btn ghost sq" data-ai="prev" aria-label="Previous month">\u2039</button><b>' + esc(monthName(a.month, true)) + '</b><button type="button" class="btn ghost sq" data-ai="next" aria-label="Next month"' + (now ? ' disabled style="visibility:hidden"' : '') + '>\u203a</button></div></div>' +
      '<div class="g3">' + st(t.people, 'People', had ? num(p.people) + ' in ' + before : '') + st(t.uses, 'AI uses', had ? num(p.uses) + ' in ' + before : '') + st('<small style="margin:0 4px 0 0">SAR</small>' + esc(sar(sarNetlify(t.usd)).slice(4)), 'Cost', had ? sar(sarNetlify(p.usd)) + ' in ' + before : '') + '</div>' +
      '<dl class="rows"><div><dt>Monthly budget, in AI calls</dt><dd>' + num(b.used) + ' of ' + num(b.cap) + '</dd></div></dl>' + meter(b.used, b.cap) +
      rows([['Netlify AI credits, about', num(Math.round(t.usd * CREDITS_PER_USD))], ['The same with your own Anthropic key', sar(sarOwn(t.usd))]].concat(a.shared && a.shared.usd ? [['Translations, part of the cost', sar(sarNetlify(a.shared.usd))]] : [], now ? [['People at their limit', num(t.atLimit)]] : [])) +
      (by[0][1] ? '<h3 style="margin-top:14px">What it\u2019s used for</h3><div class="hb">' + by.map(([k, n]) => '<span>' + FEAT[k][2] + '</span><div>' + (n ? '<i style="width:' + (n / top) * 100 + '%"></i>' : '') + '</div><b>' + num(n) + '</b>').join('') + '</div>' : '') +
      fold('aipeople', 'Each person this month', (a.users.length ? '<div class="scroll"><table class="list"><thead><tr><th>Person</th><th>Plan</th><th>Uses</th><th>Cost</th><th>Last used</th><th>Extra</th><th>Own limit</th><th></th></tr></thead><tbody>' + a.users.map(aiRow).join('') + '</tbody></table></div>' + (a.more ? '<p class="msg">' + esc(a.more) + ' more people are not shown.</p>' : '') : '<p class="msg">Nobody used AI in this month.</p>')) +
      fold('ailimits', 'Limits and plans', '<h3>AI uses a month, per plan</h3><form class="ctl" id="ai-tiers">' + [['guest', 'Guest'], ['free', 'Free'], ['paid', 'Paid']].map((x) => '<label>' + x[1] + '<input type="number" min="0" name="' + x[0] + '" value="' + esc(a.tiers[x[0]]) + '"></label>').join('') + '<button type="submit" class="btn">Save</button></form>' +
        '<h3>Monthly budget for everyone</h3><form class="ctl" id="ai-brake"><label>AI calls a month<input type="number" min="0" class="wide" name="cap" value="' + esc(b.set || '') + '" placeholder="' + esc(b.env) + '"></label><button type="submit" class="btn">Save</button></form>' +
        '<h3>Change one account</h3><form class="ctl" id="ai-find"><label>Username<input class="wide" name="username" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Plan<select name="plan" class="wide"><option value="">No change</option><option value="free">Free</option><option value="paid">Paid</option></select></label><label>Extra this month<input type="number" min="0" name="extra"></label><button type="submit" class="btn">Save</button></form>' +
        (a.video ? '<h3>Client videos</h3><form class="ctl" id="ai-video"><label>Who can send<select name="who" class="wide">' + [['off', 'Nobody, for now'], ['coach', 'If the coach is on Paid'], ['client', 'If the client is on Paid'], ['free', 'Everyone, free']].filter((x) => x[0] !== 'free' || a.video.who === 'free').map((x) => '<option value="' + x[0] + '"' + (a.video.who === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label><label>GB a month<input type="number" min="0" name="gb" value="' + esc(a.video.gb || '') + '" placeholder="' + esc(a.video.env) + '"></label><button type="submit" class="btn">Save</button></form><p class="msg">' + (a.video.on ? esc(a.video.used) + ' of ' + esc(a.video.cap) + ' GB sent this month.' : 'Storage isn\u2019t set up yet, so nobody sees videos.') + '</p>' : '')) +
      '<p class="msg" id="ai-msg" role="status"></p>';
  }
  const aiMsg = (t) => { const m = $('ai-msg'); if (m) m.textContent = t; };
  async function loadAi() {
    const want = aiMonth || thisMonth();
    const [a, p] = await Promise.all([get('/api/ai-usage?month=' + want).catch(() => null), get('/api/ai-usage?month=' + shiftMonth(want, -1)).catch(() => null)]);
    data.ai = a; data.aiPrev = p; if (a) aiMonth = a.month;
    if (a && want === thisMonth()) data.aiNow = a;
    renderAi(); renderOver();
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
      try { await post('/api/ai-usage', body); await loadAi(); aiMsg('Saved.'); loadAccts(); } catch (err) { aiMsg(err.message); }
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
    try { await post('/api/ai-usage', body); await loadAi(); aiMsg('Saved.'); if (f.id === 'ai-find' || f.id === 'ai-tiers') loadAccts(); } catch (err) { aiMsg(err.message); }
  });

  // ---------- Issues: errors grouped by problem, and what users wrote ----------
  function renderIssues() {
    const er = data.errors || [], fb = data.feedback || [], e7 = week(er, at), f7 = week(fb, at), full = reaches(er, 200, 14), fullF = reaches(fb, 300, 14);
    const list = (ui.list === 'errors' ? er : fb.filter((x) => !ui.kind || x.kind === ui.kind)).filter((x) => !ui.days || Date.now() - x.t < ui.days * DAY).slice().sort((a, b) => b.t - a.t);
    let body = '';
    if (ui.list === 'errors') body = groupErrors(list).map((g) => {
      const phones = [...new Set(g.all.map((x) => phoneOf(x.ua)).filter(Boolean))].slice(0, 4).join(' \u00b7 '), tabs = [...new Set(g.all.map((x) => x.tab).filter(Boolean))].slice(0, 4).join(', ');
      return '<details class="iss" style="margin:0"><summary><span class="ct" aria-label="' + many(g.n, 'time') + '">' + num(g.n) + '\u00d7</span><span class="t">' + esc(g.last.msg || '(no message)') + '<span class="meta">Last ' + esc(day(g.last.t) + ', ' + time(g.last.t)) + (g.last.tab ? ' \u00b7 ' + esc(g.last.tab) + ' screen' : '') + '</span>' + (data.live ? '<span class="meta"><span class="tag ' + (g.newest ? 'now">In the latest version' : 'old">Not in the latest version so far') + '</span></span>' : '') + '</span></summary>' +
        rows([['First seen', day(g.first.t)], ['Version', [...new Set(g.all.map((x) => x.v).filter(Boolean))].slice(0, 3).join(', ') || 'Not known']].concat(tabs ? [['Screens', tabs]] : [], phones ? [['Phones', phones]] : [], g.last.src ? [['Where', g.last.src]] : [])) + (g.last.stack ? '<pre>' + esc(g.last.stack) + '</pre>' : '') + '</details>';
    }).join('');
    else body = list.map((x) => '<div class="iss fb"><div><span class="tag ' + esc(x.kind) + '">' + esc({ problem: 'Problem', idea: 'Idea', love: 'Praise' }[x.kind] || x.kind) + '</span><span class="t">' + esc(x.text) + '<span class="meta">' + esc([day(x.t) + ', ' + time(x.t), x.tab && x.tab + ' screen', x.v && 'version ' + x.v, phoneOf(x.ua)].filter(Boolean).join(' \u00b7 ')) + '</span></span></div></div>').join('');
    $('p-issues').innerHTML = '<div class="g4 out">' + tile(num(e7.length), 'Error reports', full ? vs(e7.length, weekBefore(er, at).length, 'last week') : 'This week') + tile(num(groupErrors(e7).length), 'Different problems', 'This week') +
      tile(num(f7.length), 'Feedback', fullF ? vs(f7.length, weekBefore(fb, at).length, 'last week') : 'This week') + tile(num(f7.filter((x) => x.kind === 'problem').length), 'Problems reported', 'By users this week') + '</div>' +
      '<div class="card"><div class="picks">' + seg('list', ui.list, [['errors', 'Errors'], ['feedback', 'Feedback']], 'fill') + seg('days', ui.days, [[7, '7 days'], [30, '30 days'], [0, 'All']], 'fill') +
      (ui.list === 'feedback' ? seg('kind', ui.kind, [['', 'All kinds'], ['problem', 'Problems'], ['idea', 'Ideas'], ['love', 'Praise']], 'fill') : '') + '</div>' +
      '<div id="list">' + (body || '<p class="msg">Nothing here for this period.</p>') + '</div></div>';
  }

  // ---------- definitions ----------
  function renderDefs() {
    const u = data.usage, start = new Date(Date.UTC(2026, 0, 1)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    $('defs').innerHTML = [
      ['WHOOP member', 'A person with a working WHOOP connection, counted once however many phones or browsers they use. WHOOP\u2019s own count can differ for a while: a member who takes IRON\u2019s access away inside WHOOP stays here until IRON next tries to sync for them.'],
      ['Logins with no known owner', 'Left behind by a reconnect, or by a member who hasn\u2019t opened IRON lately. They aren\u2019t in the member count, so a + stands beside it while there are any. IRON asks WHOOP whose they are, one at a time, once a login hasn\u2019t been used for a day. One that WHOOP has ended moves to \u201cLogins that ended\u201d.'],
      ['Phone', 'One browser, Home Screen app or iPhone app where IRON is in use. Someone who only opens the first page isn\u2019t counted. Earlier versions counted every visit, robots and test browsers too, so ' + (u && u.clean ? 'up to ' + day(u.clean + 'T12:00:00Z') : 'for now') + ' a phone counts only if it came back on another day. A person using two of them counts as two phones, and clearing a browser makes it look new. IRON can\u2019t tell people or website and app apart here.'],
      ['Account', 'An IRON sign-up. Sign-ups that never confirmed their email drop out after a day. Last sign-in isn\u2019t last use: people stay signed in for weeks.'],
      ['AI uses', 'Answers people got. An AI plan counts as 2, a first plan is free, and translations don\u2019t count. The budget counts every try, so it can be higher. Costs are estimates.'],
      ['Errors and feedback', 'IRON keeps the latest 200 error reports and 300 messages. One phone can send the same error many times.'],
      ['Days', 'A day starts at ' + start + ' your time (midnight UTC), so today is still filling up. ' + (u && u.since ? 'Phones and members are counted since ' + day(u.since + 'T12:00:00Z') + ', and a comparison appears once there are enough days behind it.' : '')],
    ].map((x) => '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>').join('');
  }

  // ---------- page ----------
  function show(tab) {
    ui.tab = tab;
    document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    ['over', 'people', 'ai', 'issues'].forEach((t) => { $('p-' + t).hidden = t !== tab; });
  }
  function renderAll() { renderOver(); renderWhoop(); renderPhones(); renderIssues(); renderDefs(); }

  async function load() {
    if (!key) return;
    status('Loading…');
    try {
      const live = fetch('/sw.js', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => (t.match(/VERSION = '([^']+)'/) || [])[1] || '').catch(() => '');
      [data.feedback, data.errors, data.usage, data.live] = await Promise.all([get('/api/feedback'), get('/api/log-error'), get('/api/usage').catch(() => null), live]);
      if (data.usage && !(data.usage.devices && data.usage.whoop && data.usage.whoop.connected)) data.usage = null;
      $('login').hidden = true; $('out').hidden = $('tabs').hidden = $('upd').hidden = false;
      $('when').textContent = 'Updated ' + time(Date.now()); status('');
      show(ui.tab); renderAll();
      await Promise.all([loadAccts(), loadAi()]);
    } catch (e) {
      if (e.message === 'forbidden') { forget(); status('That key was not accepted. Check ERROR_LOG_KEY in Netlify.'); }
      else status(e.message === 'Failed to fetch' ? 'Could not reach the server.' : e.message);
    }
  }

  function forget() {
    key = ''; localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
    for (const k of Object.keys(data)) data[k] = k === 'live' ? '' : null;
    aiMonth = null; accQ = ''; ui.open.clear(); ui.tab = 'over'; ui.day = null;
    $('out').hidden = $('tabs').hidden = $('upd').hidden = true; $('login').hidden = false;
    ['p-over', 'whoop', 'accts', 'phones', 'ai', 'p-issues'].forEach((id) => { $(id).innerHTML = ''; });
  }

  $('login').addEventListener('submit', (e) => {
    e.preventDefault();
    key = $('key').value.trim(); $('key').value = '';
    if (!key) return;
    ($('remember').checked ? localStorage : sessionStorage).setItem(KEY, key);
    load();
  });
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { show(b.dataset.tab); window.scrollTo(0, 0); } });
  $('p-over').addEventListener('click', (e) => {
    const c = e.target.closest('[data-chart]'), d = e.target.closest('[data-day]');
    if (c) { ui.chart = c.dataset.chart; ui.day = null; renderOver(); $('daily').querySelector('[data-chart="' + ui.chart + '"]').focus(); }
    if (d) { ui.day = d.dataset.day; renderOver(); $('daily').querySelector('[data-day="' + ui.day + '"]').focus(); }
  });
  $('p-issues').addEventListener('click', (e) => {
    const b = e.target.closest('[data-list],[data-days],[data-kind]'); if (!b) return;
    if (b.dataset.list) ui.list = b.dataset.list;
    if (b.dataset.days) ui.days = +b.dataset.days;
    if (b.dataset.kind != null) ui.kind = b.dataset.kind;
    renderIssues();
  });
  $('reload').addEventListener('click', load);
  $('forget').addEventListener('click', () => { forget(); status('Key forgotten on this device.'); });
  load();
})();
