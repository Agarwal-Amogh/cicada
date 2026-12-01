import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { addDays, dayKey } from '@/domain/dates';
import { purgeCutoff } from '@/domain/recentlyDeleted';
import { hideSealed } from '@/domain/entryKinds';
import type { DayKey, DaySignals, EntryWithTags } from '@/domain/types';
import type { HabitInput } from '@/insights/dailyRows';
import { backfillTags } from '@/insights/tagger/runTagger';

import { phoneSignalSource } from './phone/phoneSource';
import { seedHabitsIfMissing, seedIfEmpty } from './seed/seedStore';
import { deleteAllJournalExports } from './export';
import { deleteAllPhotos } from './photos';
import { eraseAllData, openSqliteStore } from './sqliteStore';
import { type JournalStore, syncSignals } from './store';
import { instrument, track } from '@/observability/telemetry';

/** What Cicada is showing: the sample month, or the user's own journal and phone data. */
export type DataMode = 'sample' | 'mine';
const MODE = 'mode';
/** How far back real phone data is read on each sync. */
const SYNC_DAYS = 35;

type Data = {
  store: JournalStore | null;
  error: string | null;
  mode: DataMode;
  /** Bumps after any write, so screens reload what they show. */
  version: number;
  changed: () => void;
  /** Reads the phone's data for the last few weeks into the store (own-data mode only). */
  syncPhone: () => Promise<void>;
  /** Clears everything and switches mode. */
  switchMode: (mode: DataMode) => Promise<void>;
  /**
   * Erases everything for good: the database, its tags and insights, and its encryption key
   * (see eraseAllData). Cicada then starts an empty journal of the user's own.
   */
  eraseEverything: () => Promise<void>;
};

const DataContext = createContext<Data>({
  store: null,
  error: null,
  mode: 'sample',
  version: 0,
  changed: () => {},
  syncPhone: async () => {},
  switchMode: async () => {},
  eraseEverything: async () => {},
});

/** Set by the dev-only synthetic loader; cleared with the rest of the journal. */
export const SYNTHETIC_META = 'selflab.synthetic';

/** Opens the encrypted store once; fills it with the sample month, or syncs the phone. */
export function DataProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<JournalStore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<DataMode>('sample');
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => setVersion((v) => v + 1), []);

  const sync = useCallback(async (s: JournalStore) => {
    const today = dayKey(new Date());
    // A dev build holding the synthetic Self Lab journal keeps its made-up sleep and
    // screen time; mixing in this phone's real data would break the planted equations.
    if (__DEV__ && (await s.getMeta(SYNTHETIC_META))) return;
    await syncSignals(phoneSignalSource(), s, addDays(today, -(SYNC_DAYS - 1)), today);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // A plain-text export left behind by an interrupted share never outlives the next start.
        try {
          deleteAllJournalExports();
        } catch {}
        // Every store call is timed for the observability dashboard (names and timings only).
        const s = instrument(await track('store.open', openSqliteStore), 'store');
        // Entries in Recently Deleted for over 30 days go for good.
        await s.purgeDeletedBefore(purgeCutoff(Date.now()));
        const m: DataMode = (await s.getMeta(MODE)) === 'mine' ? 'mine' : 'sample';
        if (m === 'sample') {
          await seedIfEmpty(s, dayKey(new Date()));
          await seedHabitsIfMissing(s);
        }
        if (!live) return;
        setMode(m);
        setStore(s);
        // Tag any of the user's entries that were saved but never tagged.
        backfillTags(s).then((n) => n > 0 && live && changed(), () => {});
        if (m === 'mine') {
          await sync(s).catch(() => {});
          if (live) changed();
        }
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      live = false;
    };
  }, [sync, changed]);

  const syncPhone = useCallback(async () => {
    if (!store || mode !== 'mine') return;
    await sync(store);
    changed();
  }, [store, mode, sync, changed]);

  const switchMode = useCallback(
    async (next: DataMode) => {
      if (!store) return;
      await store.clearAll();
      await store.setMeta(MODE, next);
      if (next === 'sample') await seedIfEmpty(store, dayKey(new Date()));
      else await sync(store).catch(() => {});
      setMode(next);
      changed();
    },
    [store, sync, changed],
  );

  const eraseEverything = useCallback(async () => {
    setStore(null);
    deleteAllJournalExports();
    deleteAllPhotos(); // photo files live outside the encrypted database
    await eraseAllData();
    const fresh = await openSqliteStore();
    // Own journal, so the sample month isn't added back into the fresh database.
    await fresh.setMeta(MODE, 'mine');
    setMode('mine');
    setStore(fresh);
    changed();
  }, [changed]);

  return (
    <DataContext.Provider value={{ store, error, mode, version, changed, syncPhone, switchMode, eraseEverything }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  return useContext(DataContext);
}

/** All entries, newest first, with letters to the future self blanked until they open. Null until the store is open. */
export function useEntries(): EntryWithTags[] | null {
  const { store, version } = useData();
  const [entries, setEntries] = useState<EntryWithTags[] | null>(null);
  useEffect(() => {
    if (!store) return;
    let live = true;
    store.listEntries().then((e) => live && setEntries(hideSealed(e, dayKey(new Date()))));
    return () => {
      live = false;
    };
  }, [store, version]);
  return entries;
}

/** Body and phone data for a range of days, oldest first. Null until loaded. */
export function useDays(from: DayKey, to: DayKey): DaySignals[] | null {
  const { store, version } = useData();
  const [days, setDays] = useState<DaySignals[] | null>(null);
  useEffect(() => {
    if (!store) return;
    let live = true;
    store.listDays(from, to).then((d) => live && setDays(d));
    return () => {
      live = false;
    };
  }, [store, version, from, to]);
  return days;
}

/** Habits and their ticks between two days. Null until loaded. */
export function useHabits(from: DayKey, to: DayKey): HabitInput | null {
  const { store, version } = useData();
  const [data, setData] = useState<HabitInput | null>(null);
  useEffect(() => {
    if (!store) return;
    let live = true;
    Promise.all([store.listHabits(), store.listHabitChecks(from, to)]).then(
      ([habits, checks]) => live && setData({ habits, checks }),
    );
    return () => {
      live = false;
    };
  }, [store, version, from, to]);
  return data;
}

/** Entries in Recently Deleted, most recently deleted first. Null until loaded. */
export function useDeletedEntries(): EntryWithTags[] | null {
  const { store, version } = useData();
  const [entries, setEntries] = useState<EntryWithTags[] | null>(null);
  useEffect(() => {
    if (!store) return;
    let live = true;
    store.listDeletedEntries().then((e) => live && setEntries(e));
    return () => {
      live = false;
    };
  }, [store, version]);
  return entries;
}
