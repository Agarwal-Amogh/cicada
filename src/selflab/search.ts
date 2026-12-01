// M8, mental search: "days when I felt fulfilled and focused without feeling
// exhausted". The question becomes conditions on the daily numbers; a day
// matches only if it reported every condition (a day that didn't mention
// energy is unknown, not a match). Matching passages, what those days had in
// common, and the near misses come back with it.
import { round } from './maths';
import type { DayFeatures, Meta, Observation, Variable } from './types';

export type Condition = { variable: Variable; op: 'gte' | 'lte'; value: number; words: string; negated: boolean };

const VOCAB: [RegExp, Omit<Condition, 'words' | 'negated'>][] = [
  [/\b(focus(ed)?|productive|in the zone|concentrat\w*)\b/i, { variable: 'focus', op: 'gte', value: 1 }],
  [/\b(distracted|scattered|unfocused)\b/i, { variable: 'focus', op: 'lte', value: -1 }],
  [/\b(fulfilled|happy|great|good(?! sleep)|content)\b/i, { variable: 'mood', op: 'gte', value: 1 }],
  [/\b(sad|low|bad day|down|miserable)\b/i, { variable: 'mood', op: 'lte', value: -1 }],
  [/\b(exhausted|drained|tired|burnt out)\b/i, { variable: 'energy', op: 'lte', value: -1 }],
  [/\b(energetic|energi[sz]ed|full of energy)\b/i, { variable: 'energy', op: 'gte', value: 1 }],
  [/\b(stressed|anxious|overwhelmed|tense)\b/i, { variable: 'stress', op: 'gte', value: 1 }],
  [/\b(calm|relaxed|peaceful)\b/i, { variable: 'stress', op: 'lte', value: -1 }],
  [/\b(motivated|driven)\b/i, { variable: 'motivation', op: 'gte', value: 1 }],
  [/\b(slept well|good sleep|well[- ]rested)\b/i, { variable: 'sleep', op: 'gte', value: 7.5 }],
  [/\b(slept badly|little sleep|short sleep|no sleep)\b/i, { variable: 'sleep', op: 'lte', value: 6.5 }],
  [/\b(gym|work(ed)? ?out|exercis\w*|run)\b/i, { variable: 'exercise', op: 'gte', value: 1 }],
  [/\b(friends|social|people|hung out)\b/i, { variable: 'social', op: 'gte', value: 1 }],
  [/\b(busy|heavy|deadlines?|swamped)\b/i, { variable: 'workload', op: 'gte', value: 1 }],
];
const NOT = /\b(without|not|no|never|but not|wasn'?t|weren'?t)\b/i;

/** Splits the question at "and / but / with / without" and maps each piece onto conditions. */
export function parseQuery(q: string): { conditions: Condition[]; ignored: string[] } {
  const parts = q.split(/\b(?=and\b|but\b|with\b|without\b|while\b)|,/i).map((p) => p.trim()).filter(Boolean);
  const conditions: Condition[] = [];
  const ignored: string[] = [];
  for (const part of parts) {
    const hits = VOCAB.filter(([re]) => re.test(part));
    if (!hits.length) {
      if (!/^(find |show |days? |when |i )*(felt|was|had)?$/i.test(part)) ignored.push(part);
      continue;
    }
    const negated = NOT.test(part);
    for (const [re, c] of hits) {
      if (conditions.some((x) => x.variable === c.variable && x.op === c.op)) continue;
      conditions.push({ ...c, words: re.exec(part)![0], negated });
    }
  }
  return { conditions, ignored };
}

const holds = (c: Condition, v: number) => {
  const raw = c.op === 'gte' ? v >= c.value : v <= c.value;
  return c.negated ? !raw : raw;
};

export type SearchHit = { day: string; passages: Observation[]; score: number; entryIds: string[] };
export type Circumstance = { label: string; inMatches: number; matches: number; overall: number; days: number };
export type SearchResult = Meta & {
  conditions: Condition[];
  ignored: string[];
  matches: SearchHit[];
  /** Days that met the wanted parts but broke a "without" part, e.g. fulfilled and focused but exhausted. */
  nearMisses: SearchHit[];
  /** Days that didn't say enough to tell. */
  unknown: number;
  common: Circumstance[];
};

const CIRCUMSTANCES: { label: string; variable: Variable; test: (v: number) => boolean }[] = [
  { label: 'exercised', variable: 'exercise', test: (v) => v === 1 },
  { label: 'saw people', variable: 'social', test: (v) => v === 1 },
  { label: '7.5 h+ sleep', variable: 'sleep', test: (v) => v >= 7.5 },
  { label: 'under 6.5 h sleep', variable: 'sleep', test: (v) => v < 6.5 },
  { label: 'heavy work day', variable: 'workload', test: (v) => v >= 1 },
  { label: 'light day', variable: 'workload', test: (v) => v <= -1 },
  { label: 'late night on the phone', variable: 'lateScreen', test: (v) => v >= 0.5 },
];

export function search(days: DayFeatures[], query: string, modelVersion = 'm8'): SearchResult {
  const { conditions, ignored } = parseQuery(query);
  const matches: SearchHit[] = [];
  const nearMisses: SearchHit[] = [];
  let unknown = 0;
  for (const d of days) {
    if (!conditions.length) break;
    if (conditions.some((c) => d.values[c.variable] === undefined)) {
      unknown++;
      continue;
    }
    const ok = conditions.map((c) => holds(c, d.values[c.variable]!));
    const passages = conditions.flatMap((c) => (d.evidence[c.variable] ?? []).filter((o) => o.evidence === 'text').slice(0, 1));
    // Rank by how clearly the day clears each threshold.
    const score = round(conditions.reduce((a, c) => a + Math.abs(d.values[c.variable]! - c.value), 0));
    const hit = { day: d.day, passages, score, entryIds: d.entryIds };
    if (ok.every(Boolean)) matches.push(hit);
    else if (conditions.some((c) => c.negated) && conditions.every((c, i) => c.negated || ok[i])) nearMisses.push(hit);
  }
  matches.sort((a, b) => b.score - a.score);
  const matchDays = new Set(matches.map((m) => m.day));
  const common = CIRCUMSTANCES.flatMap((c) => {
    const seen = days.filter((d) => d.values[c.variable] !== undefined);
    const inSeen = seen.filter((d) => c.test(d.values[c.variable]!));
    const m = seen.filter((d) => matchDays.has(d.day));
    const inM = m.filter((d) => c.test(d.values[c.variable]!));
    if (m.length < 2 || !seen.length) return [];
    return [{ label: c.label, inMatches: inM.length, matches: m.length, overall: inSeen.length, days: seen.length }];
  })
    .filter((c) => c.inMatches / c.matches - c.overall / c.days >= 0.15)
    .sort((a, b) => b.inMatches / b.matches - b.overall / b.days - (a.inMatches / a.matches - a.overall / a.days));
  const limitations = ['A day counts only if it mentioned everything asked about; nothing is guessed for days that did not.'];
  if (ignored.length) limitations.push(`Not understood: ${ignored.map((i) => `"${i}"`).join(', ')}.`);
  return {
    conditions,
    ignored,
    matches,
    nearMisses,
    unknown,
    common,
    status: !conditions.length || days.length < 7 ? 'insufficient_data' : 'exploratory',
    n: matches.length,
    modelVersion,
    limitations,
  };
}
