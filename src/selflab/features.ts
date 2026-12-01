// Observations -> one row of numbers per written day, with the evidence kept beside it,
// then the state vector X(t) = [C, E, R, G, M, Q] built from those numbers.
import type { DaySignals, Entry } from '@/domain/types';

import { deviceObservations, extractEntry } from './extract';
import { clamp, quantile } from './maths';
import type { Correction, DayFeatures, Mention, Observation, StateVar, TimedObservation, Variable } from './types';

export type Extracted = { days: DayFeatures[]; timed: TimedObservation[]; observations: Observation[]; mentions: Mention[] };

const MEASURED = new Set<Variable>(['sleep', 'lateScreen']);

/** Applies a user's corrections to names (goals, concerns) before anything is counted. */
function applyName(name: string, corrections: Correction[]): string | null {
  let n = name;
  for (const c of corrections) {
    if (c.kind === 'rename' && c.from === n) n = c.to;
    if (c.kind === 'ignore' && c.name === n) return null;
  }
  return n;
}

/**
 * The state vector of each day from its measurements. Nothing is guessed:
 *   cognition  = focus
 *   emotion    = mean of mood and -stress (whichever were said)
 *   rhythm     = 1 - |last night's sleep - your median over the 14 days before| (clamped to -2..1);
 *                needs 5+ earlier nights, so no future data leaks in
 *   energy, motivation, recovery = as said
 */
export function stateVectors(days: DayFeatures[]) {
  const sleeps: { day: string; v: number }[] = [];
  for (const d of days) {
    const v = d.values;
    const s: DayFeatures['state'] = {};
    if (v.focus !== undefined) s.cognition = v.focus;
    const emo = [v.mood, v.stress === undefined ? undefined : -v.stress].filter((x): x is number => x !== undefined);
    if (emo.length) s.emotion = emo.reduce((a, b) => a + b, 0) / emo.length;
    if (v.sleep !== undefined) {
      const recent = sleeps.filter((x) => x.day < d.day).slice(-14).map((x) => x.v);
      if (recent.length >= 5) s.rhythm = clamp(1 - Math.abs(v.sleep - quantile(recent, 0.5)), -2, 1);
      sleeps.push({ day: d.day, v: v.sleep });
    }
    if (v.energy !== undefined) s.energy = v.energy;
    if (v.motivation !== undefined) s.motivation = v.motivation;
    if (v.recovery !== undefined) s.recovery = v.recovery;
    d.state = s;
  }
}

/**
 * Builds daily features. Device data wins for sleep (it is measured); for the
 * rest, a day's value is the mean of what its entries said. A variable nobody
 * mentioned stays missing. Only days with writing are kept: the model is of
 * what you report, so a day with only phone data has nothing to say about mood.
 */
export function buildFeatures(entries: Entry[], signals: DaySignals[] = [], corrections: Correction[] = []): Extracted {
  const observations: Observation[] = [];
  const timed: TimedObservation[] = [];
  const mentions: Mention[] = [];
  const topicsByDay = new Map<string, Set<string>>();
  const dropped = new Set(corrections.flatMap((c) => (c.kind === 'drop' ? [`${c.entryId}|${c.variable}`] : [])));
  const written = new Set<string>();
  for (const e of entries) {
    if (e.deletedAt || (e.kind && e.kind !== 'journal' && e.kind !== 'decision')) continue;
    written.add(e.day);
    const x = extractEntry(e);
    observations.push(...x.observations.filter((o) => !dropped.has(`${o.entryId}|${o.variable}`)));
    timed.push(...x.timed);
    for (const m of x.mentions) {
      const name = applyName(m.name, corrections);
      if (name) mentions.push({ ...m, name });
    }
    const topics = topicsByDay.get(e.day) ?? new Set<string>();
    for (const t of x.topics) {
      const [kind, name] = t.includes(':') ? t.split(':') : [null, t];
      const fixed = kind ? applyName(name, corrections) : name;
      if (fixed) topics.add(kind ? `${kind}:${fixed}` : fixed);
    }
    topicsByDay.set(e.day, topics);
  }
  observations.push(...deviceObservations(signals).filter((o) => written.has(o.day)));

  const byDay = new Map<string, Observation[]>();
  for (const o of observations) byDay.set(o.day, [...(byDay.get(o.day) ?? []), o]);
  const ids = new Map<string, Set<string>>();
  for (const e of entries) if (written.has(e.day) && !e.deletedAt) ids.set(e.day, (ids.get(e.day) ?? new Set()).add(e.id));

  const days: DayFeatures[] = [...written].sort().map((day) => {
    const obs = byDay.get(day) ?? [];
    const evidence: DayFeatures['evidence'] = {};
    for (const o of obs) (evidence[o.variable] ??= []).push(o);
    const values: DayFeatures['values'] = {};
    const conflicts: Variable[] = [];
    for (const [v, list] of Object.entries(evidence) as [Variable, Observation[]][]) {
      const measured = list.filter((o) => o.evidence === 'device');
      const use = measured.length && MEASURED.has(v) ? measured : list;
      // Durations add up within a day; everything else is the day's average report.
      values[v] = v === 'sustained' || v === 'disengaged' ? Math.max(...use.map((o) => o.value)) : use.reduce((a, o) => a + o.value, 0) / use.length;
      const vals = use.map((o) => o.value);
      if (Math.max(...vals) - Math.min(...vals) >= 2) conflicts.push(v);
    }
    return { day, values, state: {}, conflicts, evidence, topics: [...(topicsByDay.get(day) ?? [])], entryIds: [...(ids.get(day) ?? [])] };
  });
  stateVectors(days);
  return { days, timed, observations, mentions };
}

/** Share of days on which each variable was observed. */
export function coverage(days: DayFeatures[]): Partial<Record<Variable, number>> {
  const out: Partial<Record<Variable, number>> = {};
  if (!days.length) return out;
  const counts = new Map<Variable, number>();
  for (const d of days) for (const v of Object.keys(d.values) as Variable[]) counts.set(v, (counts.get(v) ?? 0) + 1);
  for (const [v, c] of counts) out[v] = c / days.length;
  return out;
}

/** Share of days on which each state was estimated. */
export function stateCoverage(days: DayFeatures[]): Partial<Record<StateVar, number>> {
  const out: Partial<Record<StateVar, number>> = {};
  if (!days.length) return out;
  for (const d of days) for (const s of Object.keys(d.state) as StateVar[]) out[s] = (out[s] ?? 0) + 1 / days.length;
  return out;
}
