// One training week as the phone sends it to the AI routes (coach review and the training chat).
// Only numbers and app-written labels fit this shape: no names, notes or photos.
import { z } from 'zod';

export const n = () => z.number().finite().nullable().optional();
export const s = (max) => z.string().max(max);
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const Week = z.strictObject({
  lang: z.enum(['en', 'ar']).optional(),
  units: z.enum(['kg', 'lb']).optional(),
  from: date, to: date, complete: z.boolean(),
  goal: s(20).optional(), level: n(),
  phase: z.strictObject({ name: s(40), cycle: z.number().int(), week: z.number().int(), of: z.number().int(), deload: z.boolean(), rir: s(4) }),
  sessions: z.strictObject({ done: z.number().int(), planned: z.number().int() }),
  volume: z.strictObject({ kg: z.number().finite(), sets: z.number().int(), prevKg: n() }),
  prs: z.array(z.strictObject({ lift: s(60), e1rm: z.number().finite(), up: z.number().finite() })).max(8),
  lifts: z.array(z.strictObject({ lift: s(60), sets: s(80), e1rm: z.number().finite(), prevE1rm: n() })).max(12),
  stalled: z.array(z.strictObject({ lift: s(60), sessions: z.number().int() })).max(5),
  recovery: z.strictObject({ avg: n(), prevAvg: n(), redDays: n(), sleepH: n(), dayStrain: n(), hrv: n(), rhr: n() }),
  weekLevel: z.enum(['push', 'ease', 'normal']).nullable(),
  adjustments: z.array(s(160)).max(8),
  body: z.strictObject({ weightKg: n(), changeKg: n(), fatPct: n() }),
  nutrition: z.strictObject({ proteinG: n(), proteinTargetG: n(), kcal: n(), kcalTarget: n(), daysLogged: z.number().int() }),
  supplementsPct: n(), habitsPct: n(),
  injuries: z.array(s(30)).max(6),
  goals: z.array(z.strictObject({ name: s(60), pct: z.number().finite(), eta: s(12).nullable() })).max(4),
  nextFocus: s(300),
});
