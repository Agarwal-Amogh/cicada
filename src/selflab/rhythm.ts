// Module 1, chronobiology-inspired rhythm curves (cosinor regression):
//   F(t) = M + A1 cos(wt - p1) + A2 cos(2wt - p2),  w = 2pi/24
// fitted per kind of task (and for reported energy) only from sentences that say
// both when it happened and how it went. The journal's save time is never used.
// Four candidates are compared by leave-one-out error: "time doesn't matter" (mean),
// four time bins, one harmonic, two harmonics. A waveform is shown only when a
// harmonic model wins; otherwise the bins (or nothing) are shown.
import { mean, quantile, rng, round, wridge } from './maths';
import type { Curve, Meta, Status, TimedObservation } from './types';

export const WINDOWS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type Window = (typeof WINDOWS)[number];
export const WINDOW_HOURS: Record<Window, [number, number]> = { morning: [5, 12], afternoon: [12, 17], evening: [17, 21], night: [21, 29] };
export const CURVES: Curve[] = ['learning', 'analytical', 'creative', 'routine', 'social', 'energy'];

export const windowOf = (hour: number): Window => {
  const h = hour < 5 ? hour + 24 : hour;
  return WINDOWS.find((w) => h >= WINDOW_HOURS[w][0] && h < WINDOW_HOURS[w][1]) ?? 'night';
};

export type WindowStat = { window: Window; n: number; mean: number; low: number; high: number };
export type ModelChoice = 'none' | 'bins' | 'harmonic1' | 'harmonic2';
export type TaskRhythm = Meta & {
  task: Curve;
  windows: WindowStat[];
  /** Leave-one-out mean absolute error of each candidate (lower is better). */
  comparison: Record<ModelChoice, number>;
  chosen: ModelChoice;
  /** The fitted curve, 7:00 to 24:00, with its 80% band. Only when a harmonic model was chosen. */
  curve: { hour: number; value: number; low: number; high: number }[] | null;
  /** Clock hours where it tends to go best and worst, from the chosen model. */
  peak: { hour: number; from: number; to: number; low: number; high: number } | null;
  trough: { hour: number; from: number; to: number } | null;
  /** 0..1: how tightly the peak time holds up across resampled data (1 = always the same hour). */
  consistency: number | null;
  /** The window that went best, only when its interval clears the others. */
  best: Window | null;
  /** How many observations fall in each window. */
  coverage: Record<Window, number>;
  evidence: TimedObservation[];
};

const MIN_TOTAL = 8;
const MIN_WINDOW = 3;
const DAY_HOURS = Array.from({ length: 18 }, (_, k) => 7 + k);

const basis = (h: number, k: 1 | 2) => {
  const w = (2 * Math.PI * h) / 24;
  return k === 1 ? [Math.cos(w), Math.sin(w)] : [Math.cos(w), Math.sin(w), Math.cos(2 * w), Math.sin(2 * w)];
};
/** Exact clock times count fully; "in the morning" (placed mid-window) counts half. */
const weight = (o: TimedObservation) => (o.precision === 'hour' ? 1 : 0.5);

const wfit = (obs: TimedObservation[], k: 1 | 2) =>
  wridge(obs.map((o) => basis(o.hour, k)), obs.map((o) => o.outcome), obs.map(weight), 0.3);
const evalH = (b: number[], h: number, k: 1 | 2) => b[0] + basis(h, k).reduce((a, v, j) => a + v * b[j + 1], 0);

function binMeans(obs: TimedObservation[]) {
  const m = {} as Record<Window, number>;
  const all = mean(obs.map((o) => o.outcome));
  for (const w of WINDOWS) {
    const xs = obs.filter((o) => windowOf(o.hour) === w).map((o) => o.outcome);
    m[w] = xs.length ? (mean(xs) * xs.length + all * 2) / (xs.length + 2) : all; // shrunk toward the overall mean
  }
  return m;
}

function looErrors(obs: TimedObservation[]): Record<ModelChoice, number> {
  const err: Record<ModelChoice, number> = { none: 0, bins: 0, harmonic1: 0, harmonic2: 0 };
  let wsum = 0;
  obs.forEach((o, i) => {
    const rest = obs.filter((_, j) => j !== i);
    const w = weight(o);
    wsum += w;
    err.none += w * Math.abs(mean(rest.map((x) => x.outcome)) - o.outcome);
    err.bins += w * Math.abs(binMeans(rest)[windowOf(o.hour)] - o.outcome);
    err.harmonic1 += w * Math.abs(evalH(wfit(rest, 1), o.hour, 1) - o.outcome);
    err.harmonic2 += rest.length >= 16 ? w * Math.abs(evalH(wfit(rest, 2), o.hour, 2) - o.outcome) : Infinity;
  });
  return { none: round(err.none / wsum), bins: round(err.bins / wsum), harmonic1: round(err.harmonic1 / wsum), harmonic2: Number.isFinite(err.harmonic2) ? round(err.harmonic2 / wsum) : Infinity };
}

/** A contiguous run of hours (within 7..24) whose value is in the top (or bottom) part of the curve's range. */
function band(values: { hour: number; value: number }[], top: boolean) {
  const vs = values.map((v) => v.value);
  const hi = Math.max(...vs);
  const lo = Math.min(...vs);
  const cut = top ? hi - 0.25 * (hi - lo) : lo + 0.25 * (hi - lo);
  const best = values.reduce((a, b) => ((top ? b.value > a.value : b.value < a.value) ? b : a));
  let from = best.hour;
  let to = best.hour;
  const ok = (h: number) => {
    const v = values.find((x) => x.hour === h);
    return v ? (top ? v.value >= cut : v.value <= cut) : false;
  };
  while (ok(from - 1)) from--;
  while (ok(to + 1)) to++;
  return { hour: best.hour, from, to: to + 1 };
}

