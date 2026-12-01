// The coupled state model:  X(t+1) = c + A X(t) + B U(t+1) + e
// X = [cognition, emotion, rhythm, energy, motivation, recovery], U = [sleep, workload,
// exercise, social, lateScreen, rest]. Ridge regression per state; uncertainty from
// bootstrap refits; rolling-origin evaluation against three simple baselines.
// Small first: each state starts with only its own yesterday and the inputs. Links
// between different states (the off-diagonal of A) are added only once there are
// enough paired days to estimate them. Coefficients describe the journal's numbers,
// not causes and not brain wiring.
import { addDays } from '@/domain/dates';

import { clamp, hash, mean, quantile, ridge, rng, round, sd } from './maths';
import { type DayFeatures, INPUTS, type InputVar, type Meta, STATES, type StateVar, type Status } from './types';

export const PREDICTORS = [...STATES.map((s) => `prev.${s}` as const), ...INPUTS] as const;
export type Predictor = (typeof PREDICTORS)[number];

export type Coefficient = {
  target: StateVar;
  predictor: Predictor;
  estimate: number;
  /** Bootstrap standard error. */
  se: number;
  /** 80% bootstrap interval. */
  low: number;
  high: number;
  /** The interval stays on one side of zero. */
  supported: boolean;
};

export type StateFit = {
  target: StateVar;
  /** Which predictors this state's equation uses. */
  uses: Predictor[];
  intercept: number;
  coef: Partial<Record<Predictor, number>>;
  /** Bootstrap draws of [intercept, ...coef over `uses`], for simulation. */
  draws: number[][];
  residualSd: number;
  /** Training means of the predictors (missing predictors are filled with these). */
  centre: Partial<Record<Predictor, number>>;
  n: number;
};

export type Evaluation = {
  target: StateVar;
  /** Days predicted, each using only earlier days. */
  n: number;
  maeModel: number;
  maeMean: number;
  maePersistence: number;
  maeMovingAverage: number;
  beatsBaselines: boolean;
};

export type StateModel = Meta & {
  fits: Partial<Record<StateVar, StateFit>>;
  coefficients: Coefficient[];
  evaluation: Evaluation[];
  /** Largest row sum of |A|: below 1 means simulated days cannot run away. */
  stability: number;
  /** Whether links between different states were estimated (needs enough days). */
  coupled: boolean;
  /** Observed range of each input, so simulations can refuse to extrapolate. */
  inputRange: Partial<Record<InputVar, [number, number]>>;
  /** Every input combination seen, for spotting new combinations. */
  inputSeen: number[][];
  trainedThrough: string | null;
};

export type ModelOptions = { lambda?: number; boots?: number; seed?: number; minDays?: number; coupleAt?: number; evaluate?: boolean };
const DEFAULTS = { lambda: 2, boots: 150, seed: 11, minDays: 14, coupleAt: 40, evaluate: true };

/** Rhythm is built from sleep, so sleep can't also "explain" it. */
const EXCLUDE: Partial<Record<StateVar, Predictor[]>> = { rhythm: ['sleep'] };

type Row = { x: (number | null)[]; y: number; day: string };

function valueOf(d: DayFeatures | undefined, p: Predictor): number | undefined {
  if (!d) return undefined;
  return p.startsWith('prev.') ? undefined : d.values[p as InputVar];
}

/** Pairs each day with the day before it. A missing yesterday means missing lag values, not zeros. */
function rows(days: DayFeatures[], target: StateVar, uses: Predictor[]): Row[] {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const out: Row[] = [];
  for (const d of days) {
    const y = d.state[target];
    if (y === undefined) continue;
    const prev = byDay.get(addDays(d.day, -1));
    const x = uses.map((p) => (p.startsWith('prev.') ? prev?.state[p.slice(5) as StateVar] : valueOf(d, p)) ?? null);
    if (x.filter((v) => v !== null).length < Math.min(3, uses.length)) continue; // too little known about this day
    out.push({ x, y, day: d.day });
  }
  return out;
}

/** Which predictors each state uses: its own yesterday and the inputs, plus other states once there's enough data. */
export function structure(days: DayFeatures[], coupleAt: number): Record<StateVar, Predictor[]> {
  const out = {} as Record<StateVar, Predictor[]>;
  for (const s of STATES) {
    const n = days.filter((d) => d.state[s] !== undefined).length;
    const lags = n >= coupleAt ? STATES.map((t) => `prev.${t}` as Predictor) : [`prev.${s}` as Predictor];
    out[s] = [...lags, ...INPUTS].filter((p) => !(EXCLUDE[s] ?? []).includes(p));
  }
  return out;
}

function fitRows(rs: Row[], target: StateVar, uses: Predictor[], o: typeof DEFAULTS, withDraws: boolean): StateFit | null {
  if (rs.length < o.minDays) return null;
  const centre: StateFit['centre'] = {};
  uses.forEach((p, j) => {
    const seen = rs.map((r) => r.x[j]).filter((v): v is number => v !== null);
    centre[p] = seen.length ? mean(seen) : 0;
  });
  const X = rs.map((r) => r.x.map((v, j) => (v ?? centre[uses[j]]!) - centre[uses[j]]!));
  const y = rs.map((r) => r.y);
  const beta = ridge(X, y, o.lambda);
  const resid = y.map((yi, i) => yi - beta[0] - X[i].reduce((a, x, j) => a + x * beta[j + 1], 0));
  const draws: number[][] = [];
  if (withDraws) {
    const r = rng(o.seed + target.length * 7 + uses.length);
    for (let b = 0; b < o.boots; b++) {
      const idx = rs.map(() => r.int(rs.length));
      draws.push(ridge(idx.map((i) => X[i]), idx.map((i) => y[i]), o.lambda));
    }
  }
  const coef: StateFit['coef'] = {};
  uses.forEach((p, j) => (coef[p] = beta[j + 1]));
  return { target, uses, intercept: beta[0], coef, draws, residualSd: sd(resid), centre, n: rs.length };
}

