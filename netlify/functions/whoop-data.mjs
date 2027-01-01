// Returns your recent WHOOP recovery, sleep, cycles, workouts and body measurements.
// WHOOP limits how many calls IRON makes for all its users together, so the phone says how many days it needs
// (?days=, one call per 25 records of each kind) and leaves the body measurements out (&body=0) when it has them.
import { getStore } from '@netlify/blobs';
import { rateLimit } from '../lib/guard.mjs';
// Token handling (refresh, rotation, which errors end a connection) lives in ../lib/whoop-token.mjs.
import { noteSync, loginOf } from '../lib/whoop-members.mjs';
import { openSession, dropSession, ensureFresh, authedFetch, pull, API, WhoopAuthError } from '../lib/whoop-token.mjs';

export default async (req) => {
  { const lim = await rateLimit(getStore('limits'), req, 'whoop-data', 30, 600); if (lim) return lim; }
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  const k = req.headers.get('x-iron-key') || '';
  if (k.length < 32) return json({ connected: false }, 401);
  const session = await openSession(getStore('whoop'), k);
  if (!session) return json({ connected: false }, 401);
  const q = new URL(req.url).searchParams, wantBody = q.get('body') !== '0';
  const days = Math.min(120, Math.max(1, parseInt(q.get('days') || '45', 10) || 45));
  const start = new Date(Date.now() - days * 864e5).toISOString();
  let rec, slp, cyc, wko, workoutAccess = true, partial = false;
  const denied = (e) => e instanceof WhoopAuthError || e.status === 401 || e.status === 403;
  // One kind of data failing doesn't hold back the rest, but the phone hears that the answer isn't complete.
  // "Too many requests" ends the whole answer: more calls would only make it worse.
  const part = (e) => { if (e.status === 429) throw e; if (!denied(e)) partial = true; return []; };
  try {
    await ensureFresh(session);
    rec = await pull(session, '/v2/recovery', { start, maxPages: 6 });
    [slp, cyc, wko] = await Promise.all([
      pull(session, '/v2/activity/sleep', { start, maxPages: 8 }).catch(part),
      pull(session, '/v2/cycle', { start, maxPages: 6 }).catch(part),
      // Workouts need the read:workout permission; connections made before it was requested
      // answer 401 or 403 here and must reconnect once to see workouts.
      pull(session, '/v2/activity/workout', { start, maxPages: 10 }).catch((e) => {
        if (denied(e)) workoutAccess = false;
        return part(e);
      }),
    ]);
  } catch (e) {
    // Only a login WHOOP has actually rejected is removed. A rate limit, an outage or a network
    // error answers 502, which the app shows as "sync failed, try again" and retries later.
    if (e instanceof WhoopAuthError) { await dropSession(session).catch(() => {}); return json({ connected: false }, 401); }
    if (e.status === 429) return json({ connected: true, error: 'busy', retryAfter: e.retryAfter || 60 }, 429);
    return json({ connected: true, error: e.message }, 502);
  }
  // whose login this is, for the reports page's member count; a sync never fails over it
  await noteSync(getStore('usage'), loginOf(session.id), [...rec, ...cyc, ...slp, ...wko]).catch(() => {});
  const records = rec.map(x => ({ cycle_id: x.cycle_id, sleep_id: x.sleep_id, created_at: x.created_at, state: x.score_state,
    rec: x.score ? x.score.recovery_score : null, rhr: x.score ? x.score.resting_heart_rate : null,
    hrv: x.score ? x.score.hrv_rmssd_milli : null, spo2: x.score ? x.score.spo2_percentage : null,
    skin: x.score ? x.score.skin_temp_celsius : null, calibrating: x.score ? !!x.score.user_calibrating : false }));
  const sleeps = slp.filter(x => !x.nap && x.score_state === 'SCORED' && x.score).map(x => {
    const st = x.score.stage_summary || {}, need = x.score.sleep_needed || {};
    return { id: x.id, start: x.start, end: x.end,
      perf: x.score.sleep_performance_percentage, eff: x.score.sleep_efficiency_percentage, cons: x.score.sleep_consistency_percentage, rr: x.score.respiratory_rate,
      inBed: st.total_in_bed_time_milli, awake: st.total_awake_time_milli, light: st.total_light_sleep_time_milli, deep: st.total_slow_wave_sleep_time_milli, rem: st.total_rem_sleep_time_milli,
      dist: st.disturbance_count, cycles: st.sleep_cycle_count,
      need: (need.baseline_milli || 0) + (need.need_from_sleep_debt_milli || 0) + (need.need_from_recent_strain_milli || 0) - (need.need_from_recent_nap_milli || 0) };
  });
  const cycles = cyc.filter(x => x.score_state === 'SCORED' && x.score).map(x => ({ id: x.id, start: x.start, end: x.end,
    strain: x.score.strain, kj: x.score.kilojoule, ahr: x.score.average_heart_rate, mhr: x.score.max_heart_rate,
    steps: x.score.step_count != null ? x.score.step_count : (x.step_count != null ? x.step_count : null) }));
  // Workouts: strain, heart rate and time in each heart-rate zone.
  const workouts = wko.filter(x => x.score_state === 'SCORED' && x.score).map(x => {
    const z = x.score.zone_durations || x.score.zone_duration || {};
    return { id: x.id, start: x.start, end: x.end, tz: x.timezone_offset, sport: x.sport_name || (x.sport_id != null ? 'sport ' + x.sport_id : 'activity'),
      strain: x.score.strain, ahr: x.score.average_heart_rate, mhr: x.score.max_heart_rate, kj: x.score.kilojoule, pct: x.score.percent_recorded,
      dist: x.score.distance_meter, alt: x.score.altitude_gain_meter,
      zones: [z.zone_zero_milli, z.zone_one_milli, z.zone_two_milli, z.zone_three_milli, z.zone_four_milli, z.zone_five_milli].map(v => v || 0) };
  });
  let body = null;
  if (wantBody) try {
    const br = await authedFetch(session, new URL(API + '/v2/user/measurement/body'));
    if (br.ok) { const b = await br.json(); body = { height: b.height_meter, weight: b.weight_kilogram, maxhr: b.max_heart_rate }; }
  } catch (e) {}
  return json({ connected: true, records, sleeps, cycles, workouts, workoutAccess, body, partial });
};
export const config = { path: '/api/whoop-data' };
