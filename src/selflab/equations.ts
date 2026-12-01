// Module 8, personal equation discovery (bounded symbolic regression).
// PySR needs a Python service, so this is a small search that runs on the phone:
// expressions are sums of up to three terms built from a restricted set of
// operators (x, x^2, x*y) over your variables, with an intercept. Each candidate's
// coefficients are fitted by least squares on the earlier 70% of days and scored on
// the later 30%:   Loss = held-out MSE + lambda * complexity.
// A beam search keeps the best few at each size. The winner is kept only if it
// beats both the mean and the best plain linear model on held-out days and its
// coefficient signs hold up in 100 bootstrap refits; otherwise it is rejected
// with the reason. Equations describe your journal's numbers, not laws of you.
import { addDays } from '@/domain/dates';

import { mean, ridge, rng, round } from './maths';
import type { DayFeatures, Meta, StateVar, Status, Variable } from './types';

type Source = { name: string; label: string; get: (d: DayFeatures, prev: DayFeatures | undefined) => number | undefined; continuous: boolean };
const SOURCES: Source[] = [
  { name: 'Sleep', label: 'hours of sleep minus 7', get: (d) => (d.values.sleep === undefined ? undefined : d.values.sleep - 7), continuous: true },
  { name: 'Workload', label: 'workload (-1 light, 0 normal, 1 heavy)', get: (d) => d.values.workload, continuous: true },
  { name: 'Exercise', label: 'exercised (1) or not (0)', get: (d) => d.values.exercise, continuous: false },
  { name: 'Social', label: 'saw people (1) or not (0)', get: (d) => d.values.social, continuous: false },
  { name: 'Rest', label: 'nap, walk or rest (1) or not (0)', get: (d) => d.values.rest, continuous: false },
  { name: 'LatePhone', label: 'late night on the phone (1) or not (0)', get: (d) => d.values.lateScreen, continuous: false },
  { name: 'Energy', label: "the same day's energy (-2..2)", get: (d) => d.state.energy, continuous: true },
  { name: 'Recovery', label: "the same day's recovery (-2..2)", get: (d) => d.state.recovery, continuous: true },
  { name: 'Yesterday', label: "yesterday's value of the same state", get: () => undefined, continuous: true },
];

type Term = { name: string; parts: number[]; op: 'x' | 'sq' | 'mul'; complexity: number };
export type Equation = {
  target: StateVar;
  text: string;
  terms: { term: string; coefficient: number; signStability: number }[];
  intercept: number;
  complexity: number;
  nTrain: number;
  nTest: number;
  maeTest: number;
  maeMean: number;
  maeLinear: number;
  accepted: boolean;
  reason: string;
  /** Next best alternatives that were considered. */
  alternatives: { text: string; maeTest: number; complexity: number }[];
  variables: { name: string; label: string }[];
};
export type Equations = Meta & { equations: Equation[] };

const TARGETS: StateVar[] = ['cognition', 'energy', 'emotion'];
const BEAM = 6;

