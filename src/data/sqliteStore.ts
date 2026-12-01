import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

import { dayKey } from '@/domain/dates';
import { checkKindFields, hideSealed } from '@/domain/entryKinds';
import type { DayKey, DaySignals, Entry, EntryKind, EntryWithTags, Habit, HabitCheck, Tags } from '@/domain/types';

import type { JournalStore } from './store';

const DB_NAME = 'cicada.db';
const KEY_NAME = 'cicada.db.key';

// Each step moves the schema up one version. Never edit a shipped step; add one.
const MIGRATIONS = [
  `
  CREATE TABLE entries (
    id TEXT PRIMARY KEY NOT NULL,
    created_at INTEGER NOT NULL,
    day TEXT NOT NULL,
    title TEXT,
    body TEXT NOT NULL,
    mood INTEGER,
    source TEXT NOT NULL
  );
  CREATE INDEX entries_day ON entries(day);
  CREATE TABLE tags (
    entry_id TEXT PRIMARY KEY NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    mood REAL NOT NULL,
    energy REAL NOT NULL,
    emotions TEXT NOT NULL,
    triggers TEXT NOT NULL,
    people TEXT NOT NULL,
    tagger TEXT NOT NULL
  );
  CREATE TABLE days (
    day TEXT PRIMARY KEY NOT NULL,
    sleep_minutes INTEGER,
    sleep_source TEXT,
    bed_at INTEGER,
    wake_at INTEGER,
    steps INTEGER,
    resting_hr INTEGER,
    hrv REAL,
    screen_minutes INTEGER,
    late_screen_minutes INTEGER,
    social_minutes INTEGER,
    unlocks INTEGER,
    source TEXT NOT NULL
  );
  CREATE TABLE patterns (
    id TEXT PRIMARY KEY NOT NULL,
    week TEXT NOT NULL,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `,
  // 2: habits (vault Decision 0011).
  `
  CREATE TABLE habits (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    created_day TEXT NOT NULL,
    sort INTEGER NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE habit_checks (
    habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    PRIMARY KEY (habit_id, day)
  );
  `,
  // 3: Recently Deleted. A deleted entry keeps its row until it is purged.
  `
  ALTER TABLE entries ADD COLUMN deleted_at INTEGER;
  CREATE INDEX entries_deleted ON entries(deleted_at);
  `,
  // 4: kinds of writing besides the journal (dreams, decisions, letters to the future self).
  // A side table, so ordinary entries need no row and no change.
  `
  CREATE TABLE entry_kinds (
    entry_id TEXT PRIMARY KEY NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('dream', 'decision', 'letter')),
    reveal_on TEXT,
    follows_up TEXT REFERENCES entries(id) ON DELETE SET NULL
  );
  `,
];

/**
 * The database key lives in the phone's secure storage, made once. While Cicada's
 * own lock is on, the plain key is gone (it is sealed, see security/lock.ts), and
 * a new one must never be made in its place: that would lock the journal for good.
 */
async function databaseKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(KEY_NAME);
  if (existing) return existing;
  if (await SecureStore.getItemAsync(LOCK_CONFIG)) throw new Error('locked');
  const bytes = Crypto.getRandomBytes(32);
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key);
  return key;
}
const LOCK_CONFIG = 'cicada-lock';

let opening: Promise<JournalStore> | null = null;
let openKey: string | null = null;

/**
 * Opens the encrypted database (SQLCipher) and brings its schema up to date.
 * Opens once per app run: two racing opens would each make a key, and the
 * database would end up locked with the one that got overwritten. With the lock
 * on, the key comes from unlocking (PIN, fingerprint or recovery code).
 */