export function rhythm(timed: TimedObservation[], modelVersion = 'm3'): TaskRhythm[] {
  return CURVES.map((task, t) => {
    const obs = timed.filter((o) => o.task === task);
    const r = rng(500 + t);
    const windows: WindowStat[] = WINDOWS.map((w) => {
      const xs = obs.filter((o) => windowOf(o.hour) === w).map((o) => o.outcome);
      let low = NaN;
      let high = NaN;
      if (xs.length >= MIN_WINDOW) {
        const ms = Array.from({ length: 300 }, () => mean(xs.map(() => xs[r.int(xs.length)])));
        low = quantile(ms, 0.1);
        high = quantile(ms, 0.9);
      }
      return { window: w, n: xs.length, mean: xs.length ? round(mean(xs)) : NaN, low: round(low), high: round(high) };
    });
    const coverage = Object.fromEntries(windows.map((w) => [w.window, w.n])) as Record<Window, number>;
    const ready = windows.filter((w) => w.n >= MIN_WINDOW).sort((a, b) => b.mean - a.mean);
    const best = ready[0] && ready.length > 1 && ready[0].low > Math.max(...ready.slice(1).map((w) => w.mean)) ? ready[0].window : null;
    const enough = obs.length >= MIN_TOTAL && new Set(obs.map((o) => windowOf(o.hour))).size >= 3;
    const comparison = enough ? looErrors(obs) : { none: NaN, bins: NaN, harmonic1: NaN, harmonic2: NaN };
    let chosen: ModelChoice = 'none';
    if (enough) {
      const order = (['none', 'bins', 'harmonic1', 'harmonic2'] as const).filter((k) => Number.isFinite(comparison[k])).sort((a, b) => comparison[a] - comparison[b]);
      chosen = order[0];
      // A second harmonic must clearly beat the first to be kept (simpler wins ties).
      if (chosen === 'harmonic2' && comparison.harmonic2 > comparison.harmonic1 - 0.005) chosen = 'harmonic1';
    }
    let curve: TaskRhythm['curve'] = null;
    let peak: TaskRhythm['peak'] = null;
    let trough: TaskRhythm['trough'] = null;
    let consistency: number | null = null;
    if (chosen === 'harmonic1' || chosen === 'harmonic2') {
      const k = chosen === 'harmonic1' ? 1 : 2;
      const b = wfit(obs, k);
      const boots: number[][] = [];
      const peaks: number[] = [];
      for (let i = 0; i < 200; i++) {
        const bb = wfit(obs.map(() => obs[r.int(obs.length)]), k);
        const vals = DAY_HOURS.map((h) => evalH(bb, h, k));
        boots.push(vals);
        peaks.push(DAY_HOURS[vals.indexOf(Math.max(...vals))]);
      }
      curve = DAY_HOURS.map((h, j) => ({ hour: h, value: round(evalH(b, h, k)), low: round(quantile(boots.map((v) => v[j]), 0.1)), high: round(quantile(boots.map((v) => v[j]), 0.9)) }));
      const top = band(curve, true);
      peak = { ...top, low: quantile(peaks, 0.1), high: quantile(peaks, 0.9) };
      trough = band(curve, false);
      // Mean resultant length of the bootstrap peak times on the 24 h circle.
      const c = mean(peaks.map((p) => Math.cos((2 * Math.PI * p) / 24)));
      const s = mean(peaks.map((p) => Math.sin((2 * Math.PI * p) / 24)));
      consistency = round(Math.hypot(c, s));
    } else if (chosen === 'bins' && ready.length >= 2) {
      const w0 = WINDOW_HOURS[ready[0].window];
      const wz = WINDOW_HOURS[ready[ready.length - 1].window];
      peak = { hour: (w0[0] + w0[1]) / 2, from: w0[0], to: Math.min(24, w0[1]), low: w0[0], high: w0[1] };
      trough = { hour: (wz[0] + wz[1]) / 2, from: wz[0], to: Math.min(24, wz[1]) };
    }
    const status: Status = !enough || ready.length < 2 ? 'insufficient_data' : chosen !== 'none' && (best || (consistency ?? 0) >= 0.6) ? 'validated' : 'exploratory';
    const limitations = ['Only sentences that say when something happened and how it went are used; the time you wrote the entry is not.'];
    if (!enough) limitations.push(`Needs ${MIN_TOTAL}+ timed ${task === 'energy' ? 'energy' : task} sentences across at least three parts of the day.`);
    else if (chosen === 'none') limitations.push('Knowing the time of day did not predict better than ignoring it, so no window is claimed.');
    else if (chosen === 'bins') limitations.push('Time bins predicted better than a smooth daily curve, so only windows are shown.');
    if (obs.some((o) => o.precision === 'window')) limitations.push('"In the morning" counts half as much as an exact time and is placed mid-window.');
    return { task, windows, comparison, chosen, curve, peak, trough, consistency, best, coverage, evidence: obs, status, n: obs.length, modelVersion, limitations };
  });
}

/** How much better (+) or worse (-) than usual a task has gone at a given hour; 0 when not known. */
export function suitabilityAt(r: TaskRhythm | undefined, hour: number): number {
  if (!r || r.status === 'insufficient_data' || r.chosen === 'none') return 0;
  if (r.curve) {
    const m = mean(r.curve.map((c) => c.value));
    const at = r.curve.find((c) => c.hour === Math.floor(hour)) ?? r.curve[r.curve.length - 1];
    return round(at.value - m);
  }
  const all = mean(r.evidence.map((o) => o.outcome));
  const w = r.windows.find((x) => x.window === windowOf(hour))!;
  return w.n ? round(((w.mean - all) * w.n) / (w.n + 3)) : 0;
}
