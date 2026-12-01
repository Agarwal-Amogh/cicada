// Looking back through the journal: search by meaning words, "entries like
// this one", and what was written on this day a month and a year ago. Runs on
// the phone over the user's own entries; nothing is sent anywhere.
import type { DayKey, EntryWithTags } from '@/domain/types';

import { buildIndex, similar } from './tagger/memory/similarity';

export type Found = { entry: EntryWithTags; score: number };

const textOf = (e: EntryWithTags) => [e.title, e.body].filter(Boolean).join('\n');

function rank(entries: EntryWithTags[], text: string, k: number, skip?: string): Found[] {
  const pool = entries.filter((e) => e.id !== skip);
  const byId = new Map(pool.map((e) => [e.id, e]));
  const index = buildIndex(pool.map((e) => ({ id: e.id, text: textOf(e) })));
  return similar(index, text, k).map((r) => ({ entry: byId.get(r.id)!, score: r.score }));
}

/** Entries matching a search, best first. */
export function searchEntries(entries: EntryWithTags[], query: string, k = 20): Found[] {
  return query.trim() ? rank(entries, query, k) : [];
}

/** Entries most like the given one ("entries like this"), never the entry itself. */
export function similarEntries(entries: EntryWithTags[], entryId: string, k = 5): Found[] {
  const entry = entries.find((e) => e.id === entryId);
  return entry ? rank(entries, textOf(entry), k, entryId) : [];
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The same date `months` months earlier, or null when that month has no such day (e.g. 31 Nov). */
function monthsBefore(day: DayKey, months: number): DayKey | null {
  const [y, m, d] = day.split('-').map(Number);
  const total = y * 12 + (m - 1) - months;
  const yy = Math.floor(total / 12);
  const mm = (total % 12) + 1;
  const daysInMonth = new Date(yy, mm, 0).getDate();
  return d > daysInMonth ? null : `${yy}-${pad(mm)}-${pad(d)}`;
}

/** What was written on this date one month and one year ago. */
export function onThisDay(entries: EntryWithTags[], today: DayKey): { monthAgo: EntryWithTags[]; yearAgo: EntryWithTags[] } {
  const on = (day: DayKey | null) => (day ? entries.filter((e) => e.day === day).sort((a, b) => a.createdAt - b.createdAt) : []);
  return { monthAgo: on(monthsBefore(today, 1)), yearAgo: on(monthsBefore(today, 12)) };
}