export function openSqliteStore(unlockedKey?: string): Promise<JournalStore> {
  opening ??= open(unlockedKey).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

/** The key of the open database, kept in memory only while it is open (for lock settings). */
export const currentDatabaseKey = () => openKey;

/** Closes the database when the lock closes; the key is dropped from memory. */
export async function closeSqliteStore(): Promise<void> {
  const was = opening;
  opening = null;
  openKey = null;
  const store = await was?.catch(() => null);
  if (store instanceof SqliteStore) await store.close().catch(() => {});
}

/**
 * Erases everything Cicada keeps on the phone: closes the database, destroys its
 * key, then deletes the database file and its -wal/-shm/-journal side files. The
 * key goes first, so even if a file survived it could never be read again. The
 * next openSqliteStore() starts a new, empty database with a new key.
 */
export async function eraseAllData(): Promise<void> {
  const open = opening;
  opening = null;
  if (open) {
    const store = await open.catch(() => null);
    if (store instanceof SqliteStore) await store.close();
  }
  await SecureStore.deleteItemAsync(KEY_NAME);
  await SecureStore.deleteItemAsync(LOCK_CONFIG); // the lock's seals belong to this journal
  openKey = null;
  try {
    await SQLite.deleteDatabaseAsync(DB_NAME);
  } catch (e) {
    // No database file is fine (already erased). Anything else is reported; the data is unreadable anyway.
    if (!/not ?found/i.test(String(e))) throw e;
  }
}

async function open(unlockedKey?: string): Promise<JournalStore> {
  const key = unlockedKey ?? (await databaseKey());
  // The key goes into a PRAGMA, so it must be exactly the 64 hex characters Cicada makes.
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error('bad database key');
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  // Must be the first statement on the connection, on its own. The key is hex we made.
  await db.execAsync(`PRAGMA key = '${key}'`);
  try {
    await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const version = row?.user_version ?? 0;
    for (let v = version; v < MIGRATIONS.length; v++) {
      // Not withExclusiveTransactionAsync: that opens a second connection,
      // which has no key and sees the encrypted file as "not a database".
      await db.withTransactionAsync(async () => {
        await db.execAsync(MIGRATIONS[v]);
        await db.execAsync(`PRAGMA user_version = ${v + 1}`);
      });
    }
    openKey = key;
    return new SqliteStore(db);
  } catch (e) {
    // A wrong key shows up here ("file is not a database"): close the connection, keep nothing.
    await db.closeAsync().catch(() => {});
    throw e;
  }
}

type EntryRow = {
  id: string;
  created_at: number;
  day: string;
  title: string | null;
  body: string;
  mood: number | null;
  source: Entry['source'];
  deleted_at: number | null;
  k_kind: Exclude<EntryKind, 'journal'> | null;
  k_reveal_on: string | null;
  k_follows_up: string | null;
  t_mood: number | null;
  t_energy: number | null;
  t_emotions: string | null;
  t_triggers: string | null;
  t_people: string | null;
  t_tagger: string | null;
};

type DayRow = {
  day: string;
  sleep_minutes: number | null;
  sleep_source: DaySignals['sleepSource'];
  bed_at: number | null;
  wake_at: number | null;
  steps: number | null;
  resting_hr: number | null;
  hrv: number | null;
  screen_minutes: number | null;
  late_screen_minutes: number | null;
  social_minutes: number | null;
  unlocks: number | null;
  source: DaySignals['source'];
};

class SqliteStore implements JournalStore {
  constructor(private db: SQLite.SQLiteDatabase) {}

  /** Used only by eraseAllData: the file can't be deleted while it's open. */
  close(): Promise<void> {
    return this.db.closeAsync();
  }

  private async queryEntries(where: string, order: string, ...params: (string | number)[]): Promise<EntryWithTags[]> {
    const rows = await this.db.getAllAsync<EntryRow>(
      `SELECT e.*, t.mood AS t_mood, t.energy AS t_energy, t.emotions AS t_emotions,
              t.triggers AS t_triggers, t.people AS t_people, t.tagger AS t_tagger,
              k.kind AS k_kind, k.reveal_on AS k_reveal_on, k.follows_up AS k_follows_up
       FROM entries e LEFT JOIN tags t ON t.entry_id = e.id LEFT JOIN entry_kinds k ON k.entry_id = e.id
       WHERE ${where} ORDER BY ${order}`,
      ...params,
    );
    // Letters to the future self come out blank until their day, on every path (list, reader, editor, export).
    return hideSealed(rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      day: r.day,
      title: r.title,
      body: r.body,
      mood: r.mood,
      source: r.source,
      deletedAt: r.deleted_at,
      ...(r.k_kind ? { kind: r.k_kind, revealOn: r.k_reveal_on, followsUp: r.k_follows_up } : {}),
      tags:
        r.t_tagger === null
          ? null
          : {
              mood: r.t_mood ?? 0,
              energy: r.t_energy ?? 0,
              emotions: JSON.parse(r.t_emotions ?? '[]'),
              triggers: JSON.parse(r.t_triggers ?? '[]'),
              people: JSON.parse(r.t_people ?? '[]'),
              tagger: r.t_tagger,
            },
    })), dayKey(new Date()));
  }

  listEntries(): Promise<EntryWithTags[]> {
    return this.queryEntries('e.deleted_at IS NULL', 'e.created_at DESC');
  }

  async getEntry(id: string): Promise<EntryWithTags | null> {
    return (await this.queryEntries('e.id = ?', 'e.created_at', id))[0] ?? null;
  }

  listDeletedEntries(): Promise<EntryWithTags[]> {
    return this.queryEntries('e.deleted_at IS NOT NULL', 'e.deleted_at DESC');
  }

  async deleteEntry(id: string, at: number) {
    await this.db.runAsync('UPDATE entries SET deleted_at = ? WHERE id = ?', at, id);
  }

  async restoreEntry(id: string) {
    await this.db.runAsync('UPDATE entries SET deleted_at = NULL WHERE id = ?', id);
  }

  async purgeEntry(id: string) {
    // Tags go with it (ON DELETE CASCADE, foreign keys are on).
    await this.db.runAsync('DELETE FROM entries WHERE id = ? AND deleted_at IS NOT NULL', id);
  }

  async purgeDeletedBefore(before: number) {
    const r = await this.db.runAsync('DELETE FROM entries WHERE deleted_at IS NOT NULL AND deleted_at < ?', before);
    return r.changes;
  }

  async addEntry(e: Entry) {
    const k = checkKindFields(e); // throws before anything is written
    await this.db.runAsync(
      'INSERT INTO entries (id, created_at, day, title, body, mood, source) VALUES (?, ?, ?, ?, ?, ?, ?)',
      e.id, e.createdAt, e.day, e.title, e.body, e.mood, e.source,
    );
    if (k.kind === 'journal') return;
    try {
      await this.db.runAsync(
        'INSERT INTO entry_kinds (entry_id, kind, reveal_on, follows_up) VALUES (?, ?, ?, ?)',
        e.id, k.kind, k.revealOn, k.followsUp,
      );
    } catch (err) {
      // Never leave a letter stored as an open journal entry.
      await this.db.runAsync('DELETE FROM entries WHERE id = ?', e.id);
      throw err;
    }
  }

  async updateEntry(id: string, c: Pick<Entry, 'title' | 'body' | 'mood'>) {
    // A sealed letter is read back blank, so saving it from the editor would wipe the real letter.
    const sealed = await this.db.getFirstAsync<{ n: number }>(
      "SELECT 1 AS n FROM entry_kinds WHERE entry_id = ? AND kind = 'letter' AND reveal_on > ?",
      id, dayKey(new Date()),
    );
    if (sealed) throw new Error('this letter is sealed until its opening day');
    await this.db.runAsync('UPDATE entries SET title = ?, body = ?, mood = ? WHERE id = ?', c.title, c.body, c.mood, id);
  }

  async saveTags(entryId: string, t: Tags) {
    await this.db.runAsync(
      `INSERT OR REPLACE INTO tags (entry_id, mood, energy, emotions, triggers, people, tagger)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      entryId, t.mood, t.energy, JSON.stringify(t.emotions), JSON.stringify(t.triggers),
      JSON.stringify(t.people), t.tagger,
    );
  }

  async upsertDays(days: DaySignals[]) {
    for (const d of days) {
      await this.db.runAsync(
        `INSERT OR REPLACE INTO days (day, sleep_minutes, sleep_source, bed_at, wake_at, steps,
           resting_hr, hrv, screen_minutes, late_screen_minutes, social_minutes, unlocks, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        d.day, d.sleepMinutes, d.sleepSource, d.bedAt, d.wakeAt, d.steps, d.restingHeartRate,
        d.hrv, d.screenMinutes, d.lateScreenMinutes, d.socialMinutes, d.unlocks, d.source,
      );
    }
  }

  async listDays(from: DayKey, to: DayKey): Promise<DaySignals[]> {
    const rows = await this.db.getAllAsync<DayRow>(
      'SELECT * FROM days WHERE day >= ? AND day <= ? ORDER BY day',
      from, to,
    );
    return rows.map((r) => ({
      day: r.day,
      sleepMinutes: r.sleep_minutes,
      sleepSource: r.sleep_source,
      bedAt: r.bed_at,
      wakeAt: r.wake_at,
      steps: r.steps,
      restingHeartRate: r.resting_hr,
      hrv: r.hrv,
      screenMinutes: r.screen_minutes,
      lateScreenMinutes: r.late_screen_minutes,
      socialMinutes: r.social_minutes,
      unlocks: r.unlocks,
      source: r.source,
    }));
  }

  async getMeta(key: string) {
    const row = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
    return row?.value ?? null;
  }

  async setMeta(key: string, value: string) {
    await this.db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
  }

  async listHabits(): Promise<Habit[]> {
    const rows = await this.db.getAllAsync<{ id: string; name: string; created_day: string; sort: number }>(
      'SELECT id, name, created_day, sort FROM habits WHERE archived = 0 ORDER BY sort, name',
    );
    return rows.map((r) => ({ id: r.id, name: r.name, createdDay: r.created_day, sort: r.sort }));
  }

  async addHabit(h: Habit) {
    await this.db.runAsync(
      'INSERT INTO habits (id, name, created_day, sort, archived) VALUES (?, ?, ?, ?, 0)',
      h.id, h.name, h.createdDay, h.sort,
    );
  }

  async removeHabit(habitId: string) {
    await this.db.runAsync('UPDATE habits SET archived = 1 WHERE id = ?', habitId);
  }

  async listHabitChecks(from: DayKey, to: DayKey): Promise<HabitCheck[]> {
    const rows = await this.db.getAllAsync<{ habit_id: string; day: string }>(
      `SELECT c.habit_id, c.day FROM habit_checks c JOIN habits h ON h.id = c.habit_id
       WHERE h.archived = 0 AND c.day >= ? AND c.day <= ? ORDER BY c.day`,
      from, to,
    );
    return rows.map((r) => ({ habitId: r.habit_id, day: r.day }));
  }

  async setHabitCheck(habitId: string, day: DayKey, done: boolean) {
    if (done) await this.db.runAsync('INSERT OR IGNORE INTO habit_checks (habit_id, day) VALUES (?, ?)', habitId, day);
    else await this.db.runAsync('DELETE FROM habit_checks WHERE habit_id = ? AND day = ?', habitId, day);
  }

  async clearAll() {
    await this.db.execAsync(
      'DELETE FROM habit_checks; DELETE FROM habits; DELETE FROM tags; DELETE FROM entry_kinds; DELETE FROM entries; DELETE FROM days; DELETE FROM patterns; DELETE FROM meta;',
    );
  }

  async transaction(work: () => Promise<void>) {
    await this.db.withTransactionAsync(work);
  }
}
