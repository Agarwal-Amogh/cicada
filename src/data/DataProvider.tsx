import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { addDays, dayKey } from '@/domain/dates';
import { purgeCutoff } from '@/domain/recentlyDeleted';
import { hideSealed } from '@/domain/entryKinds';
import type { DayKey, DaySignals, EntryWithTags } from '@/domain/types';
import type { HabitInput } from '@/insights/dailyRows';
import { backfillTags } from '@/insights/tagger/runTagger';
import { appLockDeps } from '@/security/appLock';
import { eraseLock, readLock } from '@/security/lock';

import { phoneSignalSource } from './phone/phoneSource';
import { seedHabitsIfMissing, seedIfEmpty } from './seed/seedStore';
import { deleteAllJournalExports } from './export';
import { deleteAllPhotos } from './photos';
import { closeSqliteStore, eraseAllData, openSqliteStore } from './sqliteStore';
import { type JournalStore, syncSignals } from './store';

/** What Cicada is showing: the sample month, or the user's own journal and phone data. */
export type DataMode = 'sample' | 'mine';
const MODE = 'mode';
/** How far back real phone data is read on each sync. */
const SYNC_DAYS = 35;
/** Even "lock straight away" allows a few seconds away (a notification, the app switcher). */
const LOCK_GRACE_MS = 3000;

/** checking: reading the lock settings; locked: waiting for PIN or fingerprint; open: the journal is readable. */
export type LockState = 'checking' | 'locked' | 'open';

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
  /** Cicada's own lock (security/lock.ts). */
  lock: LockState;
  lockEnabled: boolean;
  /** Opens the journal with the key the lock screen unlocked. Throws if the key is wrong. */
  unlock: (key: string) => Promise<void>;
  /** Closes the journal now ("Lock" button); does nothing when the lock is off. */
  lockNow: () => Promise<void>;
  /** Reads the lock settings again after they change. */
  refreshLock: () => Promise<void>;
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
  lock: 'checking',
  lockEnabled: false,
  unlock: async () => {},
  lockNow: async () => {},
  refreshLock: async () => {},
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

  const [lock, setLock] = useState<LockState>('checking');
  const [lockEnabled, setLockEnabled] = useState(false);
  const autoLockMs = useRef(0);
  const live = useRef(true);
  useEffect(
    () => () => {
      live.current = false;
    },
    [],
  );

  /** Opens the journal (with the unlocked key when the lock is on) and gets it ready. */
  const boot = useCallback(
    async (key?: string) => {
      const s = await openSqliteStore(key);
      // Entries in Recently Deleted for over 30 days go for good.
      await s.purgeDeletedBefore(purgeCutoff(Date.now()));
      const m: DataMode = (await s.getMeta(MODE)) === 'mine' ? 'mine' : 'sample';
      if (m === 'sample') {
        await seedIfEmpty(s, dayKey(new Date()));
        await seedHabitsIfMissing(s);
      }
      if (!live.current) return;
      setMode(m);
      setStore(s);
      setLock('open');
      // Tag any of the user's entries that were saved but never tagged.
      backfillTags(s).then((n) => n > 0 && live.current && changed(), () => {});
      if (m === 'mine') {
        await sync(s).catch(() => {});
        if (live.current) changed();
      }
    },
    [sync, changed],
  );

  const refreshLock = useCallback(async () => {
    const config = await readLock(appLockDeps);
    setLockEnabled(!!config);
    autoLockMs.current = Math.max(LOCK_GRACE_MS, (config?.autoLockSec ?? 0) * 1000);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        // A plain-text export left behind by an interrupted share never outlives the next start.
        try {
          deleteAllJournalExports();
        } catch {}
        const config = await readLock(appLockDeps);
        await refreshLock();
        // With the lock on, nothing is opened until the lock screen hands over the key.
        if (config) setLock('locked');
        else await boot();
      } catch (e) {
        if (live.current) setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [boot, refreshLock]);

  const unlock = useCallback((key: string) => boot(key), [boot]);

  const lockNow = useCallback(async () => {
    if (!lockEnabled) return;
    setStore(null);
    setLock('locked');
    await closeSqliteStore();
  }, [lockEnabled]);

  // Lock again after the chosen time away from the app.
  useEffect(() => {
    let awayAt: number | null = null;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') awayAt = Date.now();
      if (state === 'active' && awayAt !== null) {
        const away = Date.now() - awayAt;
        awayAt = null;
        if (lockEnabled && lock === 'open' && away >= autoLockMs.current) lockNow().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [lockEnabled, lock, lockNow]);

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
    await eraseLock(appLockDeps); // the lock's seals belong to the journal being erased
    setLockEnabled(false);
    deleteAllJournalExports();
    deleteAllPhotos(); // photo files live outside the encrypted database
    await eraseAllData();
    const fresh = await openSqliteStore();
    // Own journal, so the sample month isn't added back into the fresh database.
    await fresh.setMeta(MODE, 'mine');
    setMode('mine');
    setStore(fresh);
    setLock('open');
    changed();
  }, [changed]);

  return (
    <DataContext.Provider value={{ store, error, mode, version, changed, syncPhone, switchMode, eraseEverything, lock, lockEnabled, unlock, lockNow, refreshLock }}>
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
