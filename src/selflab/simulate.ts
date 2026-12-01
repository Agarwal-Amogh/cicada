// M16 forward: run the fitted state model over a few days with chosen inputs,
// many times, drawing coefficients from the bootstrap and adding the model's
// own day-to-day noise. Returns bands, not a promise. Refuses inputs outside
// what the journal has ever seen (no extrapolation).
import { clamp, mean, quantile, rng, round } from './maths';
import { predictOne, PREDICTORS, type StateModel } from './stateModel';
import { INPUTS, type InputVar, STATES, type StateVar } from './types';

export type DayPlan = Partial<Record<InputVar, number>>;
export type Band = { mean: number; low: number; high: number };
export type Simulation = {
  ok: boolean;
  /** Why it refused, when it did. */
  refused: string[];
  days: Record<StateVar, Band>[];
};

export function simulate(model: StateModel, start: (number | null)[], plan: DayPlan[], { sims = 400, seed = 3 } = {}): Simulation {
  const refused: string[] = [];
  plan.forEach((p, i) => {
    for (const u of INPUTS) {
      const v = p[u];
      const range = model.inputRange[u];
      if (v === undefined || !range) continue;
      if (v < range[0] - 1e-9 || v > range[1] + 1e-9) refused.push(`Day ${i + 1}: ${u} = ${v} is outside anything in your journal (${round(range[0], 1)} to ${round(range[1], 1)}).`);
    }
  });
  const fitted = STATES.filter((s) => model.fits[s]);
  if (model.status === 'insufficient_data' || !fitted.length) refused.push('The model has not been fitted yet: it needs more written days.');
  if (refused.length) return { ok: false, refused, days: [] };

  const r = rng(seed);
  const paths: number[][][] = []; // sim -> day -> state
  for (let k = 0; k < sims; k++) {
    let x: (number | null)[] = STATES.map((_, i) => start[i] ?? null);
    const path: number[][] = [];
    for (const p of plan) {
      const inputs = INPUTS.map((u) => p[u] ?? null);
      const next = STATES.map((s, i) => {
        const fit = model.fits[s];
        if (!fit) return x[i] ?? 0;
        const coefs = fit.draws.length ? fit.draws[r.int(fit.draws.length)] : undefined;
        const row = [...x, ...inputs];
        return clamp(predictOne(fit, row, coefs) + fit.residualSd * r.normal(), -2, 2);
      });
      path.push(next);
      x = next;
    }
    paths.push(path);
  }
  const days = plan.map((_, d) =>
    Object.fromEntries(STATES.map((s, i) => {
      const xs = paths.map((p) => p[d][i]);
      return [s, { mean: round(mean(xs)), low: round(quantile(xs, 0.1)), high: round(quantile(xs, 0.9)) }];
    })) as Record<StateVar, Band>,
  );
  return { ok: true, refused: [], days };
}

/** A person's usual day: the average of each input over the journal. */
export function typicalPlan(model: StateModel): DayPlan {
  const out: DayPlan = {};
  for (const s of STATES) {
    const fit = model.fits[s];
    if (!fit) continue;
    for (const u of INPUTS) out[u] ??= round(fit.centre[u as (typeof PREDICTORS)[number]], 2);
  }
  return out;
}

/** Baseline vs alternative over the same days, with the difference in energy, mood and stress. */
export function compare(model: StateModel, start: (number | null)[], baseline: DayPlan[], alternative: DayPlan[]) {
  const a = simulate(model, start, baseline);
  const b = simulate(model, start, alternative);
  const diff = a.ok && b.ok ? b.days.map((d, i) => Object.fromEntries(STATES.map((s) => [s, round(d[s].mean - a.days[i][s].mean)])) as Record<StateVar, number>) : [];
  return { baseline: a, alternative: b, diff };
}