export function discoverEquations(days: DayFeatures[], modelVersion = 'm8', seed = 5): Equations {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const equations: Equation[] = [];
  for (const target of TARGETS) {
    const sources = SOURCES.filter((s) => !(target === 'energy' && s.name === 'Energy'));
    const data = days.flatMap((d) => {
      const y = d.state[target];
      if (y === undefined) return [];
      const prev = byDay.get(addDays(d.day, -1));
      const xs = sources.map((s) => (s.name === 'Yesterday' ? prev?.state[target] : s.get(d, prev)));
      return xs.filter((v) => v !== undefined).length >= sources.length - 3 ? [{ y, xs }] : [];
    });
    if (data.length < 24) continue;
    const cut = Math.floor(data.length * 0.7);
    const fill = sources.map((_, j) => mean(data.slice(0, cut).map((r) => r.xs[j]).filter((v): v is number => v !== undefined)) || 0);
    const X = data.map((r) => r.xs.map((v, j) => v ?? fill[j]));
    const y = data.map((r) => r.y);

    const terms: Term[] = [];
    sources.forEach((s, j) => {
      terms.push({ name: s.name, parts: [j], op: 'x', complexity: 1 });
      if (s.continuous) terms.push({ name: `${s.name}²`, parts: [j], op: 'sq', complexity: 2 });
    });
    for (let a = 0; a < sources.length; a++) for (let b = a + 1; b < sources.length; b++) terms.push({ name: `${sources[a].name}×${sources[b].name}`, parts: [a, b], op: 'mul', complexity: 3 });
    const col = (t: Term, row: number[]) => (t.op === 'x' ? row[t.parts[0]] : t.op === 'sq' ? row[t.parts[0]] ** 2 : row[t.parts[0]] * row[t.parts[1]]);
    const varY = mean(y.map((v) => (v - mean(y)) ** 2));
    const lambda = 0.01 * varY;

    const score = (ts: Term[], rows = X, ys = y) => {
      const tr = rows.slice(0, cut).map((r) => ts.map((t) => col(t, r)));
      const b = ridge(tr, ys.slice(0, cut), 0.5);
      const pred = rows.slice(cut).map((r) => b[0] + ts.reduce((a, t, j) => a + col(t, r) * b[j + 1], 0));
      const mse = mean(pred.map((p, i) => (p - ys[cut + i]) ** 2));
      const mae = mean(pred.map((p, i) => Math.abs(p - ys[cut + i])));
      return { b, mse, mae, loss: mse + lambda * ts.reduce((a, t) => a + t.complexity, 0) };
    };
    const maeMean = mean(y.slice(cut).map((v) => Math.abs(v - mean(y.slice(0, cut)))));
    const linearTerms = terms.filter((t) => t.op === 'x');
    const lin = (() => {
      const tr = X.slice(0, cut).map((r) => linearTerms.map((t) => col(t, r)));
      const b = ridge(tr, y.slice(0, cut), 2);
      return mean(X.slice(cut).map((r, i) => Math.abs(b[0] + linearTerms.reduce((a, t, j) => a + col(t, r) * b[j + 1], 0) - y[cut + i])));
    })();

    // Beam search over sums of 1..3 terms.
    type Cand = { ts: Term[]; s: ReturnType<typeof score> };
    let beam: Cand[] = terms.map((t) => ({ ts: [t], s: score([t]) })).sort((a, b) => a.s.loss - b.s.loss).slice(0, BEAM);
    const pool: Cand[] = [...beam];
    for (let size = 2; size <= 3; size++) {
      const next: Cand[] = [];
      const seen = new Set<string>();
      for (const c of beam)
        for (const t of terms) {
          if (c.ts.includes(t)) continue;
          const ts = [...c.ts, t];
          const key = ts.map((x) => x.name).sort().join('+');
          if (seen.has(key)) continue;
          seen.add(key);
          next.push({ ts, s: score(ts) });
        }
      beam = next.sort((a, b) => a.s.loss - b.s.loss).slice(0, BEAM);
      pool.push(...beam);
    }
    pool.sort((a, b) => a.s.loss - b.s.loss);
    const best = pool[0];
    // Stability: refit on bootstrap samples of the training days and count sign agreement.
    const r = rng(seed + target.length);
    const signs = best.ts.map(() => 0);
    for (let k = 0; k < 100; k++) {
      const idx = Array.from({ length: cut }, () => r.int(cut));
      const b = ridge(idx.map((i) => best.ts.map((t) => col(t, X[i]))), idx.map((i) => y[i]), 0.5);
      best.ts.forEach((_, j) => {
        if (Math.sign(b[j + 1]) === Math.sign(best.s.b[j + 1])) signs[j]++;
      });
    }
    const stability = signs.map((s) => s / 100);
    const fmt = (c: Cand) =>
      `${target[0].toUpperCase() + target.slice(1)} = ${round(c.s.b[0])}${c.ts.map((t, j) => ` ${c.s.b[j + 1] < 0 ? '−' : '+'} ${Math.abs(round(c.s.b[j + 1]))}×${t.name}`).join('')}`;
    const beatsMean = best.s.mae < maeMean * 0.95;
    const beatsLinear = best.s.mae <= lin + 0.01;
    const stable = stability.every((s) => s >= 0.8);
    const accepted = beatsMean && beatsLinear && stable;
    const reason = accepted
      ? `Predicts the later ${y.length - cut} days better than your average (${round(maeMean)}) and than a plain linear model (${round(lin)}), and every sign held in 80%+ of refits.`
      : !beatsMean
        ? 'Rejected: no better than your average on later days.'
        : !beatsLinear
          ? 'Rejected: a plain linear model with all variables did better.'
          : 'Rejected: a coefficient changed sign in more than 20% of refits.';
    const used = new Set(best.ts.flatMap((t) => t.parts));
    equations.push({
      target,
      text: fmt(best),
      terms: best.ts.map((t, j) => ({ term: t.name, coefficient: round(best.s.b[j + 1]), signStability: stability[j] })),
      intercept: round(best.s.b[0]),
      complexity: best.ts.reduce((a, t) => a + t.complexity, 0),
      nTrain: cut,
      nTest: y.length - cut,
      maeTest: round(best.s.mae),
      maeMean: round(maeMean),
      maeLinear: round(lin),
      accepted,
      reason,
      alternatives: pool.slice(1, 4).map((c) => ({ text: fmt(c), maeTest: round(c.s.mae), complexity: c.ts.reduce((a, t) => a + t.complexity, 0) })),
      variables: [...used].map((j) => ({ name: sources[j].name, label: sources[j].label })),
    });
  }
  const status: Status = !equations.length ? 'insufficient_data' : equations.some((e) => e.accepted) ? 'validated' : 'exploratory';
  return {
    equations,
    status,
    n: days.length,
    modelVersion,
    limitations: [
      'Searched expressions are limited to +, × and squares of up to three terms, to keep them readable and stable.',
      'Held-out days are the latest 30%, so the test is "does it work going forward", not "does it fit the past".',
      'An equation is a compact description of your entries, not a law: it can change as you do.',
    ],
  };
}

export type { Variable };
