/* Runs inside a test build of the iPhone app on a simulated iPhone, against tests/dev-server.mjs.
   It uses IRON the way a person does and reports each result. pause(name) waits while pictures.mjs takes a picture and,
   where Apple shows its own dialog, until IronUITests.swift is ready to answer it as a finger would. */
(async function () {
  const K = 'iron-sim', post = (o) => nCall('request', { url: window.IRON_API + '/__test/report', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  const ok = (name, good, info) => post({ name, ok: !!good, info: info == null ? '' : String(info).slice(0, 400) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (q) => document.querySelector(q);
  const until = async (f, ms) => { const end = Date.now() + (ms || 15000); for (;;) { let v = null; try { v = await f(); } catch (e) { /* not yet */ } if (v) return v; if (Date.now() > end) return null; await sleep(150); } };
  const tap = async (q, ms) => { const el = await until(() => { const e = $(q); return e && !e.disabled && e; }, ms); if (!el) { await ok('find ' + q, false); throw new Error('missing ' + q); } el.click(); return el; };
  const pause = async (name, url) => {
    const stop = async (o) => JSON.parse((await nCall('request', { url: window.IRON_API + '/__test/stop', ...o })).body);
    const { n } = await stop({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, url }) });
    for (;;) { const s = await stop({}).catch(() => null); if (s && (s.n !== n || s.state === 'go')) return; await sleep(250); }
  };
  /* how long the phone takes to draw a change: two frames after it */
  const drawn = async () => { const t = performance.now(); await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), sleep(20000)]); return Math.round(performance.now() - t); };
  const show = async (tab) => { UI.tab = tab; rerender(); scrollTo(0, 0); await sleep(1500); };
  /* a training day of this week with every set done, and its picture */
  const workoutDay = () => { const t = todayS(), d = [0, 1, 2, 3, 4, 5, 6].map((i) => addD(t, i)).find((x) => T[tplOf(x)] && T[tplOf(x)].blocks) || t; const l = S.logs[d] = S.logs[d] || {};
    blocksFor(d).forEach((b) => b.items.forEach((it) => { l[it.slot] = { ex: it.ex, sets: Array.from({ length: it.rx.sets }, () => ({ w: '40', r: '8', d: 1 })) }; })); return d; };
  const workoutFile = () => new Promise((r) => workoutCanvas(workoutData(workoutDay())).toBlob((b) => r(new File([b], 'iron-workout.png', { type: 'image/png' })), 'image/png'));
  const step = +(localStorage.getItem(K) || 0), next = (n) => localStorage.setItem(K, n);
  const user = 'sim_' + (localStorage.getItem('sim-u') || Date.now().toString(36)), mail = user + '@example.com', pw = 'a long simulator phrase';
  try {
    if (step === 0) {
      localStorage.setItem('sim-u', user.slice(4));
      await sleep(3500);
      await ok('runs as the iPhone app', NATIVE && typeof nCall === 'function', location.href);
      await ok('encryption works in the app', window.isSecureContext && !!(crypto && crypto.subtle), 'secure ' + window.isSecureContext);
      await ok('compression works in the app', typeof CompressionStream !== 'undefined');
      await document.fonts.ready;
      await Promise.all([document.fonts.load('850 20px Archivo'), document.fonts.load('700 20px Cairo', 'تمرين')]);
      await ok('fonts come from inside the app', [...document.fonts].filter((f) => f.status === 'loaded').length >= 2, [...document.fonts].map((f) => f.family + ':' + f.status).join(' '));
      await ok('accounts are on', await until(() => acctOn() && $('[data-a="acctsignup"]')));
      await ok('an account is optional', !!$('.lp-guest'));
      const ms = await drawn(); await ok('the first screen is drawn', ms < 20000, ms + ' ms');
      await pause('landing');
      await tap('[data-a="acctsignup"]'); await until(() => $('#aupuser'));
      $('#aupuser').value = user; $('#aupemail').value = mail; $('#auppw').value = pw;
      await pause('sign-up');
      await tap('[data-a="acctup"]'); await until(() => $('#acode'), 30000);
      const m = await until(async () => { const r = await nCall('request', { url: window.IRON_API + '/__test/mail?to=' + encodeURIComponent(mail) }); const l = JSON.parse(r.body); return l.length && l[l.length - 1]; });
      $('#acode').value = m.code; await tap('[data-a="acctverify"]');
      await ok('sign up with an emailed code', await until(() => acct() && acct().username === user));
      await until(() => $('[data-a="obquick"]')); await pause('questions'); await tap('[data-a="obquick"]');
      for (let i = 0; i < 14 && UI.ob; i++) { const f = $('#onb [data-a="obfinish"]') || $('#onb [data-a="obnext"]'); if (!f) break; if (f.dataset.a === 'obfinish') { await pause('plan-ready'); next(1); f.click(); return; } f.click(); await sleep(400); }
      return; // building the plan restarts the page
    }
    if (step === 1) {
      const pb = $('#intro.pb'), t0 = performance.now(), bars = pb ? pb.querySelectorAll('.pb-d:not(.off)').length : 0;
      await ok('the plan animation plays with the person’s own week', pb && bars >= 2, bars + ' training days');
      await ok('it ends by itself', await until(() => !$('#intro'), 12000), Math.round(performance.now() - t0) + ' ms');
      const still = document.createElement('div'); still.className = 'intro pb'; still.innerHTML = planScene({ d: pbDays(S.map, T), m: 'Building your week', h: 'It’s <em>go time.</em>' }); document.body.append(still); await sleep(4500); await pause('plan-animation'); still.remove();
      await ok('the plan is built', await until(() => S.prof && !UI.ob));
      await sleep(3000); await pause('tour'); closeSheet(); await sleep(400);
      await show('home'); await pause('home');
      const go = async (tab, title) => { await tap(`#tabs [data-v="${tab}"]`); const ms = await drawn(); await sleep(2500); const h = $('#view h2.pagetitle'); await ok('the ' + title + ' page opens', UI.tab === tab && (tab === 'train' ? $('#view').textContent.includes('Mobility') : h && h.textContent.trim() === title), UI.tab + ' ' + (h && h.textContent) + ', drawn in ' + ms + ' ms'); };
      await go('whoop', 'Body'); await pause('body'); await go('train', 'Train'); await pause('train'); await go('more', 'More'); await pause('more');
      settingsSheet(); await sleep(500); await pause('settings'); closeSheet();
      await ok('backed up to the account', await until(() => S.sync && S.sync.at && !S.sync.err), S.sync && S.sync.err);

      /* alerts set on the phone */
      await pause('ask-alerts'); const g = await nAlertsOn(true);
      await ok('alerts allowed', g && N_ALERTS === 'granted', N_ALERTS);
      const waiting = async () => (await nCall('alertsStatus')).waiting;
      startTimer('Rest', [{ l: 'Rest', s: 90 }]);
      await ok('a rest timer sets an alert', await until(async () => (await waiting()) === 1), await waiting());
      await sleep(500); await pause('timer');
      await tap('#timer [data-a="tstop"]');
      await ok('stopping the timer removes it', await until(async () => (await waiting()) === 0), await waiting());
      S.supps = S.supps && S.supps.length ? S.supps : [{ id: 'x', n: 'Creatine', d: '5 g' }]; remPrefs().supp.on = true; remPrefs().supp.t = '08:00'; remSync(true);
      await ok('reminders for the next days are set', await until(async () => (await waiting()) >= 7), await waiting());
      await pause('alert-arrives'); await nAlertsSet('test', [{ at: Date.now() + 25000, title: 'IRON test alert', body: 'Set on the phone' }]);
      await ok('the test alert is waiting', (await waiting()) >= 8, await waiting());

      /* sign-in sheet, sharing, permission for AI */
      await pause('sign-in-sheet'); const q = await nSignIn('/__test/signin?k=1');
      await ok('the sign-in sheet hands back to the app', q && q.get('whoop') === 'connected', q && q.toString());
      await pause('share'); let shared = 'done'; try { await navigator.share({ text: 'IRON', files: [await workoutFile()] }); } catch (e) { shared = e.name; }
      await ok('the share sheet opens and closes', ['done', 'AbortError'].includes(shared), shared);
      /* the workout picture goes to Photos: here the person says no, after the restart by a link they say yes */
      shareSheet(workoutDay()); await sleep(800); await pause('photos-no'); await tap('#panel a[download]');
      await ok('saying no to Photos shows the way on', await until(() => $('#panel .photonote button'), 240000), $('#toast') && $('#toast').textContent); await pause('photos-off'); closeSheet();
      const asked = aiFetch('/api/ask', { method: 'POST', body: '{}' }); await sleep(400); await pause('ai-permission'); $('[data-aiperm="0"]').click();
      await ok('nothing goes to AI without permission', (await (await asked).json()).error === 'consent' && !aiAllowed());
      const soon = []; for (const t of ['home', 'train', 'whoop', 'plan', 'progress', 'supps', 'food', 'more']) { UI.tab = t; rerender(); if (/coming soon/i.test(document.body.innerText)) soon.push(t); }
      await ok('nothing says Coming soon', !soon.length, soon.join(' '));

      /* a coach's invite: the link is opened from outside while IRON is on Settings. This run plays the coach too, through the server */
      const coach = { ...(await cmApi('POST', '', null, { op: 'new' })), key: u82hex(crypto.getRandomValues(new Uint8Array(32))) }, link = (c) => 'https://trainiron.com/#coach=' + c.id + '.' + c.inv + '.' + c.key;
      const seen = () => cmApi('GET', 'id=' + coach.id, coach.tok), invited = () => $('#panel') && $('#panel').textContent.includes('Your coach invited you');
      settingsSheet(); await sleep(400); await pause('coach-link', link(coach));
      await ok('an invite link shows in the open app', await until(invited, 300000), $('#panel').textContent.slice(0, 60)); await pause('coach-invite');
      await ok('the coach sees it was opened', await until(async () => { const s = await seen(); return s.openedAt && !s.joined; }), JSON.stringify(await seen()));
      await tap('#panel [data-a="cmjoin"]'); await ok('the client joins', await until(() => S.coachLink && S.coachLink.lastPush > 0, 30000)); await pause('coach-joined');
      const got = await seen(), data = got.dataAt && await openState((await cmApi('GET', 'id=' + coach.id + '&box=data', coach.tok)).enc, await cmKey(coach.key));
      await ok('the coach sees they joined, with their answers', got.joined && data && data.ans, JSON.stringify(got));
      const base = cmBase({ data }), plan = { v: 1, sent: Date.now(), src: 'coach', sc: base.sc, note: 'Start light this week.', plan: base.plan, nplan: base.nplan, habits: [] };
      await cmApi('PUT', 'id=' + coach.id + '&box=plan', coach.tok, { enc: await sealState(plan, await cmKey(coach.key)) });
      closeSheet(); await cmPull(); await show('home'); await ok('the coach’s plan shows on Home', await until(() => $('.cmcard [data-a="cmplan"]'))); await pause('coach-plan');

      /* Arabic, dark */
      S.prefs.lang = 'ar'; document.documentElement.setAttribute('data-theme', 'dark'); applyDisplay(); save(); await show('home'); await sleep(800); await pause('home-arabic-dark'); await show('train'); await pause('train-arabic-dark');
      S.prefs.lang = 'en'; document.documentElement.removeAttribute('data-theme'); applyDisplay(); save(); await show('home');
      await tap('.cmcard [data-a="cmplan"]'); await until(() => $('#panel [data-a="cmapply"]')); next(2); $('#panel [data-a="cmapply"]').click(); return; // using the plan restarts the page
    }
    if (step === 2) {
      await ok('everything is still there after a restart', S.prof && acct() && acct().username === user && syncOn());
      await ok('the coach’s plan is in use', S.prof.src === 'coach' && S.coachLink.planV === 1, S.prof.src);
      /* a movement video: made here (no camera on a simulator), shrunk, encrypted, sent, fetched back and played */
      try {
        const cv = document.createElement('canvas'), x = cv.getContext('2d'), parts = []; cv.width = 720; cv.height = 1280; x.fillRect(0, 0, 720, 1280);
        const rec = new MediaRecorder(cv.captureStream(30), { mimeType: cvType() }); rec.ondataavailable = (e) => parts.push(e.data); rec.start();
        for (let i = 0; i < 60; i++) { x.fillStyle = '#191A4A'; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#FF6A13'; x.fillRect(260, 200 + i * 10, 200, 200); await sleep(35); }
        await new Promise((r) => { rec.onstop = r; rec.stop(); });
        const small = await cvShrink(new File(parts, 'squat.mp4', { type: 'video/mp4' }), () => {}); await ok('a video is made smaller on the phone', small.b.size > 200 && small.b.type === 'video/mp4' && small.th, small.b.type + ' ' + small.b.size + ' ' + small.s);
        const sent = await cvSend(S.coachLink, small.b, () => {}), back = await cvFetch(S.coachLink, sent.id); await ok('it comes back the same after sending', back.size === small.b.size, back.size);
        const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(back); v.load(); await ok('the phone can play it', await until(() => v.readyState >= 2 && v.videoWidth === 540, 20000), v.videoWidth + ' ' + (v.error && v.error.message));
        await cvApi('DELETE', S.coachLink, '&vid=' + sent.id);
      } catch (e) { await ok('a movement video can be sent', false, (e && e.stack) || e); }
      const c = await cmApi('POST', '', null, { op: 'new' }); next(2.5);
      await pause('coach-link-closed', 'https://trainiron.com/#coach=' + c.id + '.' + c.inv + '.' + u82hex(crypto.getRandomValues(new Uint8Array(32))));
      await sleep(120000); await ok('IRON was closed and opened again by a link', false); return;
    }
    if (step === 2.5) {
      await ok('an invite link shows when it starts the app', await until(() => $('#panel') && $('#panel').textContent.includes('Your coach invited you'), 30000), $('#panel').textContent.slice(0, 60));
      await ok('it warns that there is a coach already', $('#panel').textContent.includes('You already have a coach')); await pause('coach-invite-closed');
      await tap('#panel [data-a="cmnojoin"]');
      const said = () => $('#toast') && /Saved to Photos/.test($('#toast').textContent), quiet = () => { if ($('#toast')) $('#toast').textContent = ''; };
      quiet(); shareSheet(workoutDay()); await sleep(800); await pause('photos-yes'); await tap('#panel a[download]');
      await ok('the workout picture is saved to Photos', await until(said, 240000), $('#panel .photonote') ? 'denied' : $('#toast') && $('#toast').textContent); await pause('photo-saved');
      quiet(); recapSheet(ymOf(todayS())); await sleep(800); await tap('#panel a[download]'); await ok('the monthly recap too, without asking again', await until(said, 60000), $('#toast') && $('#toast').textContent); closeSheet();
      /* sign out: the phone is emptied and the first screen opens. The test's own notes are put back after the wipe */
      const name = acct().username, wipe = Storage.prototype.clear; Storage.prototype.clear = function () { wipe.call(this); if (this === localStorage) { localStorage.setItem(K, 2.7); localStorage.setItem('sim-u', name.slice(4)); } };
      S.logs['2026-12-01'] = { 's0-0': { ex: 'incDB', sets: [{ w: '30', r: '8', d: 1 }] } }; save();
      acctSheet('me'); await sleep(300); await pause('account'); await tap('[data-a="acctview"][data-v="out"]'); await sleep(300); await pause('sign-out'); await tap('[data-a="acctout"]'); return;
    }
    if (step === 2.7) {
      await ok('signing out empties the phone and opens the first screen', await until(() => $('#onb [data-a="acctsignup"]') && $('#onb .lp-guest') && !acct() && !S.prof && !syncOn() && !Object.keys(S.logs).length), JSON.stringify({ acct: acct(), logs: Object.keys(S.logs) }));
      await ok('signing out clears the alerts', (await nCall('alertsStatus')).waiting === 0);
      await sleep(1500); await pause('signed-out'); await tap('#onb [data-a="acctsignin"]'); await until(() => $('#ainuser')); await ok('a passkey can sign in from the sign-in page', !!$('#onb .auth-card [data-a="pksignin"]')); await pause('sign-in');
      $('#ainuser').value = user; $('#ainpw').value = pw; next(2.8); await tap('[data-a="acctin"]');
      await sleep(60000); await ok('signing in restarts IRON with the backup', false, $('#acctmsg') && $('#acctmsg').textContent); return;
    }
    if (step === 2.8) {
      await ok('signing in brings everything back', await until(() => acct() && acct().username === user && S.prof && S.logs['2026-12-01'] && S.coachLink), JSON.stringify(Object.keys(S.logs)));
      await sleep(3500); closeSheet();
      acctSheet('me'); await sleep(400); await pause('account'); await tap('[data-a="acctview"][data-v="del"]'); await until(() => $('#adelpw')); await pause('delete-account');
      $('#adelpw').value = pw; const name = acct().username; next(3);
      const clear = Storage.prototype.clear; Storage.prototype.clear = function () { clear.call(this); if (this === localStorage) { localStorage.setItem(K, 3); localStorage.setItem('sim-u', name.slice(4)); } };
      $('[data-a="acctdel"]').click(); return;
    }
    await ok('deleting the account empties the app', await until(() => !acct() && !S.prof && $('[data-a="acctsignup"]'), 90000));
    const r = await nCall('request', { url: window.IRON_API + '/api/account?step=login', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user, verifier: await pwVerifier(user, pw) }) });
    await ok('the deleted account can’t sign in', r.status === 401, r.status);
    await ok('no alerts are left', (await nCall('alertsStatus')).waiting === 0);
    await ok('no errors in the app', errList().length === 0, JSON.stringify(errList().map((e) => e.msg)));
  } catch (e) { await ok('the run finished', false, (e && e.stack) || e); }
  await pause('done');
})();
