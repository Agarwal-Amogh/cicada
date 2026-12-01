// M15, decision lab: compare options you describe against criteria you weight.
// Utility U(a) = sum w_i v_i(a). Shows which options are beaten on every
// criterion (Pareto), and whether the winner survives changing any one weight
// by half. It never decides for you, and never invents scores from your writing.
import { round } from './maths';

export type Option = { name: string; scores: Record<string, number> };
export type DecisionResult = {
  ranking: { name: string; utility: number }[];
  /** Options another option beats or matches on every criterion. */
  dominated: { name: string; by: string }[];
  /** Weight changes (x0.5 or x1.5) that would change the top option. */
  fragile: { criterion: string; factor: number; newTop: string }[];
  limitations: string[];
};

const utility = (o: Option, w: Record<string, number>) => {
  const total = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(w).reduce((a, [c, wi]) => a + (wi / total) * (o.scores[c] ?? 0), 0);
};

export function decide(options: Option[], weights: Record<string, number>): DecisionResult {
  const rank = (w: Record<string, number>) => options.map((o) => ({ name: o.name, utility: round(utility(o, w)) })).sort((a, b) => b.utility - a.utility);
  const ranking = rank(weights);
  const criteria = Object.keys(weights);
  const dominated = options.flatMap((o) => {
    const by = options.find((p) => p !== o && criteria.every((c) => (p.scores[c] ?? 0) >= (o.scores[c] ?? 0)) && criteria.some((c) => (p.scores[c] ?? 0) > (o.scores[c] ?? 0)));
    return by ? [{ name: o.name, by: by.name }] : [];
  });
  const fragile = criteria.flatMap((c) =>
    [0.5, 1.5].flatMap((f) => {
      const top = rank({ ...weights, [c]: weights[c] * f })[0];
      return top && top.name !== ranking[0]?.name ? [{ criterion: c, factor: f, newTop: top.name }] : [];
    }),
  );
  return {
    ranking,
    dominated,
    fragile,
    limitations: ['Scores and weights are yours; the lab only does the arithmetic and shows where it is sensitive.'],
  };
}