/** Predicts a state from a full row in PREDICTORS order (yesterday's six states, then today's six inputs). */
export function predictOne(fit: StateFit, full: (number | null)[], coefs?: number[]) {
  const b = coefs ?? [fit.intercept, ...fit.uses.map((p) => fit.coef[p]!)];
  return b[0] + fit.uses.reduce((a, p, j) => {
    const v = full[PREDICTORS.indexOf(p)];
    return a + ((v ?? fit.centre[p]!) - fit.centre[p]!) * b[j + 1];
  }, 0);
}

/** Rolling origin: for each later day, fit on everything before it and predict it. */
export function evaluate(days: DayFeatures[], target: StateVar, opts: ModelOptions = {}): Evaluation | null {
  const o = { ...DEFAULTS, ...opts };
  const uses = structure(days, o.coupleAt)[target];
  const rs = rows(days, target, uses);
  const own = uses.indexOf(`prev.${target}` as Predictor);
  const errs = { model: [] as number[], mean: [] as number[], persist: [] as number[], ma: [] as number[] };
  for (let i = o.minDays; i < rs.length; i++) {
    const train = rs.slice(0, i);
    const fit = fitRows(train, target, uses, o, false);
    if (!fit) continue;
    const truth = rs[i].y;
    const full = PREDICTORS.map((p) => (uses.includes(p) ? rs[i].x[uses.indexOf(p)] : null));
    errs.model.push(Math.abs(clamp(predictOne(fit, full), -2, 2) - truth));
    errs.mean.push(Math.abs(mean(train.map((r) => r.y)) - truth));
    errs.persist.push(Math.abs((rs[i].x[own] ?? train[train.length - 1].y) - truth));
    errs.ma.push(Math.abs(mean(train.slice(-7).map((r) => r.y)) - truth));
  }
  if (!errs.model.length) return null;
  const m = { model: mean(errs.model), mean: mean(errs.mean), persist: mean(errs.persist), ma: mean(errs.ma) };
  return {
    target,
    n: errs.model.length,
    maeModel: round(m.model),
    maeMean: round(m.mean),
    maePersistence: round(m.persist),
    maeMovingAverage: round(m.ma),
    beatsBaselines: m.model < m.mean && m.model < m.persist && m.model < m.ma,
  };
}

export function fitStateModel(days: DayFeatures[], opts: ModelOptions = {}): StateModel {
  const o = { ...DEFAULTS, ...opts };
  const plan = structure(days, o.coupleAt);
  const fits: StateModel['fits'] = {};
  const coefficients: Coefficient[] = [];
  const evaluation: Evaluation[] = [];
  for (const s of STATES) {
    const fit = fitRows(rows(days, s, plan[s]), s, plan[s], o, true);
    if (!fit) continue;
    fits[s] = fit;
    fit.uses.forEach((p, j) => {
      const xs = fit.draws.map((d) => d[j + 1]);
      const low = quantile(xs, 0.1);
      const high = quantile(xs, 0.9);
      coefficients.push({ target: s, predictor: p, estimate: round(fit.coef[p]!), se: round(sd(xs)), low: round(low), high: round(high), supported: low > 0 || high < 0 });
    });
    const ev = o.evaluate ? evaluate(days, s, o) : null;
    if (ev) evaluation.push(ev);
  }
  const inputRange: StateModel['inputRange'] = {};
  for (const u of INPUTS) {
    const seen = days.map((d) => d.values[u]).filter((v): v is number => v !== undefined);
    if (seen.length) inputRange[u] = [Math.min(...seen), Math.max(...seen)];
  }
  const inputSeen = days.map((d) => INPUTS.map((u) => d.values[u] ?? NaN)).filter((row) => row.filter(Number.isFinite).length >= 4);
  const stability = Math.max(0, ...STATES.map((s) => STATES.reduce((a, t) => a + Math.abs(fits[s]?.coef[`prev.${t}`] ?? 0), 0)));
  const n = Math.max(0, ...Object.values(fits).map((f) => f!.n));
  const fitted = Object.keys(fits).length;
  const validated = evaluation.filter((e) => e.beatsBaselines).length;
  const coupled = Object.values(fits).some((f) => f!.uses.filter((p) => p.startsWith('prev.')).length > 1);
  const status: Status = fitted === 0 ? 'insufficient_data' : n >= 30 && validated >= 3 ? 'validated' : 'exploratory';
  const limitations = [
    'Describes what the journal reports, not what the brain does.',
    'Associations only: a coefficient is not proof that one thing causes another.',
  ];
  if (status === 'insufficient_data') limitations.push(`Needs at least ${o.minDays} written days with these states mentioned.`);
  if (!coupled && fitted) limitations.push(`Links between different states are added after ${o.coupleAt} days that mention them.`);
  if (stability >= 1) limitations.push('Day-to-day carry-over is strong; long simulations are clipped to the scale.');
  if (!o.evaluate && fitted) limitations.push('Not checked against held-out days in this run.');
  const trainedThrough = days.length ? days[days.length - 1].day : null;
  const modelVersion = `m9-${hash(JSON.stringify([trainedThrough, coefficients.map((c) => c.estimate)]))}`;
  return { status, n, modelVersion, limitations, fits, coefficients, evaluation, stability: round(stability), coupled, inputRange, inputSeen, trainedThrough };
}

/** The state vector of a feature row, in STATES order, for starting simulations. */
export const stateOf = (d: DayFeatures | undefined) => STATES.map((s) => d?.state[s] ?? null);
