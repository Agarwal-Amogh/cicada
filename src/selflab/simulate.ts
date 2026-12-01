// Probabilistic simulation: run the fitted state model forward with chosen inputs,
// many times, drawing coefficients from the bootstrap and adding the model's own
// day-to-day noise. Returns bands and sample paths, never a single promised future.
// Refuses inputs outside anything the journal has seen; warns about new combinations.
import { clamp, mean, quantile, rng, round } from './maths';
import { predictOne, type StateModel } from './stateModel';
import { INPUTS, type InputVar, STATES, type StateVar } from './types';

export type DayPlan = Partial<Record<InputVar, number>>;
export type Band = { mean: number; low: number; high: number };
export type Simulation = {
  ok: boolean;
  /** Why it refused, when it did. */
  refused: string[];
  /** Inputs inside the seen ranges but in a combination the journal never had. */
  warnings: string[];
  days: Record<StateVar, Band>[];
  /** A few individual runs, to show that futures differ. */
  paths: Record<StateVar, number[]>[];
  assumptions: string[];
};

const ASSUMPTIONS = [
  'Tomorrow follows the same equations as your past days.',
  'Inputs you leave out are set to your usual.',
  'Day-to-day noise is drawn from what the model could not explain before.',
];

export function simulate(model: StateModel, start: (number | null)[], plan: DayPlan[], { sims = 400, seed = 3, keepPaths = 12 } = {}): Simulation {
  const refused: string[] = [];
  const warnings: string[] = [];
  plan.forEach((p, i) => {
    for (const u of INPUTS) {
      const v = p[u];
      const range = model.inputRange[u];
      if (v === undefined || !range) continue;
      if (v < range[0] - 1e-9 || v > range[1] + 1e-9) refused.push(`Day ${i + 1}: ${u} = ${v} is outside anything in your journal (${round(range[0], 1)} to ${round(range[1], 1)}).`);
    }
    // Novelty: the nearest past day with the same known inputs, measured in input units.
    const row = INPUTS.map((u) => p[u]);
    const near = Math.min(
      Infinity,
      ...model.inputSeen.map((seen) => {
        let d = 0;
        let k = 0;
        row.forEach((v, j) => {
          if (v === undefined || !Number.isFinite(seen[j])) return;
          d += ((v - seen[j]) / (j === 0 ? 1 : 0.75)) ** 2;
          k++;
        });
        return k ? Math.sqrt(d / k) : Infinity;
      }),
    );
    if (near > 0.9 && near < Infinity) warnings.push(`Day ${i + 1}: this mix of inputs is unlike any day in your journal, so treat it as a rough guess.`);
  });
  const fitted = STATES.filter((s) => model.fits[s]);
  if (model.status === 'insufficient_data' || !fitted.length) refused.push('The model has not been fitted yet: it needs more written days.');
  if (refused.length) return { ok: false, refused, warnings, days: [], paths: [], assumptions: ASSUMPTIONS };

  const r = rng(seed);
  const all: number[][][] = [];
  for (let k = 0; k < sims; k++) {
    let x: (number | null)[] = STATES.map((_, i) => start[i] ?? null);
    const path: number[][] = [];
    for (const p of plan) {
      const inputs = INPUTS.map((u) => p[u] ?? null);
      const next = STATES.map((s, i) => {
        const fit = model.fits[s];
        if (!fit) return x[i] ?? 0;
        const coefs = fit.draws.length ? fit.draws[r.int(fit.draws.length)] : undefined;
        return clamp(predictOne(fit, [...x, ...inputs], coefs) + fit.residualSd * r.normal(), -2, 2);
      });
      path.push(next);
      x = next;
    }
    all.push(path);
  }
  const days = plan.map((_, d) =>
    Object.fromEntries(STATES.map((s, i) => {
      const xs = all.map((p) => p[d][i]);
      return [s, { mean: round(mean(xs)), low: round(quantile(xs, 0.1)), high: round(quantile(xs, 0.9)) }];
    })) as Record<StateVar, Band>,
  );
  const paths = all.slice(0, keepPaths).map((p) => Object.fromEntries(STATES.map((s, i) => [s, p.map((d) => round(d[i]))])) as Record<StateVar, number[]>);
  return { ok: true, refused: [], warnings: [...new Set(warnings)], days, paths, assumptions: ASSUMPTIONS };
}

/** A person's usual day: the average of each input over the journal. */
export function typicalPlan(model: StateModel): DayPlan {
  const out: DayPlan = {};
  for (const s of STATES) {
    const fit = model.fits[s];
    if (!fit) continue;
    for (const u of INPUTS) if (out[u] === undefined && fit.centre[u] !== undefined) out[u] = round(fit.centre[u]!, 2);
  }
  return out;
}

/** Baseline vs alternative over the same days, with the difference in every state. */
export function compare(model: StateModel, start: (number | null)[], baseline: DayPlan[], alternative: DayPlan[]) {
  const a = simulate(model, start, baseline);
  const b = simulate(model, start, alternative);
  const diff = a.ok && b.ok ? b.days.map((d, i) => Object.fromEntries(STATES.map((s) => [s, round(d[s].mean - a.days[i][s].mean)])) as Record<StateVar, number>) : [];
  return { baseline: a, alternative: b, diff };
}

/** How much one step in each input moves each state after `days` days (same seed, so only the input differs). */
export function sensitivity(model: StateModel, start: (number | null)[], base: DayPlan, days = 3) {
  const steps: Record<InputVar, number> = { sleep: 1, workload: 1, exercise: 1, social: 1, lateScreen: 1, rest: 1 };
  const ref = simulate(model, start, Array(days).fill(base), { sims: 200 });
  return INPUTS.flatMap((u) => {
    const range = model.inputRange[u];
    if (!range || !ref.ok) return [];
    const v = clamp((base[u] ?? range[0]) + steps[u], range[0], range[1]);
    if (v === base[u]) return [];
    const alt = simulate(model, start, Array(days).fill({ ...base, [u]: v }), { sims: 200 });
    if (!alt.ok) return [];
    return [{ input: u, step: round(v - (base[u] ?? 0), 2), effect: Object.fromEntries(STATES.map((s) => [s, round(alt.days[days - 1][s].mean - ref.days[days - 1][s].mean)])) as Record<StateVar, number> }];
  });
}
