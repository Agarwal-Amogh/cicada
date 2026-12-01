// Module 13, personal model evolution: has your life changed regime?
// Optimal partitioning (the exact search PELT speeds up; at journal sizes the
// plain O(n^2) search is fast) on standardised energy, emotion and workload,
// with a Gaussian mean-shift cost, a minimum segment of 7 written days and a
// BIC-style penalty of k * ln(n) per extra segment (k = 3 series). Each regime then gets its own state model so the
// time machine can show which links changed. A change point marks where the
// numbers shifted, not why.
import { mean, round, sd } from './maths';
import { fitStateModel } from './stateModel';
import type { DayFeatures, Meta, Status } from './types';

const SERIES = [
  { key: 'energy', get: (d: DayFeatures) => d.state.energy },
  { key: 'emotion', get: (d: DayFeatures) => d.state.emotion },
  { key: 'workload', get: (d: DayFeatures) => d.values.workload },
] as const;

export type Regime = { from: string; to: string; days: number; means: Record<string, number> };
export type CoefChange = { link: string; target: string; predictor: string; before: number; after: number; flipped: boolean };
export type Evolution = Meta & {
  changeDays: string[];
  regimes: Regime[];
  /** Links whose estimate moved 0.2+ between the last two regimes (each needs 14+ days). */
  changes: CoefChange[];
};

const MIN_SEG = 7;

/** `penalty` scales the BIC-style cost of each extra segment (k series x ln n). */
export function evolution(days: DayFeatures[], modelVersion = 'm13', penalty = 1): Evolution {
  const usable = days.filter((d) => SERIES.filter((s) => s.get(d) !== undefined).length >= 2);
  const n = usable.length;
  if (n < 2 * MIN_SEG) return { changeDays: [], regimes: [], changes: [], status: 'insufficient_data', n, modelVersion, limitations: ['Needs 14+ written days to look for changes.'] };
  const Z = SERIES.map((s) => {
    const xs = usable.map(s.get).filter((v): v is number => v !== undefined);
    const m = mean(xs);
    const v = sd(xs) || 1;
    return usable.map((d) => {
      const x = s.get(d);
      return x === undefined ? null : (x - m) / v;
    });
  });
  // Prefix sums per series over observed values, so a segment's cost is O(1).
  const pre = Z.map((z) => {
    const c = [0];
    const s = [0];
    const q = [0];
    z.forEach((v, i) => {
      c.push(c[i] + (v === null ? 0 : 1));
      s.push(s[i] + (v ?? 0));
      q.push(q[i] + (v ?? 0) ** 2);
    });
    return { c, s, q };
  });
  const cost = (a: number, b: number) =>
    pre.reduce((t, p) => {
      const k = p.c[b] - p.c[a];
      if (!k) return t;
      const sum = p.s[b] - p.s[a];
      return t + (p.q[b] - p.q[a]) - (sum * sum) / k;
    }, 0);
  const beta = penalty * SERIES.length * Math.log(n);
  const F = new Array<number>(n + 1).fill(Infinity);
  const last = new Array<number>(n + 1).fill(0);
  F[0] = -beta;
  for (let t = MIN_SEG; t <= n; t++)
    for (let s = 0; s <= t - MIN_SEG; s++) {
      if (s !== 0 && s < MIN_SEG) continue;
      const v = F[s] + cost(s, t) + beta;
      if (v < F[t]) {
        F[t] = v;
        last[t] = s;
      }
    }
  const cuts: number[] = [];
  for (let t = n; t > 0; t = last[t]) cuts.unshift(last[t]);
  const bounds = [...cuts.filter((c) => c > 0), n];
  let start = 0;
  const regimes: Regime[] = bounds.map((end) => {
    const seg = usable.slice(start, end);
    start = end;
    return {
      from: seg[0].day,
      to: seg[seg.length - 1].day,
      days: seg.length,
      means: Object.fromEntries(SERIES.map((s) => [s.key, round(mean(seg.map(s.get).filter((v): v is number => v !== undefined)))])),
    };
  });
  const changeDays = regimes.slice(1).map((r) => r.from);
  let changes: CoefChange[] = [];
  if (regimes.length >= 2) {
    const a = regimes[regimes.length - 2];
    const b = regimes[regimes.length - 1];
    const segA = days.filter((d) => d.day >= a.from && d.day <= a.to);
    const segB = days.filter((d) => d.day >= b.from && d.day <= b.to);
    if (segA.length >= 14 && segB.length >= 14) {
      const ma = fitStateModel(segA, { evaluate: false, boots: 60 });
      const mb = fitStateModel(segB, { evaluate: false, boots: 60 });
      changes = mb.coefficients.flatMap((c) => {
        const p = ma.coefficients.find((x) => x.target === c.target && x.predictor === c.predictor);
        if (!p || Math.abs(c.estimate - p.estimate) < 0.2) return [];
        return [{ link: `${c.predictor} -> ${c.target}`, target: c.target, predictor: c.predictor, before: p.estimate, after: c.estimate, flipped: Math.sign(c.estimate) !== Math.sign(p.estimate) && (p.supported || c.supported) }];
      });
    }
  }
  const status: Status = changeDays.length ? 'exploratory' : 'exploratory';
  return {
    changeDays,
    regimes,
    changes,
    status,
    n,
    modelVersion,
    limitations: [
      'A change point says your energy, emotion or workload shifted on average there; the reason is for you to say.',
      `Segments are at least ${MIN_SEG} written days, so short spells are not split out.`,
    ],
  };
}
