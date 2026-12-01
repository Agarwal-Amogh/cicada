// Module 6, recovery dynamics (from control systems: return toward a set point).
// Continuous candidate dX/dt = -k (X - baseline) + U(t); on daily data its discrete
// form is  X(t+1) - b = rho (X(t) - b) + effects of U,  with rho = e^(-k).
// Compared with a second-order version (two past days) and with "same as yesterday";
// the second order is kept only if it predicts held-out days better.
// Recovery intervals are counted from real dips; a dip whose end was never written
// about is censored (its length is "at least"), never assumed to have ended.
import { addDays } from '@/domain/dates';

import { mean, quantile, ridge, rng, round } from './maths';
import type { DayFeatures, Meta, StateVar, Status } from './types';

const TRACKED: StateVar[] = ['energy', 'emotion', 'recovery'];
const HELPERS = ['rest', 'exercise', 'social'] as const;

export type RecoveryOfState = {
  state: StateVar;
  baseline: number;
  /** Per-day pull back toward baseline (k), and the implied half-life in days. */
  k: number | null;
  halfLifeDays: number | null;
  kInterval: [number, number] | null;
  /** Held-out errors: first order, second order, same-as-yesterday. */
  mae: { first: number; second: number | null; persistence: number } | null;
  chosen: 'first' | 'second' | 'none';
  /** Dips below baseline - 1 and how many written days they took to come back within 0.5. */
  episodes: { start: string; days: number | null; censored: boolean; helped: string[] }[];
  medianDays: number | null;
  /** Average next-day rise after a dip, with and without each activity. */
  helpers: { activity: string; withRise: number; withoutRise: number; n: number }[];
};
export type RecoveryModel = Meta & { states: RecoveryOfState[] };

function km(episodes: { days: number | null; censored: boolean }[]) {
  // Kaplan-Meier median of recovery time with censoring.
  const times = [...new Set(episodes.map((e) => e.days ?? 0))].sort((a, b) => a - b);
  let s = 1;
  for (const t of times) {
    const atRisk = episodes.filter((e) => (e.days ?? 0) >= t).length;
    const events = episodes.filter((e) => !e.censored && e.days === t).length;
    if (!atRisk) continue;
    s *= 1 - events / atRisk;
    if (s <= 0.5) return t;
  }
  return null;
}

