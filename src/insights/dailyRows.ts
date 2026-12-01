import { isJournal } from '@/domain/entryKinds';
import type { DayKey, DaySignals, EntryWithTags, Habit, HabitCheck } from '@/domain/types';

/** The user's habits and their ticks, for the daily rows. */
export type HabitInput = { habits: Habit[]; checks: HabitCheck[] };

/**
 * One row per day: what the user wrote (from the tags) beside what their
 * body and phone did. Pattern finding works on these rows only, so a new
 * data source is just a new column (Vision: "How much data the model handles").
 */
export type DayRow = {
  day: DayKey;
  /** Average mood of that day's entries, -2..2 (tags, else the one-tap mood). Null if none. */
  mood: number | null;
  /** Each tagged entry's mood, with its id, for receipts. */
  entries: { id: string; mood: number; body: string }[];
  emotions: string[];
  triggers: string[];
  people: string[];
  sleepMinutes: number | null;
  lateScreenMinutes: number | null;
  screenMinutes: number | null;
  socialMinutes: number | null;
  steps: number | null;
  /** Habits being tracked that day (added on or before it), by id. */
  habitsTracked: string[];
  /** Habits ticked that day, by id. */
  habitsDone: string[];
};

export function dailyRows(all: EntryWithTags[], days: DaySignals[], habits?: HabitInput): DayRow[] {
  const entries = all.filter(isJournal); // dreams and letters are not the writer's days
  const signals = new Map(days.map((d) => [d.day, d]));
  const done = new Map<DayKey, string[]>();
  for (const c of habits?.checks ?? []) done.set(c.day, [...(done.get(c.day) ?? []), c.habitId]);
  const allDays = new Set([...days.map((d) => d.day), ...entries.map((e) => e.day), ...done.keys()]);
  const rows: DayRow[] = [];
  for (const day of [...allDays].sort()) {
    // An entry's mood comes from its tags, or else from the one-tap mood
    // (1..5 mapped to -2..2), so patterns work before the tagger has run.
    const rated = entries
      .filter((e) => e.day === day && (e.tags || e.mood !== null))
      .map((e) => ({ e, mood: e.tags ? e.tags.mood : e.mood! - 3 }));
    const tagged = rated.filter((r) => r.e.tags).map((r) => r.e);
    const s = signals.get(day);
    rows.push({
      day,
      mood: rated.length ? rated.reduce((a, r) => a + r.mood, 0) / rated.length : null,
      entries: rated.map((r) => ({ id: r.e.id, mood: r.mood, body: r.e.body })),
      emotions: unique(tagged.flatMap((e) => e.tags!.emotions)),
      triggers: unique(tagged.flatMap((e) => e.tags!.triggers)),
      people: unique(tagged.flatMap((e) => e.tags!.people)),
      sleepMinutes: s?.sleepMinutes ?? null,
      lateScreenMinutes: s?.lateScreenMinutes ?? null,
      screenMinutes: s?.screenMinutes ?? null,
      socialMinutes: s?.socialMinutes ?? null,
      steps: s?.steps ?? null,
      // A habit counts only from the day it was added: earlier days are "not tracked", not "skipped".
      habitsTracked: (habits?.habits ?? []).filter((h) => h.createdDay <= day).map((h) => h.id),
      habitsDone: done.get(day) ?? [],
    });
  }
  return rows;
}

const unique = (xs: string[]) => [...new Set(xs)];
