/* Runs inside a test build on a simulated iPhone: Apple Health as the recovery source. A simulated iPhone has no watch, so the
   test build writes made-up nights itself (IronHealth.swift, DEBUG only) and IRON then reads them the real way.
   Part "no": the phone is in Arabic and the person refuses. Part "yes": they allow it. IronHealthTest answers Apple's pages. */
(async function () {
  const post = (o) => nCall('request', { url: window.IRON_API + '/__test/report', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  const ok = (name, good, info) => post({ name, ok: !!good, info: info == null ? '' : String(info).slice(0, 400) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (q) => document.querySelector(q), text = (q) => ($(q) || { textContent: '' }).textContent.replace(/\s+/g, ' ');
  const until = async (f, ms) => { const end = Date.now() + (ms || 15000); for (;;) { let v = null; try { v = await f(); } catch (e) { /* not yet */ } if (v) return v; if (Date.now() > end) return null; await sleep(150); } };
  const stop = async (o) => JSON.parse((await nCall('request', { url: window.IRON_API + '/__test/stop', ...o })).body);
  const pause = async (name) => { const { n } = await stop({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); for (;;) { const s = await stop({}).catch(() => null); if (s && (s.n !== n || s.state === 'go')) return; await sleep(250); } };
  const t = todayS(), show = async (tab, y) => { closeSheet(); UI.date = t; UI.tab = tab; rerender(); scrollTo(0, y || 0); await sleep(1200); };
  const settings = async () => { settingsSheet('recovery'); await sleep(700); const r = $('#set-rec'); if (r) r.scrollIntoView({ block: 'start' }); await sleep(300); };
  const look = (ar, dark) => { S.prefs.lang = ar ? 'ar' : 'en'; if (dark) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme'); applyDisplay(); save(); };
  /* n ordinary nights, then last night [HRV, heart rate, hours]; no last night when it is null. 0 leaves a measure out */
  const H = [50, 55, 46, 53, 44, 52, 49], R = [55, 54, 56, 53, 57, 55, 56], morning = Math.min(pd(t).getTime() + 6.75 * 36e5, Date.now() - 6e5);
  const nights = async (n, last) => {
    const a = []; for (let i = n; i > 0; i--) { const e = morning - i * 864e5; a.push([e - 7.5 * 36e5, e, H[i % 7], R[i % 7]]); }
    if (last) a.push([morning - last[2] * 36e5, morning, last[0], last[1]]);
    HK_N = {}; HK_D = {}; S.hlv = {}; delete S.ready[t]; delete S.wdata[t]; await nCall('healthForget'); for (let i = 1; ; i++) { try { await nCall('healthSeed', { nights: a }); break; } catch (e) { if (i > 4) throw e; await post({ name: 'note: Apple’s page didn’t open for the made-up nights, try ' + i, ok: true, info: (e && (e.code || e.message)) || '' }); await sleep(15000); } } await hkSync(true); save(); rerender(); await sleep(300);
  };
  /* a finger on Connect. On a simulated iPhone that has only just started, Apple's page can fail to open; then IRON says so and the person tries again */
  const connect = async () => { let n = 0; for (;;) { n++; const seen = errList().length; await tapConnect(); await until(() => HK.on || errList().length > seen, 240000); if (HK.on || n > 4) return n; await post({ name: 'note: Apple’s page didn’t open, try ' + n, ok: true, info: (JSON.stringify(errList().at(-1)) || 'no answer').slice(0, 300) }); localStorage.setItem(ERR_KEY, '[]'); await sleep(20000); } };
  const tapConnect = async () => { await settings(); $('#set-rec [data-a="hkon"]').click(); };
  try {
    await sleep(3000); closeOnboarding(); UI.fresh = false; closeSheet(); S.wdata = {}; S.tourSeen = 1; S.guide = { off: 1 };
    { const s = await nCall('healthStatus'); await post({ name: 'note: Health when IRON starts', ok: true, info: JSON.stringify(s) }); await until(async () => !(await nCall('healthStatus')).unsure, 120000); await post({ name: 'note: Health is ready', ok: true, info: JSON.stringify(await nCall('healthStatus')) }); }
    S.moves[t] = Object.keys(T).find((k) => T[k].k === 'upper'); save();
    if (window.IRON_PART === 'no') {
      look(true, false); await show('home'); await pause('home-before');
      await until(() => HK_HAS); await settings(); await ok('Settings offers Apple Health', $('#set-rec [data-a="hkon"]')); await pause('settings-before');
      await pause('health-no'); await connect();
      await ok('after a no IRON says what it can and can’t see', await until(() => /لا بيانات بعد/.test(text('#set-rec')) && /ارتدِ Apple Watch/.test(text('#set-rec')), 240000), text('#set-rec')); await pause('settings-after-no');
      await ok('there is no made-up score', !Object.keys(HK_D).length && !readyOf(t)); await show('home'); await ok('Home offers the check-in', $('.hg-ready[data-a="rcopen"]')); await pause('home-after-no');
      await show('train'); await ok('the workout is there as planned', $$count('.rbtn.on') === 0 && blocksFor(t).length > 0); await pause('train-after-no');
    } else {
      await show('home'); await pause('home-before'); await until(() => HK_HAS); await settings(); await pause('settings-before');
      await pause('health-allow'); await connect();
      await ok('allowed: connected, and nothing to read yet', await until(() => HK.on && !HK_BUSY && /Nothing found yet/.test(text('#set-rec')), 240000), text('#set-rec'));
      await ok('Apple’s question is not asked twice', !(await nCall('healthStatus')).ask);
      await pause('health-seed'); await nights(2, [50, 55, 7.5]);

      await ok('the nights come back as they were written', Object.keys(HK_N).length === 3 && Math.abs(HK_N[t].dur - 7) < 0.3 && Math.abs(HK_N[t].hr - 55) < 1 && Math.abs(HK_N[t].hrv - 50) < 3, JSON.stringify(HK_N[t]));
      await show('home'); await ok('three nights: still learning', /Learning your normal/.test(text('.hg-hero')) && /3 of 7 nights/.test(text('.hg-hero')) && !readyOf(t), text('.hg-hero')); await pause('home-learning');
      await settings(); await pause('settings-learning');

      const t0 = Date.now(); await nights(34, [51, 55, 7.75]); const took = Date.now() - t0;
      await ok('a normal night is green and leaves the workout as it is', S.hlv[t] === 'g' && HK_D[t].rec >= 67 && !dayWhy(t).some((x) => x.hk), JSON.stringify(HK_D[t]) + ' ' + took + ' ms');
      prefs().homeRec = 1; await show('home'); await pause('home-green'); delete prefs().homeRec; await show('train'); await pause('train-green'); await show('whoop'); await ok('the Body page works with Apple Health', /Heart rate asleep/.test(text('#view')) && !/WHOOP|Strain/.test(text('#view')), text('#view').slice(0, 300)); await pause('body');
      openMetric('rec'); await sleep(600); $('#panel .itap').open = true; await sleep(300); await pause('what-it-means'); closeSheet();
      await settings(); await ok('Settings shows last night', /last night \dh \d+m/.test(text('#set-rec'))); await pause('settings-connected');

      await nights(34, [43, 57, 6.5]); await ok('a worse night is yellow and trims the workout', S.hlv[t] === 'y' && dayWhy(t).some((x) => x.hk && /HRV \d+% below/.test(x.why)), HK_D[t].rec + ' ' + JSON.stringify(dayWhy(t)[0]));
      await show('home'); await pause('home-yellow'); await show('train'); await ok('the workout says why', /IRON recovery/i.test(text('#view'))); await pause('train-yellow');
      const said = JSON.stringify(askContext()) + JSON.stringify(airWeek(sunOf(t)));
      await ok('nothing of it is in what AI gets', !/"level":"[gyr]"|IRON recovery|Lighter session today/.test(said) && askContext().days.length === 0 && airWeek(sunOf(t)).recovery.hrv == null, said.slice(0, 200));
      await ok('nothing measured is in the backup', !/"src":"apple"|"hrv"|"rhr"/.test(JSON.stringify(S)) && S.hlv[t] === 'y');
      await ok('the measurements are in the phone’s own file', Object.keys(JSON.parse((await nCall('healthKept')).text)).length === 35);
      const b = wdBoard(); await ok('the widget shows it in IRON’s own color', b.rec && b.rec.v === HK_D[t].rec && b.rec.c === '#E8A900', JSON.stringify(b.rec));

      S.logs[t] = { _t0: Date.now() }; const keep = S.hlv[t]; HK_N[t] = Object.assign({}, HK_N[t], { hrv: 25, hr: 70 }); hkBuild(); hkLetters(); await ok('a started workout keeps its level', HK_D[t].lvl === 'r' && S.hlv[t] === keep, HK_D[t].rec); delete S.logs[t];
      await nights(34, [31, 64, 4.5]); await ok('a bad night means recovery only', S.hlv[t] === 'r' && blocksFor(t).length === 0, HK_D[t].rec); await show('home'); await pause('home-red'); await show('train'); await pause('train-red');
      await nights(34, [0, 55, 7.5]); await ok('a night without HRV still counts', HK_D[t].rec != null && HK_D[t].hrv == null, HK_D[t].rec);
      await nights(34, null); await show('home'); await ok('no sleep last night: no score, the check-in instead', !HK_D[t] && !readyOf(t) && /No recovery yet/.test(text('.hg-hero')), text('.hg-hero')); await pause('home-no-night'); await settings(); await pause('settings-no-night'); closeSheet();
      $('.hg-ready').click(); await until(() => $('#panel [data-a="mcsave"]')); $('#panel [data-a="mcsave"]').click(); await sleep(600); await ok('the check-in sets the day', S.ready[t] && W(t).src === 'checkin' && /%/.test(text('.hg-hero')), text('.hg-hero'));

      await nights(34, [43, 57, 6.5]); look(true, true); await show('home'); await pause('home-arabic-dark'); await show('train'); await pause('train-arabic-dark'); await show('whoop'); await pause('body-arabic-dark'); await settings(); await pause('settings-arabic-dark'); look(false, false);
      await settings(); $('#set-rec [data-a="hkoff"]').click(); await ok('disconnecting forgets everything', await until(() => !HK.on && !Object.keys(HK_D).length && !readyOf(t)) && (await nCall('healthKept')).text === '{}', JSON.stringify(HK));
      await nCall('healthKeep', { text: '{"x":1}' }); await nCall('alertsClear'); await ok('signing out or deleting empties the file too', (await nCall('healthKept')).text === '{}');
    }
    await ok('no errors in the app', errList().length === 0, JSON.stringify(errList().map((e) => e.msg)));
  } catch (e) { await ok('the run finished', false, (e && e.stack) || e); }
  await pause('done');
  function $$count(q) { return document.querySelectorAll(q).length; }
})();
