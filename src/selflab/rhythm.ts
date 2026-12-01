// M3, the cognitive navigator: which time of day each kind of task goes best,
// learned only from sentences that say both when and how it went. Untimed
// writing never feeds this. Harmonic fit y = b0 + b1 cos(2pi t/24) + b2 sin(2pi t/24),
// peak = atan2(b2, b1) * 24 / 2pi, compared with a "time doesn't matter" baseline.
import { mean, quantile, ridge, rng, round } from './maths';
import { type Meta, type Status, type Task, TASKS, type TimedObservation } from './types';

export const WINDOWS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type Window = (typeof WINDOWS)[number];
export const WINDOW_HOURS: Record<Window, [number, number]> = { morning: [5, 12], afternoon: [12, 17], evening: [17, 21], night: [21, 29] };

export const windowOf = (hour: number): Window => {
  const h = hour < 5 ? hour + 24 : hour;
  return WINDOWS.find((w) => h >= WINDOW_HOURS[w][0] && h < WINDOW_HOURS[w][1]) ?? 'night';
};

export type WindowStat = { window: Window; n: number; mean: number; low: number; high: number };
export type TaskRhythm = Meta & {
  task: Task;
  windows: WindowStat[];
  /** The window that went best, only when its interval clears the others. */
  best: Window | null;
  /** Harmonic peak, only when it beats the no-time baseline on held-out sentences. */
  peak: { hour: number; low: number; high: number; amplitude: number } | null;
  /** How much each window is above (+) or below (-) this task's usual, for planning. */
  suitability: Record<Window, number>;
  evidence: TimedObservation[];
};

const MIN_TOTAL = 8;
const MIN_WINDOW = 3;

function bootMean(xs: number[], seed: number) {
  const r = rng(seed);
  const ms = Array.from({ length: 300 }, () => mean(xs.map(() => xs[r.int(xs.length)])));
  return [quantile(ms, 0.1), quantile(ms, 0.9)];
}

const features = (h: number) => [Math.cos((2 * Math.PI * h) / 24), Math.sin((2 * Math.PI * h) / 24)];
const peakOf = (b: number[]) => (((Math.atan2(b[2], b[1]) * 24) / (2 * Math.PI)) % 24 + 24) % 24;

function harmonic(obs: TimedObservation[], seed: number) {
  if (obs.length < MIN_TOTAL || new Set(obs.map((o) => windowOf(o.hour))).size < 3) return null;
  const X = obs.map((o) => features(o.hour));
  const y = obs.map((o) => o.outcome);
  // Leave-one-out: does knowing the time beat ignoring it?
  let errH = 0;
  let errM = 0;
  for (let i = 0; i < obs.length; i++) {
    const tx = X.filter((_, j) => j !== i);
    const ty = y.filter((_, j) => j !== i);
    const b = ridge(tx, ty, 0.5);
    errH += Math.abs(b[0] + b[1] * X[i][0] + b[2] * X[i][1] - y[i]);
    errM += Math.abs(mean(ty) - y[i]);
  }
  if (errH >= errM) return null;
  const b = ridge(X, y, 0.5);
  const hour = peakOf(b);
  const r = rng(seed);
  const peaks: number[] = [];
  for (let k = 0; k < 300; k++) {
    const idx = obs.map(() => r.int(obs.length));
    const p = peakOf(ridge(idx.map((i) => X[i]), idx.map((i) => y[i]), 0.5));
    peaks.push(((p - hour + 36) % 24) - 12); // unwrap around the estimate
  }
  return { hour: round(hour, 1), low: round((hour + quantile(peaks, 0.1) + 24) % 24, 1), high: round((hour + quantile(peaks, 0.9) + 24) % 24, 1), amplitude: round(Math.hypot(b[1], b[2])) };
}

export function rhythm(timed: TimedObservation[], modelVersion = 'm3'): TaskRhythm[] {
  return TASKS.map((task, t) => {
    const obs = timed.filter((o) => o.task === task);
    const overall = obs.length ? mean(obs.map((o) => o.outcome)) : 0;
    const windows: WindowStat[] = WINDOWS.map((w, k) => {
      const xs = obs.filter((o) => windowOf(o.hour) === w).map((o) => o.outcome);
      const [low, high] = xs.length >= MIN_WINDOW ? bootMean(xs, 100 * t + k) : [NaN, NaN];
      return { window: w, n: xs.length, mean: xs.length ? round(mean(xs)) : NaN, low: round(low), high: round(high) };
    });
    const ready = windows.filter((w) => w.n >= MIN_WINDOW).sort((a, b) => b.mean - a.mean);
    const top = ready[0];
    const rest = ready.slice(1);
    const best = top && rest.length && top.low > Math.max(...rest.map((w) => w.mean)) ? top.window : null;
    const suitability = Object.fromEntries(WINDOWS.map((w) => {
      const s = windows.find((x) => x.window === w)!;
      // Shrink toward zero when a window has few sentences: 3 sentences count for half.
      return [w, s.n ? round(((s.mean - overall) * s.n) / (s.n + 3)) : 0];
    })) as Record<Window, number>;
    const status: Status = obs.length < MIN_TOTAL || ready.length < 2 ? 'insufficient_data' : best ? 'validated' : 'exploratory';
    const limitations = ['Only sentences that say when a task happened and how it went are used.'];
    if (status === 'insufficient_data') limitations.push(`Needs ${MIN_TOTAL}+ timed ${task} sentences across at least two parts of the day.`);
    if (obs.some((o) => o.precision === 'window')) limitations.push('"In the morning" is placed at the middle of the morning; exact times are rarer.');
    return { task, windows, best, peak: harmonic(obs, 500 + t), suitability, evidence: obs, status, n: obs.length, modelVersion, limitations };
  });
}
