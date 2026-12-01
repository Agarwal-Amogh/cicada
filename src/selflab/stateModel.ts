// M9, the coupled state model:  x_d = c + A x_(d-1) + B u_d + noise
// x = [mood, energy, stress, focus, motivation], u = [sleep, workload, exercise, social, lateScreen].
// Fitted by ridge regression per state, uncertainty by bootstrap, checked by
// rolling-origin evaluation against two baselines. Coefficients describe the
// journal's numbers, not causes and not brain wiring.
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
  intercept: number;
  coef: Record<Predictor, number>;
  /** Bootstrap draws of [intercept, ...coef], for simulation. */
  draws: number[][];
  residualSd: number;
  /** Training means of the predictors (missing predictors are filled with these). */
  centre: Record<Predictor, number>;
  n: number;
};

export type Evaluation = {
  target: StateVar;
  /** Days predicted, each using only earlier days. */
  n: number;
  maeModel: number;
  maeMean: number;
  maePersistence: number;
  beatsBaselines: boolean;
};

export type StateModel = Meta & {
  fits: Partial<Record<StateVar, StateFit>>;
  coefficients: Coefficient[];
  evaluation: Evaluation[];
  /** Largest row sum of |A|: below 1 means simulated days cannot run away. */
  stability: number;
  /** Observed range of each input, so simulations can refuse to extrapolate. */
  inputRange: Partial<Record<InputVar, [number, number]>>;
  trainedThrough: string | null;
};

export type ModelOptions = { lambda?: number; boots?: number; seed?: number; minDays?: number; evaluate?: boolean };
const DEFAULTS = { lambda: 2, boots: 200, seed: 11, minDays: 14, evaluate: true };

type Row = { x: (number | null)[]; y: number; day: string };

/** Pairs each day with the day before it. A missing yesterday means missing lag values, not zeros. */
function rows(days: DayFeatures[], target: StateVar): Row[] {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const out: Row[] = [];
  for (const d of days) {
    const y = d.values[target];
    if (y === undefined) continue;
    const prev = byDay.get(addDays(d.day, -1));
    const x = PREDICTORS.map((p) => {
      const v = p.startsWith('prev.') ? prev?.values[p.slice(5) as StateVar] : d.values[p as InputVar];
      return v ?? null;
    });
    if (x.filter((v) => v !== null).length < 3) continue; // too little known about this day to learn from
    out.push({ x, y, day: d.day });
  }
  return out;
}

function fitRows(rs: Row[], target: StateVar, o: typeof DEFAULTS, withDraws: boolean): StateFit | null {
  if (rs.length < o.minDays) return null;
  const centre = {} as Record<Predictor, number>;
  PREDICTORS.forEach((p, j) => {
    const seen = rs.map((r) => r.x[j]).filter((v): v is number => v !== null);
    centre[p] = seen.length ? mean(seen) : 0;
  });
  const X = rs.map((r) => r.x.map((v, j) => (v ?? centre[PREDICTORS[j]]) - centre[PREDICTORS[j]]));
  const y = rs.map((r) => r.y);
  const beta = ridge(X, y, o.lambda);
  const resid = y.map((yi, i) => yi - beta[0] - X[i].reduce((a, x, j) => a + x * beta[j + 1], 0));
  const draws: number[][] = [];
  if (withDraws) {
    const r = rng(o.seed + target.length);
    for (let b = 0; b < o.boots; b++) {
      const idx = rs.map(() => r.int(rs.length));
      draws.push(ridge(idx.map((i) => X[i]), idx.map((i) => y[i]), o.lambda));
    }
  }
  const coef = {} as Record<Predictor, number>;
  PREDICTORS.forEach((p, j) => (coef[p] = beta[j + 1]));
  return { target, intercept: beta[0], coef, draws, residualSd: sd(resid), centre, n: rs.length };
}

export function predictOne(fit: StateFit, x: (number | null)[], coefs?: number[]) {
  const b = coefs ?? [fit.intercept, ...PREDICTORS.map((p) => fit.coef[p])];
  return b[0] + PREDICTORS.reduce((a, p, j) => a + ((x[j] ?? fit.centre[p]) - fit.centre[p]) * b[j + 1], 0);
}

