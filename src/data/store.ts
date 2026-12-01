import type { DayKey, DaySignals, Entry, EntryWithTags, Habit, HabitCheck, Tags } from '@/domain/types';

/**
 * Everything Cicada keeps, behind one interface. The app uses the SQLite
 * version (sqliteStore.ts); tests can use a fake.
 */
export interface JournalStore {
  /** Newest first, each with its tags if tagged. */
  listEntries(): Promise<EntryWithTags[]>;
  addEntry(entry: Entry): Promise<void>;
  /** Changes an entry's title, words and mood (editing an older entry). Its tags are redone by the caller. */
  updateEntry(id: string, change: Pick<Entry, 'title' | 'body' | 'mood'>): Promise<void>;
  /** One entry, wherever it is (journal or Recently Deleted). Null if it's gone for good. */
  getEntry(id: string): Promise<EntryWithTags | null>;
  /** Entries in Recently Deleted, most recently deleted first. */
  listDeletedEntries(): Promise<EntryWithTags[]>;
  /** Moves an entry to Recently Deleted. It leaves the journal and every pattern. */
  deleteEntry(id: string, at: number): Promise<void>;
  /** Brings an entry back from Recently Deleted. */
  restoreEntry(id: string): Promise<void>;
  /** Deletes an entry for good, with its tags. Cannot be undone. */
  purgeEntry(id: string): Promise<void>;
  /** Deletes for good everything moved to Recently Deleted before `before`. Returns how many. */
  purgeDeletedBefore(before: number): Promise<number>;
  saveTags(entryId: string, tags: Tags): Promise<void>;
  upsertDays(days: DaySignals[]): Promise<void>;
  /** Days from `from` to `to`, both included, oldest first. */
  listDays(from: DayKey, to: DayKey): Promise<DaySignals[]>;
  /** Habits still tracked, in the user's order. */
  listHabits(): Promise<Habit[]>;
  addHabit(habit: Habit): Promise<void>;
  /** Renames a habit, or moves the day it started (a tick on a day before it). */
  updateHabit(habitId: string, change: { name?: string; createdDay?: DayKey }): Promise<void>;
  /** Stops tracking a habit; its past ticks are kept out of new patterns. */
  removeHabit(habitId: string): Promise<void>;
  /** Ticks between two days, both included. */
  listHabitChecks(from: DayKey, to: DayKey): Promise<HabitCheck[]>;
  setHabitCheck(habitId: string, day: DayKey, done: boolean): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
  /** Removes every entry, tag, day and setting. Used when switching between the sample month and real data. */
  clearAll(): Promise<void>;
  /** Several writes that land together or not at all. */
  transaction(work: () => Promise<void>): Promise<void>;
}

/**
 * Where a day's body and phone data comes from. The demo month is one source;
 * Health Connect plus screen time (ticket 09) will be another.
 */
export interface SignalSource {
  readDays(from: DayKey, to: DayKey): Promise<DaySignals[]>;
}

/** Copies a source's days into the store. */
export async function syncSignals(source: SignalSource, store: JournalStore, from: DayKey, to: DayKey) {
  const days = await source.readDays(from, to);
  if (days.length) await store.upsertDays(days);
  return days.length;
}