function ofState(days: DayFeatures[], s: StateVar): RecoveryOfState | null {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const vals = days.map((d) => d.state[s]).filter((v): v is number => v !== undefined);
  if (vals.length < 14) return null;
  const b = mean(vals);
  type P = { x0: number; x1: number; xm: number | null; u: number[] };
  const pairs: P[] = [];
  for (const d of days) {
    const x1 = d.state[s];
    const x0 = byDay.get(addDays(d.day, -1))?.state[s];
    if (x1 === undefined || x0 === undefined) continue;
    const xm = byDay.get(addDays(d.day, -2))?.state[s] ?? null;
    pairs.push({ x0: x0 - b, x1: x1 - b, xm: xm === null ? null : xm - b, u: HELPERS.map((h) => d.values[h] ?? 0) });
  }
  let k: number | null = null;
  let kInterval: [number, number] | null = null;
  let mae: RecoveryOfState['mae'] = null;
  let chosen: RecoveryOfState['chosen'] = 'none';
  if (pairs.length >= 12) {
    const f1 = (ps: P[]) => ridge(ps.map((p) => [p.x0, ...p.u]), ps.map((p) => p.x1), 0.5);
    const two = pairs.filter((p) => p.xm !== null);
    const f2 = (ps: P[]) => ridge(ps.map((p) => [p.x0, p.xm!, ...p.u]), ps.map((p) => p.x1), 0.5);
    const e1: number[] = [];
    const e2: number[] = [];
    const ep: number[] = [];
    for (let i = 10; i < pairs.length; i++) {
      const b1 = f1(pairs.slice(0, i));
      const p = pairs[i];
      e1.push(Math.abs(b1[0] + b1[1] * p.x0 + p.u.reduce((a, v, j) => a + v * b1[j + 2], 0) - p.x1));
      ep.push(Math.abs(p.x0 - p.x1));
      if (p.xm !== null) {
        const tr = pairs.slice(0, i).filter((q) => q.xm !== null);
        if (tr.length >= 10) {
          const b2 = f2(tr);
          e2.push(Math.abs(b2[0] + b2[1] * p.x0 + b2[2] * p.xm + p.u.reduce((a, v, j) => a + v * b2[j + 3], 0) - p.x1));
        }
      }
    }
    mae = { first: round(mean(e1)), second: e2.length >= 8 ? round(mean(e2)) : null, persistence: round(mean(ep)) };
    chosen = mae.second !== null && mae.second < mae.first - 0.02 ? 'second' : mae.first < mae.persistence ? 'first' : 'none';
    const rho = f1(pairs)[1];
    const r = rng(77 + s.length);
    const rhos = Array.from({ length: 150 }, () => f1(pairs.map(() => pairs[r.int(pairs.length)]))[1]);
    const toK = (x: number) => -Math.log(Math.min(0.99, Math.max(0.01, x)));
    if (rho > 0 && rho < 1) {
      k = round(toK(rho));
      kInterval = [round(toK(quantile(rhos, 0.9))), round(toK(quantile(rhos, 0.1)))];
    }
    void two;
  }
  // Episodes: a dip below baseline - 1, followed over the next written days.
  const written = days.filter((d) => d.state[s] !== undefined);
  const episodes: RecoveryOfState['episodes'] = [];
  for (let i = 0; i < written.length; i++) {
    const d = written[i];
    const prev = written[i - 1];
    if (d.state[s]! > b - 1 || (prev && prev.state[s]! <= b - 1 && prev.day === addDays(d.day, -1))) continue;
    let end: number | null = null;
    let censored = true;
    const helped = new Set<string>();
    for (let j = i + 1; j < written.length; j++) {
      const gap = (new Date(written[j].day).getTime() - new Date(written[j - 1].day).getTime()) / 86_400_000;
      if (gap > 2) break; // a gap in writing: we don't know what happened, so the episode is censored
      for (const h of HELPERS) if (written[j].values[h] === 1) helped.add(h);
      if (written[j].state[s]! >= b - 0.5) {
        end = Math.round((new Date(written[j].day).getTime() - new Date(d.day).getTime()) / 86_400_000);
        censored = false;
        break;
      }
      end = Math.round((new Date(written[j].day).getTime() - new Date(d.day).getTime()) / 86_400_000);
    }
    episodes.push({ start: d.day, days: end, censored, helped: [...helped] });
  }
  const dips = days.filter((d) => d.state[s] !== undefined && d.state[s]! <= b - 1);
  const helpers = HELPERS.flatMap((h) => {
    const rise = (withIt: boolean) =>
      dips.flatMap((d) => {
        const n = byDay.get(addDays(d.day, 1));
        if (!n || n.state[s] === undefined || n.values[h] === undefined || (n.values[h] === 1) !== withIt) return [];
        return [n.state[s]! - d.state[s]!];
      });
    const w = rise(true);
    const wo = rise(false);
    return w.length >= 2 && wo.length >= 2 ? [{ activity: h, withRise: round(mean(w)), withoutRise: round(mean(wo)), n: w.length + wo.length }] : [];
  });
  return { state: s, baseline: round(b), k, halfLifeDays: k ? round(Math.log(2) / k, 1) : null, kInterval, mae, chosen, episodes, medianDays: km(episodes), helpers };
}

export function recoveryModel(days: DayFeatures[], modelVersion = 'm6'): RecoveryModel {
  const states = TRACKED.map((s) => ofState(days, s)).filter((x): x is RecoveryOfState => x !== null);
  const status: Status = !states.length ? 'insufficient_data' : states.some((s) => s.chosen !== 'none' && s.episodes.length >= 3) ? 'validated' : 'exploratory';
  return {
    states,
    status,
    n: days.length,
    modelVersion,
    limitations: [
      'Recovery means your reports returning to your usual, not a medical recovery.',
      'A dip followed by days without writing is counted as "at least" that long, never as recovered.',
      'Activities on recovery days are associations: you may rest because you are already recovering.',
    ],
  };
}
