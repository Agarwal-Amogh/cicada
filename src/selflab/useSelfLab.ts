import { useCallback, useEffect, useMemo, useState } from 'react';

import { useData, useDays, useEntries, useHabits } from '@/data/DataProvider';
import type { JournalStore } from '@/data/store';
import { addDays, dayKey } from '@/domain/dates';
import { trackSync } from '@/observability/telemetry';

import { type SelfLab, selfLab } from './selfLab';
import type { Correction } from './types';

// Model cache and versioning. The fitted lab is kept in memory, keyed by the exact
// journal, phone data, habits and corrections it was fitted on; any edit, deletion or
// correction produces a new key, so stale results are never shown and nothing is
// refitted just because a screen opened. Each new fitted version is also logged
// (encrypted, in the journal's own database) for the time machine.

const CORRECTIONS = 'selflab.corrections';
export const HISTORY = 'selflab.history';

type Fitted = { key: unknown[]; lab: SelfLab };
let cache: Fitted | null = null;
let corrections: Correction[] | null = null;
const listeners = new Set<() => void>();
const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

async function loadCorrections(store: JournalStore) {
  if (corrections) return corrections;
  try {
    const raw = await store.getMeta(CORRECTIONS);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    corrections = Array.isArray(parsed) ? (parsed as Correction[]) : [];
  } catch {
    corrections = [];
  }
  listeners.forEach((l) => l());
  return corrections;
}

/** The user's corrections, and functions to add or undo one. Every change refits the whole lab. */
export function useCorrections() {
  const { store } = useData();
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    if (store) loadCorrections(store);
    return () => {
      listeners.delete(l);
    };
  }, [store]);
  const save = useCallback(
    async (next: Correction[]) => {
      if (!store) return;
      corrections = next;
      await store.setMeta(CORRECTIONS, JSON.stringify(next));
      listeners.forEach((l) => l());
    },
    [store],
  );
  const list = corrections ?? [];
  return {
    corrections: list,
    add: (c: Correction) => save([...list, c]),
    remove: (i: number) => save(list.filter((_, k) => k !== i)),
  };
}

async function logVersion(store: JournalStore, lab: SelfLab) {
  try {
    const raw = await store.getMeta(HISTORY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? (parsed as { version: string }[]) : [];
    if (list[list.length - 1]?.version === lab.version) return;
    list.push({
      version: lab.version,
      at: Date.now(),
      trainedThrough: lab.lastUpdate,
      days: lab.days.length,
      modelVersion: lab.model.modelVersion,
      links: lab.model.coefficients.filter((c) => c.supported && !c.predictor.startsWith('prev.')).map((c) => ({ target: c.target, predictor: c.predictor, estimate: c.estimate })),
      equations: lab.equations.equations.filter((e) => e.accepted).map((e) => e.text),
      hypotheses: lab.hypotheses.hypotheses.map((h) => ({ id: h.id, status: h.status })),
    } as never);
    await store.setMeta(HISTORY, JSON.stringify(list.slice(-30)));
  } catch {
    // The history is a convenience; failing to save it never blocks the lab.
  }
}

/**
 * The whole Self Lab for the current journal. Fitting takes a few seconds on a
 * phone, so it runs just after the screen has drawn, and is cached until the
 * journal (or a correction) changes. Null while it works.
 */
export function useSelfLab(): SelfLab | null {
  const entries = useEntries();
  const { store } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const signals = useDays(addDays(today, -365), today);
  const habits = useHabits(addDays(today, -365), today);
  const { corrections: fixes } = useCorrections();
  const key = useMemo(() => [entries, signals, habits, fixes], [entries, signals, habits, fixes]);
  const [fitted, setFitted] = useState<Fitted | null>(cache);
  const ready = !!(entries && signals && habits && corrections);

  useEffect(() => {
    if (!ready || (cache && same(cache.key, key))) return;
    // A short wait lets the loading state paint before the JS thread is busy.
    const t = setTimeout(() => {
      // Another screen may have fitted the same journal while this one waited.
      if (cache && same(cache.key, key)) return setFitted(cache);
      const lab = trackSync('selflab.fit', () => selfLab(entries!, { signals: signals!, habits: habits!, corrections: fixes }));
      cache = { key, lab };
      setFitted(cache);
      if (store) logVersion(store, lab);
    }, 60);
    return () => clearTimeout(t);
  }, [ready, key, entries, signals, habits, fixes, store]);

  if (cache && same(cache.key, key)) return cache.lab;
  return fitted && same(fitted.key, key) ? fitted.lab : null;
}
