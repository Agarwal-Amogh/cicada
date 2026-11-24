import type { DayKey, DaySignals, EntryWithTags } from '@/domain/types';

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
};

export function dailyRows(entries: EntryWithTags[], days: DaySignals[]): DayRow[] {
  const signals = new Map(days.map((d) => [d.day, d]));
  const allDays = new Set([...days.map((d) => d.day), ...entries.map((e) => e.day)]);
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
    });
  }
  return rows;
}

const unique = (xs: string[]) => [...new Set(xs)];
