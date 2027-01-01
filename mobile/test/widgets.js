/* Runs inside a test build on a simulated iPhone: the live timer (Dynamic Island, lock screen) and the widgets.
   This side does what a person does in IRON. IronWidgetTests.swift does the rest: other apps, the island's buttons, the lock screen. */
(async function () {
  const K = 'iron-sim-w', post = (o) => nCall('request', { url: window.IRON_API + '/__test/report', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  const ok = (name, good, info) => post({ name, ok: !!good, info: info == null ? '' : String(info).slice(0, 400) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, ms) => { const end = Date.now() + (ms || 15000); for (;;) { let v = null; try { v = await f(); } catch (e) { /* not yet */ } if (v) return v; if (Date.now() > end) return null; await sleep(150); } };
  const stop = async (o) => JSON.parse((await nCall('request', { url: window.IRON_API + '/__test/stop', ...o })).body);
  const pause = async (name) => { const { n } = await stop({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); for (;;) { const s = await stop({}).catch(() => null); if (s && (s.n !== n || s.state === 'go')) return; await sleep(250); } };
  const part = (p) => !window.IRON_PART || window.IRON_PART === p;
  const step = +(localStorage.getItem(K) || 0), next = (n) => localStorage.setItem(K, n), t = todayS();
  const back = () => until(() => !document.hidden && !TM_AWAY);
  const sec = () => TM && Math.round((TM.paused ? TM.left : (TM.end - Date.now()) / 1000));
  /* the alarm set while IRON was away. Apple's service can be slow on a borrowed Mac, so it may answer after IRON is back */
  const alarmNow = () => Promise.race([nQuiet('alarmAsk'), sleep(15000).then(() => ({ due: 0, story: 'no answer in 15 s' }))]);
  const isSet = () => until(async () => { const r = await alarmNow(); return Math.abs(r.due - TM.end) < 1500 && !r.waiting && r; }, 40000).then((r) => r || alarmNow());
  /* the first open set, done: IRON starts the rest after it */
  const oneSet = () => { const s = fxSteps(t).find((x) => x.t === 'set' && !x.done); UI.fx.sec = s.sec; UI.fx.k = null; drawFocus(); document.querySelector('#focus [data-a="fxdone"]').click(); return s; };
  try {
    if (step === 0) {
      await sleep(3000); closeOnboarding(); UI.fresh = false; closeSheet();
      /* an upper body day today, the same a week ago with weights, and two sessions done this week */
      const up = Object.keys(T).find((k) => T[k].k === 'upper'), was = addD(t, -7); S.moves[t] = up; S.moves[was] = up;
      blocksFor(was).forEach((b) => b.items.forEach((it) => { const o = slotLog(was, it.slot, it.ex, it.rx.sets); o.sets.forEach((x) => { x.w = E[it.ex].bw ? '' : '60'; x.r = '8'; x.d = 1; }); })); S.done[was] = { t: 1 };
      for (let d = sunOf(t); d < t; d = addD(d, 1)) if (isTraining(tplOf(d))) S.done[d] = { t: 1 };
      S.wdata = S.wdata || {}; S.wdata[t] = { rec: 71, src: 'checkin' }; S.ready[t] = 'g'; UI.date = t; UI.tab = 'train'; save(); rerender(); wdSend();
      await pause('live-allow'); await nAlertsOn(true); await ok('alerts allowed', N_ALERTS === 'granted', N_ALERTS);

      /* the full-screen workout: one set done, its rest runs. Long rests, because a borrowed Mac can be very slow */
      focusOpen(); await sleep(500); const rest = async (sec) => { if (TM) TM = null; oneSet(); await until(() => TM); TM.phases[0].s = sec; TM.end = Date.now() + sec * 1000; timerChanged(); await sleep(800); };
      if (part('timer')) {
        await rest(600);
        const r = await nCall('liveSet', { timer: JSON.stringify(liveTimer()), scene: JSON.stringify(liveScene()), live: true, alerts: true });
        await ok('the phone takes the live timer', r.allowed && r.shown === 1, JSON.stringify(r) + ' ' + JSON.stringify(liveScene()));
        await pause('live-rest'); await back();
        await ok('+15 in the Dynamic Island counts in IRON', TM && TM.adj === 15, TM && TM.adj); await ok('pause and resume there too', TM && !TM.paused && sec() < 610, sec());

        /* the rest ends while another app is open */
        await rest(25); await pause('live-over'); await back();
        await ok('a rest that ended outside IRON is over in IRON', await until(() => !TM));
        await sleep(500); await pause('live-set'); await back();

        /* skipped from the island */
        await rest(600); await pause('live-skip'); await back(); await ok('Skip in the Dynamic Island ends the rest in IRON', await until(() => !TM), sec());
      }
      if (window.IRON_PART === 'switch') {
        /* one kind of timer after the other: the island has to follow each time */
        const many = () => startTimer('Cardio', [{ l: 'Warm-up', s: 300, c: COLORS.long }, ...[1, 2, 3, 4].flatMap((n) => [{ l: `Hard ${n}/4`, s: 60, c: COLORS.cardio }, { l: `Easy ${n}/4`, s: 90, c: COLORS.long }])]);
        for (let n = 0; n < 5; n++) { TM = null; await rest(600); await pause('live-switch-one'); await back(); TM = null; many(); await sleep(600); await pause('live-switch-many'); await back(); }
        await ok('switched ten times', true);
      }
      if (part('alarm')) {
        /* the alarm, many times over: Apple's service must take it each time */
        await pause('live-alarm-ask'); await nQuiet('alarmAsk'); prefs().bell = 'alarm';
        for (let n = 1; n <= 8; n++) {
          await rest(600); await pause('live-alarm'); await back(); await sleep(800); const set = await isSet();
          await ok('the alarm is set, time ' + n, set && Math.abs(set.due - TM.end) < 1500, set && set.story); await ok('and off again, time ' + n, set && set.waiting === 0);
        }
        delete prefs().bell; await liveSend();
      }
      if (part('more')) {
        /* where the sound is chosen */
        await liveSend(); settingsSheet(); await sleep(400); document.querySelector('[data-a="setpage"][data-v="alerts"]').click(); await sleep(500); await ok('the sound can be chosen', document.querySelectorAll('#set-bell [data-a="bell"]').length === 3); await pause('sound'); closeSheet(); await sleep(400);
        /* the alarm that also rings in Silent mode (iOS 26). A simulated iPhone can set one, but its own screen stops the moment one rings: Apple's fault, only there */
        await pause('live-alarm-ask'); const al = await nQuiet('alarmAsk'); await ok('the phone allows alarms', al && al.state === 'granted', JSON.stringify(al));
        prefs().bell = 'alarm'; await rest(600); await pause('live-alarm'); await back(); await sleep(800); const set = await isSet();
        await ok('outside IRON the phone sets the alarm for the end of the rest', set && Math.abs(set.due - TM.end) < 1500, JSON.stringify(set) + ' ' + TM.end); await ok('back in IRON the alarm is off', set && set.waiting === 0);
        delete prefs().bell; await liveSend();

        /* many quick changes: the phone ends on the last one */
        const quick = await Promise.all([...Array(14)].map((_, i) => { TM.end = Date.now() + (300 + i * 20) * 1000; return nCall('liveSet', { timer: JSON.stringify(liveTimer()), scene: JSON.stringify(liveScene()), live: true, alerts: true, bell: 'iron' }); }));
        await ok('after many quick changes the phone shows the last timer', Math.abs(quick.at(-1).end - TM.end) < 1500, quick.map((q) => Math.round((q.end - TM.end) / 1000)).join(' '));

        /* IRON sends an older timer because it hasn't heard of a button yet: the button counts */
        const late = await nCall('liveSet', { timer: JSON.stringify({ ...liveTimer(), end: Date.now() / 1000 + 50 }), scene: JSON.stringify(liveScene()), live: true, alerts: true, bell: 'iron', seen: -1 });
        await ok('a button pressed in the same moment is not overwritten', Math.abs(late.end - TM.end) < 1500, Math.round((late.end - TM.end) / 1000));

        /* intervals: many phases, one bar */
        startTimer('Cardio', [{ l: 'Warm-up', s: 30, c: COLORS.long }, ...[1, 2, 3, 4].flatMap((n) => [{ l: `Hard ${n}/4`, s: 60, c: COLORS.cardio }, { l: `Easy ${n}/4`, s: 90, c: COLORS.long }])]);
        await sleep(600); await pause('live-intervals'); await back(); await ok('intervals went on by themselves', TM && TM.i >= 1, TM && TM.i + ', ' + sec()); TM = null; timerChanged(); await sleep(400);

        /* Arabic */
        S.prefs.lang = 'ar'; applyDisplay(); save(); rerender(); wdSend(); await rest(600);
        await pause('live-arabic'); await back(); TM = null; timerChanged(); S.prefs.lang = 'en'; applyDisplay(); save(); rerender(); wdSend(); await sleep(500);
      }
      TM = null; timerChanged(); focusClose(); await sleep(1200);
      await ok('closing the workout ends the live timer', await until(async () => (await nCall('liveSet', { timer: '', scene: JSON.stringify(liveScene()), live: true, alerts: true })).shown === 0));

      if (part('widgets')) {
        /* widgets on the Home Screen; the rest timer is started there */
        await pause('live-widgets'); await back(); await ok('a rest started from the widget runs in IRON', TM && TM.id[0] === 'w' && TM.title === 'Rest', TM && TM.id + ' ' + sec());
        TM = null; timerChanged(); await sleep(500);
      }
      if (part('checks')) {
        /* Today's checks on the Home Screen, ticked there */
        const food = (p) => { S.food = { [t]: [{ n: 'Lunch', p, c: 900, t: 1 }] }; }, send = () => { save(); rerender(); wdSend(); };
        S.supps = [['cr', 'Creatine', '5 g', 'Morning'], ['om', 'Omega-3', '2 capsules', 'With meals'], ['d3', 'Vitamin D3', '2,000 IU', 'With meals'], ['mg', 'Magnesium', '300 mg', 'Evening']].map(([id, n, d, slot]) => ({ id, n, d, slot, c: '#2F5BFF' }));
        S.habits = [{ id: 'wa', n: 'Drink 3 L of water', e: '' }, { id: 'wk', n: 'Walk 10 minutes', e: '' }]; S.suppLog = { [t]: { cr: 1 } }; S.habitLog = { wa: { [t]: 1 } }; S.recov = []; food(96);
        /* a red score, and the person chose to train fully */
        S.wdata[t] = { rec: 21, src: 'checkin' }; S.rcheck = {}; S.ready[t] = 'g'; UI.tab = 'home'; send();
        await pause('live-checks'); await back(); await ok('lines ticked on both widgets are ticked in IRON', await until(() => (S.suppLog[t] || {}).om === 1 && S.suppLog[t].d3 === 1), JSON.stringify(S.suppLog[t])); await ok('what was ticked before stays', S.suppLog[t].cr === 1 && !S.suppLog[t].mg);
        await ok('+20 g on the widget counts once in IRON', await until(() => nutDay(t).p === 116), nutDay(t).p); await ok('the phone forgets a tick that IRON has saved', await until(async () => !(await nCall('widgetsTake')).ticks.length));
        S.supps.forEach((x) => { S.suppLog[t][x.id] = 1; }); S.habitLog = { wa: { [t]: 1 }, wk: { [t]: 1 } }; food(nutTargets(t).prot); send(); await pause('live-checks-done'); await back();
        /* the next day, without opening IRON: what it planned yesterday for today */
        const b = wdBoard(); b.chk.forEach((x, i) => { x.d = addD(t, i - 1); }); wdSend(); await nCall('widgetsSet', { board: JSON.stringify(b), taken: [] }); await pause('live-checks-new-day'); await back();
        S.supps = []; S.habits = []; S.suppLog = {}; S.food = {}; send(); await pause('live-checks-nothing'); await back();
        S.supps = [{ id: 'cr', n: 'Creatine monohydrate', d: '5 g', slot: 'Morning' }, { id: 'om', n: 'أوميغا 3', d: '2 capsules', slot: 'With meals' }, { id: 'd3', n: 'فيتامين د', d: '2,000 IU', slot: 'With meals' }]; S.habits = [{ id: 'wa', n: 'شرب 3 لترات ماء', e: '' }, { id: 'wk', n: 'المشي 10 دقائق', e: '' }]; S.suppLog = { [t]: { cr: 1 } }; S.habitLog = {}; food(96);
        S.prefs.lang = 'ar'; applyDisplay(); send(); await pause('live-checks-arabic'); await back(); S.prefs.lang = 'en'; applyDisplay(); send();
      }
      if (part('timer')) {
        /* IRON is closed while cardio runs, and a button still works */
        if (!cardioFor(t)) await ok('today has cardio', false); next(1); cardioTimer(t); await sleep(800); await pause('live-closed'); await sleep(120000); await ok('IRON was closed and opened again', false); return;
      }
      await pause('done'); return;
    }
    await until(() => !TM_AWAY); await until(() => TM && TM.adj === 15, 45000);
    await ok('a timer survives closing IRON, with the +15 from the island', TM && TM.adj === 15 && !!TM.done && TM.re[0] === 'cardio', TM && JSON.stringify({ adj: TM.adj, re: TM.re, left: sec() }));
    await ok('a tap on the live timer opens the workout', UI.tab === 'train', UI.tab);
    await ok('no errors in the app', errList().length === 0, JSON.stringify(errList().map((e) => e.msg)));
  } catch (e) { await ok('the run finished', false, (e && e.stack) || e); }
  if (TM) { TM = null; } startTimer('Rest', [{ l: 'Rest', s: 1500, c: COLORS.upper }]); await sleep(800);
  await pause('done');
})();