/** Rolling origin: for each later day, fit on everything before it and predict it. */
export function evaluate(days: DayFeatures[], target: StateVar, opts: ModelOptions = {}): Evaluation | null {
  const o = { ...DEFAULTS, ...opts };
  const rs = rows(days, target);
  const errs = { model: [] as number[], mean: [] as number[], persist: [] as number[] };
  for (let i = o.minDays; i < rs.length; i++) {
    const train = rs.slice(0, i);
    const fit = fitRows(train, target, o, false);
    if (!fit) continue;
    const truth = rs[i].y;
    const yesterday = rs[i].x[STATES.indexOf(target)];
    errs.model.push(Math.abs(clamp(predictOne(fit, rs[i].x), -2, 2) - truth));
    errs.mean.push(Math.abs(mean(train.map((r) => r.y)) - truth));
    errs.persist.push(Math.abs((yesterday ?? train[train.length - 1].y) - truth));
  }
  if (!errs.model.length) return null;
  const m = { model: mean(errs.model), mean: mean(errs.mean), persist: mean(errs.persist) };
  return { target, n: errs.model.length, maeModel: round(m.model), maeMean: round(m.mean), maePersistence: round(m.persist), beatsBaselines: m.model < m.mean && m.model < m.persist };
}

export function fitStateModel(days: DayFeatures[], opts: ModelOptions = {}): StateModel {
  const o = { ...DEFAULTS, ...opts };
  const fits: StateModel['fits'] = {};
  const coefficients: Coefficient[] = [];
  const evaluation: Evaluation[] = [];
  for (const s of STATES) {
    const fit = fitRows(rows(days, s), s, o, true);
    if (!fit) continue;
    fits[s] = fit;
    PREDICTORS.forEach((p, j) => {
      const xs = fit.draws.map((d) => d[j + 1]);
      const low = quantile(xs, 0.1);
      const high = quantile(xs, 0.9);
      coefficients.push({ target: s, predictor: p, estimate: round(fit.coef[p]), se: round(sd(xs)), low: round(low), high: round(high), supported: low > 0 || high < 0 });
    });
    const ev = o.evaluate ? evaluate(days, s, o) : null;
    if (ev) evaluation.push(ev);
  }
  const inputRange: StateModel['inputRange'] = {};
  for (const u of INPUTS) {
    const seen = days.map((d) => d.values[u]).filter((v): v is number => v !== undefined);
    if (seen.length) inputRange[u] = [Math.min(...seen), Math.max(...seen)];
  }
  const stability = Math.max(0, ...STATES.map((s) => STATES.reduce((a, t) => a + Math.abs(fits[s]?.coef[`prev.${t}`] ?? 0), 0)));
  const n = Math.max(0, ...Object.values(fits).map((f) => f!.n));
  const fitted = Object.keys(fits).length;
  const validated = evaluation.filter((e) => e.beatsBaselines).length;
  const status: Status = fitted === 0 ? 'insufficient_data' : n >= 30 && validated >= 3 ? 'validated' : 'exploratory';  const limitations = [
    'Describes what the journal reports, not what the brain does.',
    'Associations only: a coefficient is not proof that one thing causes another.',
  ];
  if (status === 'insufficient_data') limitations.push(`Needs at least ${o.minDays} written days with these states mentioned.`);
  if (stability >= 1) limitations.push('Day-to-day carry-over is strong; long simulations are clipped to the scale.');
  if (!o.evaluate && fitted) limitations.push('Not checked against held-out days in this run.');
  const trainedThrough = days.length ? days[days.length - 1].day : null;
  const modelVersion = `m9-${hash(JSON.stringify([trainedThrough, coefficients.map((c) => c.estimate)]))}`;
  return { status, n, modelVersion, limitations, fits, coefficients, evaluation, stability: round(stability), inputRange, trainedThrough };
}

/** The state vector of a feature row, for starting simulations. */
export const stateOf = (d: DayFeatures | undefined) => STATES.map((s) => d?.values[s] ?? null);
