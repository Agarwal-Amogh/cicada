// Observations -> one row of numbers per written day, with the evidence kept beside it.
import type { DaySignals, Entry } from '@/domain/types';

import { deviceObservations, extractEntry } from './extract';
import type { DayFeatures, Observation, TimedObservation, Variable } from './types';

export type Extracted = { days: DayFeatures[]; timed: TimedObservation[]; observations: Observation[] };

/**
 * Builds daily features. Device data wins for sleep (it is measured); for the
 * rest, a day's value is the mean of what its entries said. A variable nobody
 * mentioned stays missing. Only days with writing are kept: the model is of
 * what you report, so a day with only phone data has nothing to say about mood.
 */
export function buildFeatures(entries: Entry[], signals: DaySignals[] = []): Extracted {
  const observations: Observation[] = [];
  const timed: TimedObservation[] = [];
  for (const e of entries) {
    const x = extractEntry(e);
    observations.push(...x.observations);
    timed.push(...x.timed);
  }
  const written = new Set(observations.map((o) => o.day));
  for (const e of entries) if (!e.deletedAt && (!e.kind || e.kind === 'journal')) written.add(e.day);
  const device = deviceObservations(signals).filter((o) => written.has(o.day));
  observations.push(...device);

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
      const use = measured.length && (v === 'sleep' || v === 'lateScreen') ? measured : list;
      values[v] = use.reduce((a, o) => a + o.value, 0) / use.length;
      const vals = use.map((o) => o.value);
      if (Math.max(...vals) - Math.min(...vals) >= 2) conflicts.push(v);
    }
    return { day, values, conflicts, evidence, entryIds: [...(ids.get(day) ?? [])] };
  });
  return { days, timed, observations };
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
