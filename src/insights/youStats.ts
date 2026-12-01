import { addDays, daysBetween } from '@/domain/dates';
import { entryMood } from '@/domain/journalColumns';
import type { DayKey, EntryWithTags } from '@/domain/types';

/** Seven days from `from`: whether anything was written on each. */
export function daysKept(entries: Pick<EntryWithTags, 'day'>[], from: DayKey): boolean[] {
  const written = new Set(entries.map((e) => e.day));
  return daysBetween(from, addDays(from, 6)).map((d) => written.has(d));
}

/** Words across all entries (titles included). */
export function wordCount(entries: Pick<EntryWithTags, 'title' | 'body'>[]): number {
  return entries.reduce((n, e) => n + `${e.title ?? ''} ${e.body}`.split(/\s+/).filter(Boolean).length, 0);
}

/**
 * How many days in a range felt each way, Rough (index 0) to Great (4).
 * A day with several entries counts once, at its average mood.
 */
export function moodMix(entries: EntryWithTags[], from: DayKey, to: DayKey): number[] {
  const byDay = new Map<DayKey, number[]>();
  for (const e of entries) {
    if (e.day < from || e.day > to) continue;
    const m = entryMood(e);
    if (m !== null) byDay.set(e.day, [...(byDay.get(e.day) ?? []), m]);
  }
  const counts = [0, 0, 0, 0, 0];
  for (const ms of byDay.values()) {
    const avg = ms.reduce((a, b) => a + b, 0) / ms.length;
    counts[Math.max(0, Math.min(4, Math.round(avg + 2)))]++;
  }
  return counts;
}

/** The mood most days had, as an index 0..4; ties go to the better mood. Null with no days. */
export function mostDays(counts: number[]): number | null {
  if (!counts.some((c) => c > 0)) return null;
  let best = 0;
  counts.forEach((c, i) => {
    if (c >= counts[best]) best = i;
  });
  return best;
}

/** The first day anything was written. */
export function writingSince(entries: Pick<EntryWithTags, 'day'>[]): DayKey | null {
  return entries.reduce<DayKey | null>((min, e) => (min === null || e.day < min ? e.day : min), null);
}
