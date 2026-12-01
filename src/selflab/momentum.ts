// Module 7, motivation momentum:  M(t+1) = alpha M(t) + beta P(t) - gamma B(t) + c
// P is reported progress and B reported obstacles on day t (from any goal, and from
// habit ticks). A day that mentions no goal at all has unknown P and B, not zero.
// Goals that stop being mentioned are "not mentioned lately", never "abandoned".
import { addDays } from '@/domain/dates';
import type { Habit, HabitCheck } from '@/domain/types';

import { mean, quantile, ridge, rng, round } from './maths';
import type { DayFeatures, Mention, Meta, Status } from './types';

export type Goal = {
  name: string;
  source: 'journal' | 'habit';
  days: number;
  progress: number;
  obstacles: number;
  firstDay: string;
  lastDay: string;
  /** Mentioned in the last 14 days of the journal? */
  active: boolean;
  obstacleQuotes: string[];
};
export type Momentum = Meta & {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  intervals: Partial<Record<'alpha' | 'beta' | 'gamma', [number, number]>>;
  maeModel: number | null;
  maePersistence: number | null;
  goals: Goal[];
  /** Progress rate on days with and without each condition. */
  conditions: { condition: string; withRate: number; withoutRate: number; n: number }[];
};

export function momentum(days: DayFeatures[], mentions: Mention[], habits?: { habits: Habit[]; checks: HabitCheck[] }, modelVersion = 'm7'): Momentum {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const last = days.length ? days[days.length - 1].day : '';
  const goalsDay = new Map<string, { p: number; b: number }>();
  for (const m of mentions) {
    if (m.kind !== 'goal') continue;
    const g = goalsDay.get(m.day) ?? { p: 0, b: 0 };
    if (m.value > 0) g.p = 1;
    if (m.value < 0) g.b = 1;
    goalsDay.set(m.day, g);
  }
  for (const c of habits?.checks ?? []) if (byDay.has(c.day)) goalsDay.set(c.day, { ...(goalsDay.get(c.day) ?? { p: 0, b: 0 }), p: 1 });

  type Row = { m0: number; m1: number; p: number | null; b: number | null };
  const rows: Row[] = [];
  for (const d of days) {
    const m1 = byDay.get(addDays(d.day, 1))?.state.motivation;
    const m0 = d.state.motivation;
    if (m0 === undefined || m1 === undefined) continue;
    const g = goalsDay.get(d.day);
    rows.push({ m0, m1, p: g ? g.p : null, b: g ? g.b : null });
  }
  let alpha = null;
  let beta = null;
  let gamma = null;
  const intervals: Momentum['intervals'] = {};
  let maeModel: number | null = null;
  let maePersistence: number | null = null;
  if (rows.length >= 14) {
    const cp = mean(rows.flatMap((r) => (r.p === null ? [] : [r.p]))) || 0;
    const cb = mean(rows.flatMap((r) => (r.b === null ? [] : [r.b]))) || 0;
    const X = (rs: Row[]) => rs.map((r) => [r.m0, (r.p ?? cp) - cp, (r.b ?? cb) - cb]);
    const fit = (rs: Row[]) => ridge(X(rs), rs.map((r) => r.m1), 0.5);
    const b = fit(rows);
    alpha = round(b[1]);
    beta = round(b[2]);
    gamma = round(-b[3]);
    const r = rng(91);
    const bs = Array.from({ length: 150 }, () => fit(rows.map(() => rows[r.int(rows.length)])));
    intervals.alpha = [round(quantile(bs.map((x) => x[1]), 0.1)), round(quantile(bs.map((x) => x[1]), 0.9))];
    intervals.beta = [round(quantile(bs.map((x) => x[2]), 0.1)), round(quantile(bs.map((x) => x[2]), 0.9))];
    intervals.gamma = [round(quantile(bs.map((x) => -x[3]), 0.1)), round(quantile(bs.map((x) => -x[3]), 0.9))];
    const em: number[] = [];
    const ep: number[] = [];
    for (let i = 10; i < rows.length; i++) {
      const bb = fit(rows.slice(0, i));
      const x = X([rows[i]])[0];
      em.push(Math.abs(bb[0] + x[0] * bb[1] + x[1] * bb[2] + x[2] * bb[3] - rows[i].m1));
      ep.push(Math.abs(rows[i].m0 - rows[i].m1));
    }
    maeModel = round(mean(em));
    maePersistence = round(mean(ep));
  }

  const goalMap = new Map<string, Goal>();
  for (const m of mentions.filter((x) => x.kind === 'goal').sort((a, b) => a.day.localeCompare(b.day))) {
    const g = goalMap.get(m.name) ?? { name: m.name, source: 'journal' as const, days: 0, progress: 0, obstacles: 0, firstDay: m.day, lastDay: m.day, active: false, obstacleQuotes: [] };
    g.days++;
    if (m.value > 0) g.progress++;
    if (m.value < 0) {
      g.obstacles++;
      if (g.obstacleQuotes.length < 3) g.obstacleQuotes.push(m.quote);
    }
    g.lastDay = m.day;
    goalMap.set(m.name, g);
  }
  for (const h of habits?.habits ?? []) {
    const ticks = (habits?.checks ?? []).filter((c) => c.habitId === h.id).map((c) => c.day).sort();
    if (ticks.length) goalMap.set(`habit:${h.name}`, { name: h.name, source: 'habit', days: ticks.length, progress: ticks.length, obstacles: 0, firstDay: ticks[0], lastDay: ticks[ticks.length - 1], active: false, obstacleQuotes: [] });
  }
  const goals = [...goalMap.values()].map((g) => ({ ...g, active: !!last && g.lastDay >= addDays(last, -13) }));

  const conditions = ([
    ['7.5 h+ sleep', (d: DayFeatures) => (d.values.sleep === undefined ? undefined : d.values.sleep >= 7.5)],
    ['exercise', (d: DayFeatures) => (d.values.exercise === undefined ? undefined : d.values.exercise === 1)],
    ['heavy work day', (d: DayFeatures) => (d.values.workload === undefined ? undefined : d.values.workload >= 1)],
  ] as const).flatMap(([condition, test]) => {
    const known = days.filter((d) => goalsDay.has(d.day) && test(d) !== undefined);
    const w = known.filter((d) => test(d));
    const wo = known.filter((d) => !test(d));
    if (w.length < 3 || wo.length < 3) return [];
    return [{ condition, withRate: round(mean(w.map((d) => goalsDay.get(d.day)!.p))), withoutRate: round(mean(wo.map((d) => goalsDay.get(d.day)!.p))), n: known.length }];
  });
  const supported = intervals.beta && intervals.beta[0] > 0;
  const status: Status = alpha === null ? 'insufficient_data' : supported && maeModel !== null && maePersistence !== null && maeModel < maePersistence ? 'validated' : 'exploratory';
  return {
    alpha,
    beta,
    gamma,
    intervals,
    maeModel,
    maePersistence,
    goals,
    conditions,
    status,
    n: rows.length,
    modelVersion,
    limitations: [
      'Progress and obstacles come only from what you wrote ("made progress on", "stuck on") and habit ticks.',
      'A goal you stop mentioning is shown as "not mentioned lately", not as abandoned.',
    ],
  };
}
