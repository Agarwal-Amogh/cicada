// Scoring maths for the tagger: how often its tags match the hand-checked gold set.
import type { TagFields } from '@/insights/tagger/types';

export type GoldItem = { id: string; text: string; tappedMood: number | null; knownPeople: string[]; expected: TagFields };
export type PRF = { precision: number; recall: number; f1: number };
export type Scores = {
  n: number;
  mood: { exact: number; within1: number };
  energy: { exact: number; within1: number };
  emotions: PRF;
  triggers: PRF;
  people: PRF;
};

function numeric(exp: number[], pred: number[]) {
  const n = exp.length || 1;
  return {
    exact: exp.filter((e, i) => e === pred[i]).length / n,
    within1: exp.filter((e, i) => Math.abs(e - pred[i]) <= 1).length / n,
  };
}

/** Micro precision/recall/F1 over all items, case-insensitive. Nothing expected and nothing predicted counts as perfect. */
function prf(exp: string[][], pred: string[][]): PRF {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  exp.forEach((e, i) => {
    const E = new Set(e.map((x) => x.toLowerCase()));
    const P = new Set(pred[i].map((x) => x.toLowerCase()));
    for (const p of P) {
      if (E.has(p)) tp++;
      else fp++;
    }
    for (const x of E) if (!P.has(x)) fn++;
  });
  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp + fn ? tp / (tp + fn) : 1;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { precision, recall, f1 };
}

export function scoreItems(expected: TagFields[], predicted: TagFields[]): Scores {
  return {
    n: expected.length,
    mood: numeric(expected.map((e) => e.mood), predicted.map((p) => p.mood)),
    energy: numeric(expected.map((e) => e.energy), predicted.map((p) => p.energy)),
    emotions: prf(expected.map((e) => e.emotions), predicted.map((p) => p.emotions)),
    triggers: prf(expected.map((e) => e.triggers), predicted.map((p) => p.triggers)),
    people: prf(expected.map((e) => e.people), predicted.map((p) => p.people)),
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(5);

export function formatScores(label: string, s: Scores): string {
  return [
    `${label} (${s.n} entries)`,
    `  mood      exact ${pct(s.mood.exact)}   within 1 ${pct(s.mood.within1)}`,
    `  energy    exact ${pct(s.energy.exact)}   within 1 ${pct(s.energy.within1)}`,
    ...(['emotions', 'triggers', 'people'] as const).map(
      (f) => `  ${f.padEnd(9)} P ${pct(s[f].precision)}   R ${pct(s[f].recall)}   F1 ${pct(s[f].f1)}`,
    ),
  ].join('\n');
}
