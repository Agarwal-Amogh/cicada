// Gratitude discovery: what and who the writer keeps being thankful for, found
// in their own words (entries tagged grateful, or saying thanks), not asked for.
import type { DayKey, EntryWithTags } from '@/domain/types';

import { isJournal } from './kinds';
import { excerptOf } from './smallWins';

const THANKS = /\b(thank(s|ful| you| u)?|grateful|gratitude|appreciated?|blessed|lucky to have|shukr(iya)?|dhanyavaad)\b/i;
const MIN_TIMES = 2;

export type GratefulEntry = { entryId: string; day: DayKey; excerpt: string; people: string[]; about: string[] };
export type GratitudeSource = { kind: 'person' | 'trigger'; value: string; times: number; entryIds: string[] };
export type Gratitude = { entries: GratefulEntry[]; sources: GratitudeSource[] };

export function gratitude(entries: EntryWithTags[], from: DayKey, to: DayKey): Gratitude {
  const found = entries
    .filter((e) => isJournal(e) && e.day >= from && e.day <= to)
    .filter((e) => e.tags?.emotions.includes('grateful') || THANKS.test(`${e.title ?? ''} ${e.body}`))
    .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt);
  const counts = new Map<string, GratitudeSource>();
  for (const e of found) {
    const add = (kind: GratitudeSource['kind'], value: string) => {
      const key = `${kind}:${value}`;
      const s = counts.get(key) ?? { kind, value, times: 0, entryIds: [] };
      s.times++;
      s.entryIds.push(e.id);
      counts.set(key, s);
    };
    for (const p of e.tags?.people ?? []) add('person', p);
    for (const g of e.tags?.triggers ?? []) add('trigger', g);
  }
  return {
    entries: found.map((e) => ({ entryId: e.id, day: e.day, excerpt: excerptOf(e.body), people: e.tags?.people ?? [], about: e.tags?.triggers ?? [] })),
    sources: [...counts.values()].filter((s) => s.times >= MIN_TIMES).sort((a, b) => b.times - a.times || a.value.localeCompare(b.value)),
  };
}
