// Module 2, cognitive energy dynamics (a budget, inspired by resource models):
//   G(t+1) = G(t) - D(t+1) + Q(t+1)
// G is reported mental energy (-2..2), D the day's demands, Q its restorative
// conditions. We fit  G(t+1) - G(t) = c - sum d_k D_k + sum q_j Q_j  by ridge
// regression on consecutive written days, with bootstrap intervals, and check it
// predicts held-out days better than "same as yesterday". Subjective energy only:
// nothing here is literal biological energy.
import { addDays } from '@/domain/dates';

import { clamp, mean, quantile, ridge, rng, round, sd } from './maths';
import type { DayFeatures, Meta, Status, TimedObservation } from './types';

export const DEMANDS = ['workload', 'taskHours', 'switching'] as const;
export const RESTORES = ['sleep', 'exercise', 'rest', 'social'] as const;
type Term = (typeof DEMANDS)[number] | (typeof RESTORES)[number];
const TERMS: Term[] = [...DEMANDS, ...RESTORES];
export const TERM_LABEL: Record<Term, string> = {
  workload: 'a heavy work day',
  taskHours: 'each hour of focused work',
  switching: 'switching between tasks',
  sleep: 'each extra hour of sleep',
  exercise: 'exercise',
  rest: 'a nap, walk or rest',
  social: 'time with people',
};

export type EnergyEffect = { term: Term; estimate: number; low: number; high: number; supported: boolean };
export type EnergyModel = Meta & {
  effects: EnergyEffect[];
  /** Held-out mean absolute error of the budget vs "same as yesterday". */
  maeBudget: number | null;
  maePersistence: number | null;
  /** Hours of focused work after which an average day is expected to end drained (energy <= -1). */
  capacityHours: number | null;
  workloadSensitivity: EnergyEffect | null;
  restorative: EnergyEffect[];
  /** Day mixes expected not to drain you, most work first. */
  sustainable: { workload: number; taskHours: number; exercise: number; rest: number; change: number }[];
};

/** Stated hours of work per day (from "for 2 hours" in task sentences). Unknown if nothing was timed. */
export function taskHoursByDay(timed: TimedObservation[]) {
  const m = new Map<string, number>();
  for (const t of timed) if (t.hours !== null && t.task !== 'social' && t.task !== 'energy') m.set(t.day, (m.get(t.day) ?? 0) + t.hours);
  return m;
}

type Row = { x: (number | null)[]; dy: number; prev: number; next: number; day: string };

export function energyModel(days: DayFeatures[], timed: TimedObservation[], modelVersion = 'm2'): EnergyModel {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const hours = taskHoursByDay(timed);
  const rows: Row[] = [];
  for (const d of days) {
    const g1 = d.state.energy;
    const g0 = byDay.get(addDays(d.day, -1))?.state.energy;
    if (g1 === undefined || g0 === undefined) continue;
    const v = d.values;
    const x = [v.workload ?? null, hours.get(d.day) ?? null, v.switching ?? (d.topics.length ? 0 : null), v.sleep === undefined ? null : v.sleep - 7, v.exercise ?? null, v.rest ?? null, v.social ?? null];
    rows.push({ x, dy: g1 - g0, prev: g0, next: g1, day: d.day });
  }
  const empty: EnergyModel = { effects: [], maeBudget: null, maePersistence: null, capacityHours: null, workloadSensitivity: null, restorative: [], sustainable: [], status: 'insufficient_data', n: rows.length, modelVersion, limitations: ['Needs 14+ pairs of consecutive days that both mention energy.'] };
  if (rows.length < 14) return empty;

  const centre = TERMS.map((_, j) => mean(rows.map((r) => r.x[j]).filter((v): v is number => v !== null)) || 0);
  const X = (rs: Row[]) => rs.map((r) => r.x.map((v, j) => (v ?? centre[j]) - centre[j]));
  const fit = (rs: Row[]) => ridge(X(rs), rs.map((r) => r.dy), 2);
  const beta = fit(rows);
  const r = rng(21);
  const boots = Array.from({ length: 150 }, () => fit(rows.map(() => rows[r.int(rows.length)])));
  const effects: EnergyEffect[] = TERMS.map((t, j) => {
    const xs = boots.map((b) => b[j + 1]);
    const low = round(quantile(xs, 0.1));
    const high = round(quantile(xs, 0.9));
    return { term: t, estimate: round(beta[j + 1]), low, high, supported: low > 0 || high < 0 };
  });

  // Rolling-origin check: predict G(t+1) = G(t) + predicted change, using only earlier pairs.
  const eb: number[] = [];
  const ep: number[] = [];
  for (let i = 14; i < rows.length; i++) {
    const b = fit(rows.slice(0, i));
    const xi = X([rows[i]])[0];
    const pred = clamp(rows[i].prev + b[0] + xi.reduce((a, v, j) => a + v * b[j + 1], 0), -2, 2);
    eb.push(Math.abs(pred - rows[i].next));
    ep.push(Math.abs(rows[i].prev - rows[i].next));
  }
  const maeBudget = eb.length ? round(mean(eb)) : null;
  const maePersistence = ep.length ? round(mean(ep)) : null;
  const beats = maeBudget !== null && maePersistence !== null && maeBudget < maePersistence;

  const at = (term: Term) => effects.find((e) => e.term === term)!;
  const typical = mean(days.map((d) => d.state.energy).filter((v): v is number => v !== undefined));
  const perHour = at('taskHours');
  // On a normal-workload day, how many hours of focused work until energy is expected to
  // drop by half a point from the day before (a drop you'd notice)?
  const capacityHours =
    perHour.supported && perHour.estimate < 0 ? round(clamp(centre[1] + (beta[0] + (0 - centre[0]) * beta[1] + 0.5) / -perHour.estimate, 0, 14), 1) : null;
  void typical;
  const restorative = effects.filter((e) => (RESTORES as readonly string[]).includes(e.term) && e.estimate > 0).sort((a, b) => b.estimate - a.estimate);

  const predictChange = (w: number, h: number, ex: number, rest: number) =>
    beta[0] + (w - centre[0]) * beta[1] + (h - centre[1]) * beta[2] + (0 - centre[2]) * beta[3] + (0 - centre[3]) * beta[4] + (ex - centre[4]) * beta[5] + (rest - centre[5]) * beta[6] + (0 - centre[6]) * beta[7];
  const sustainable = [];
  for (const w of [1, 0, -1]) for (const h of [8, 6, 4, 2]) for (const ex of [0, 1]) for (const rest of [0, 1]) {
    const change = predictChange(w, h, ex, rest);
    if (change >= -0.1) sustainable.push({ workload: w, taskHours: h, exercise: ex, rest, change: round(change) });
  }
  sustainable.sort((a, b) => b.taskHours - a.taskHours || b.workload - a.workload || a.exercise + a.rest - (b.exercise + b.rest));

  const status: Status = beats && effects.some((e) => e.supported) ? 'validated' : 'exploratory';
  const limitations = [
    'Energy here is how energetic you said you felt, not a body measurement.',
    'Hours of work come only from sentences that state a length ("for 2 hours").',
  ];
  if (!beats) limitations.push('The budget did not predict next-day energy better than "same as yesterday" yet.');
  if (capacityHours === null) limitations.push('No clear per-hour cost of work yet, so no capacity is estimated.');
  void sd;
  return { effects, maeBudget, maePersistence, capacityHours, workloadSensitivity: at('workload'), restorative, sustainable: sustainable.slice(0, 4), status, n: rows.length, modelVersion, limitations };
}
