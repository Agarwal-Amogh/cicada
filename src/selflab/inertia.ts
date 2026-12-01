// Module 3, cognitive inertia: getting started and staying engaged.
// Continuous candidate dF/dt = ka (1 - F) - kd F. With evening journals we rarely
// know start delays in minutes, so activation is modelled discretely (how often
// starting was hard, and when). Disengagement is fitted continuously when stated
// focus spans exist: "lost focus after 40 minutes" is an event, "kept going for
// 2 hours straight" is censored (still going). The exponential MLE is
// kd = events / total time watched, mean span 1/kd.
import { mean, quantile, rng, round } from './maths';
import type { DayFeatures, Meta, Status, TimedObservation } from './types';

export type Inertia = Meta & {
  hardStartRate: number | null;
  /** How often starting was hard on low-energy days vs other days. */
  hardStartByEnergy: { low: number; other: number; nLow: number; nOther: number } | null;
  kd: number | null;
  kdInterval: [number, number] | null;
  /** Typical unbroken focus, in hours (median of the fitted exponential: ln2 / kd). */
  medianSpan: number | null;
  spans: { events: number; censored: number };
  /** Chance of still being focused after t hours. */
  survival: { hours: number; p: number }[] | null;
  /** How much worse work went on days with task switching (timed outcomes, -2..2). */
  switchingCost: { estimate: number; low: number; high: number; nWith: number; nWithout: number } | null;
  /** Suggested block length for planning, in hours. */
  blockHours: number;
  advice: string[];
};

export function inertia(days: DayFeatures[], timed: TimedObservation[], modelVersion = 'm5i'): Inertia {
  const starts = days.filter((d) => d.values.startDelay !== undefined);
  const hardStartRate = starts.length >= 5 ? round(mean(starts.map((d) => d.values.startDelay!))) : null;
  const low = starts.filter((d) => d.state.energy !== undefined && d.state.energy <= -1);
  const other = starts.filter((d) => d.state.energy !== undefined && d.state.energy > -1);
  const hardStartByEnergy = low.length >= 3 && other.length >= 3 ? { low: round(mean(low.map((d) => d.values.startDelay!))), other: round(mean(other.map((d) => d.values.startDelay!))), nLow: low.length, nOther: other.length } : null;

  const ev = days.flatMap((d) => (d.evidence.disengaged ?? []).map((o) => ({ t: o.value, event: true })));
  const ce = days.flatMap((d) => (d.evidence.sustained ?? []).map((o) => ({ t: o.value, event: false })));
  const spans = [...ev, ...ce];
  const mle = (xs: typeof spans) => {
    const events = xs.filter((x) => x.event).length;
    const time = xs.reduce((a, x) => a + x.t, 0);
    return events && time ? events / time : null;
  };
  const kd = spans.length >= 8 && ev.length >= 4 ? mle(spans) : null;
  let kdInterval: Inertia['kdInterval'] = null;
  if (kd) {
    const r = rng(31);
    const ks = Array.from({ length: 300 }, () => mle(spans.map(() => spans[r.int(spans.length)]))).filter((x): x is number => x !== null);
    kdInterval = [round(quantile(ks, 0.1)), round(quantile(ks, 0.9))];
  }
  const medianSpan = kd ? round(Math.log(2) / kd, 2) : null;
  const survival = kd ? [0.5, 1, 1.5, 2, 3].map((h) => ({ hours: h, p: round(Math.exp(-kd * h)) })) : null;

  // Switching: compare timed outcomes on days that mention switching with days that say nothing of it.
  const sw = new Set(days.filter((d) => d.values.switching === 1).map((d) => d.day));
  const work = timed.filter((t) => t.task !== 'energy' && t.task !== 'social');
  const w = work.filter((t) => sw.has(t.day)).map((t) => t.outcome);
  const wo = work.filter((t) => !sw.has(t.day)).map((t) => t.outcome);
  let switchingCost: Inertia['switchingCost'] = null;
  if (w.length >= 5 && wo.length >= 5) {
    const r = rng(41);
    const diffs = Array.from({ length: 300 }, () => mean(w.map(() => w[r.int(w.length)])) - mean(wo.map(() => wo[r.int(wo.length)])));
    switchingCost = { estimate: round(mean(w) - mean(wo)), low: round(quantile(diffs, 0.1)), high: round(quantile(diffs, 0.9)), nWith: w.length, nWithout: wo.length };
  }
  const blockHours = medianSpan ? Math.min(3, Math.max(0.5, Math.round(medianSpan * 2) / 2)) : 2;
  const advice: string[] = [];
  if (medianSpan) advice.push(`Your focus tends to hold for about ${medianSpan < 1 ? `${Math.round(medianSpan * 60)} minutes` : `${medianSpan} hours`}; plan blocks of ${blockHours} h with a break between.`);
  if (switchingCost && switchingCost.high < 0) advice.push('Work went worse on days you switched between tasks; group similar tasks together.');
  if (hardStartByEnergy && hardStartByEnergy.low > hardStartByEnergy.other + 0.15) advice.push('Starting is harder on low-energy days; begin those with a small, easy task.');
  const status: Status = !kd && !switchingCost && hardStartRate === null ? 'insufficient_data' : kd && kdInterval && kdInterval[0] > 0 ? 'validated' : 'exploratory';
  const limitations = ['Only spans you wrote down are used ("lost focus after 40 minutes", "for 2 hours straight").'];
  if (!kd) limitations.push('Not enough stated focus spans to fit a disengagement rate; using a 2-hour default block.');
  limitations.push('Start-up is modelled as how often starting was hard, because start delays are rarely written in minutes.');
  return { hardStartRate, hardStartByEnergy, kd: kd ? round(kd) : null, kdInterval, medianSpan, spans: { events: ev.length, censored: ce.length }, survival, switchingCost, blockHours, advice, status, n: spans.length + starts.length, modelVersion, limitations };
}
