// Module 15, decision modelling. Utility(a) = sum_i w_i O_i(a). Each option can be
// described two ways: scores you give it (e.g. money 4/5), and the days it would
// bring (sleep, workload, exercise, people), which the state model turns into
// estimated outcomes with ranges. Weights are yours; the journal can suggest them
// (how strongly each state goes with how your days feel), and you can change them.
// The lab shows trade-offs, Pareto-dominated options and how fragile the ranking
// is. It never decides.
import { mean, round, sd } from './maths';
import { type DayPlan, simulate } from './simulate';
import type { StateModel } from './stateModel';
import { type DayFeatures, STATE_LABEL, STATES, type StateVar } from './types';

export type Option = { name: string; scores: Record<string, number>; plan?: DayPlan };
export type DecisionResult = {
  ranking: { name: string; utility: number }[];
  /** Estimated outcomes (state means after 5 days, with ranges) for options with a plan. */
  outcomes: Record<string, Partial<Record<StateVar, { mean: number; low: number; high: number }>>>;
  dominated: { name: string; by: string }[];
  fragile: { criterion: string; factor: number; newTop: string }[];
  limitations: string[];
};

/** Suggested weights for model outcomes: how strongly each state goes with emotion across your days. */
export function suggestWeights(days: DayFeatures[]): { state: StateVar; weight: number; why: string }[] {
  const pairs = (s: StateVar) => days.filter((d) => d.state[s] !== undefined && d.state.emotion !== undefined);
  return STATES.filter((s) => s !== 'emotion' && s !== 'rhythm')
    .map((s): { state: StateVar; weight: number; why: string } => {
      const ps = pairs(s);
      if (ps.length < 10) return { state: s, weight: 1, why: 'not enough days to suggest' };
      const xs = ps.map((d) => d.state[s]!);
      const ys = ps.map((d) => d.state.emotion!);
      const r = xs.reduce((a, x, i) => a + (x - mean(xs)) * (ys[i] - mean(ys)), 0) / ((xs.length - 1) * (sd(xs) || 1) * (sd(ys) || 1));
      return { state: s, weight: Math.max(1, Math.min(5, Math.round(1 + 4 * Math.abs(r)))), why: `goes with how your days feel (r = ${round(r)}, ${ps.length} days)` };
    })
    .concat([{ state: 'emotion', weight: 4, why: 'how your days feel' }]);
}

export function decide(options: Option[], weights: Record<string, number>, model?: StateModel | null, today: (number | null)[] = []): DecisionResult {
  const outcomes: DecisionResult['outcomes'] = {};
  if (model && model.status !== 'insufficient_data')
    for (const o of options) {
      if (!o.plan) continue;
      const sim = simulate(model, today, Array(5).fill(o.plan), { sims: 250 });
      if (sim.ok) outcomes[o.name] = Object.fromEntries(STATES.map((s) => [s, sim.days[4][s]]));
    }
  // Every criterion on 0..5: user scores as given, model outcomes mapped from -2..2.
  const value = (o: Option, c: string) => {
    if (c in o.scores) return o.scores[c];
    const st = c as StateVar;
    const v = outcomes[o.name]?.[st]?.mean;
    return v === undefined ? 0 : ((v + 2) / 4) * 5;
  };
  const utility = (o: Option, w: Record<string, number>) => {
    const total = Object.values(w).reduce((a, b) => a + b, 0) || 1;
    return Object.entries(w).reduce((a, [c, wi]) => a + (wi / total) * value(o, c), 0);
  };
  const rank = (w: Record<string, number>) => options.map((o) => ({ name: o.name, utility: round(utility(o, w)) })).sort((a, b) => b.utility - a.utility);
  const ranking = rank(weights);
  const criteria = Object.keys(weights);
  const dominated = options.flatMap((o) => {
    const by = options.find((p) => p !== o && criteria.every((c) => value(p, c) >= value(o, c)) && criteria.some((c) => value(p, c) > value(o, c)));
    return by ? [{ name: o.name, by: by.name }] : [];
  });
  const fragile = criteria.flatMap((c) =>
    [0.5, 1.5].flatMap((f) => {
      const top = rank({ ...weights, [c]: weights[c] * f })[0];
      return top && top.name !== ranking[0]?.name ? [{ criterion: STATE_LABEL[c as StateVar] ?? c, factor: f, newTop: top.name }] : [];
    }),
  );
  return {
    ranking,
    outcomes,
    dominated,
    fragile,
    limitations: [
      'Your scores and weights are yours; estimated outcomes come from your fitted model over 5 days and carry its uncertainty.',
      'The lab does the arithmetic and shows where it is sensitive. It does not decide.',
    ],
  };
}
