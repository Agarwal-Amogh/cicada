// Decision lab (vault Decision 0020), after the Self Lab build's
// `compareDecisions`: only what you supply, no model. Each option gets a
// weighted score out of 10. An unknown score widens it into a range (counted
// as 0 at the low end, 10 at the high end), and an option that another beats
// or ties on every known score, and beats on at least one, is named as such.

export type Decision = {
  criteria: { name: string; weight: number }[];
  options: { name: string; scores: (number | null)[] }[];
};

export type Weighed = { name: string; low: number; high: number; beatenBy: string | null };

export function weigh(d: Decision): Weighed[] {
  const total = d.criteria.reduce((s, c) => s + Math.max(0, c.weight), 0);
  if (total <= 0 || d.options.length < 2) return [];
  return d.options.map((o) => {
    const part = (fill: number) => o.scores.reduce<number>((s, v, i) => s + (v ?? fill) * (Math.max(0, d.criteria[i]?.weight ?? 0) / total), 0);
    const beater = d.options.find(
      (p) =>
        p !== o &&
        p.scores.every((v, i) => v !== null && o.scores[i] !== null && v >= o.scores[i]!) &&
        p.scores.some((v, i) => v! > o.scores[i]!),
    );
    return { name: o.name, low: part(0), high: part(10), beatenBy: beater ? beater.name : null };
  });
}
