// Life balance: how much of the journal goes to study and work, relationships,
// health and rest, and everyday life, and how those days felt. It shows where
// attention went; it does not say where it should go.
import type { DayKey, EntryWithTags } from '@/domain/types';

import { mean, round1 } from './days';
import { isJournal } from './kinds';

export const AREAS = {
  'study & work': ['deadline', 'exam', 'placements', 'work', 'comparison'],
  relationships: ['family', 'relationship', 'disagreement'],
  'health & rest': ['health', 'late night'],
  'everyday life': ['money', 'commute', 'travel', 'noise', 'social media'],
} as const;
export type Area = keyof typeof AREAS;

const MIN_DAYS = 7;

export type AreaShare = {
  area: Area;
  /** Written days that touched this area, and their share of all written days (0..1). */
  days: number;
  share: number;
  /** Average mood of those entries (-2..2), null if none. */
  mood: number | null;
  entryIds: string[];
};
export type LifeBalance = { writtenDays: number; areas: AreaShare[]; quiet: Area[] } | null;

function areasOf(e: EntryWithTags): Area[] {
  const t = e.tags!;
  return (Object.keys(AREAS) as Area[]).filter(
    (a) => t.triggers.some((x) => (AREAS[a] as readonly string[]).includes(x)) || (a === 'relationships' && t.people.length > 0),
  );
}

/** Null until there are enough written days to say anything. */
export function lifeBalance(entries: EntryWithTags[], from: DayKey, to: DayKey): LifeBalance {
  const tagged = entries.filter((e) => isJournal(e) && e.tags && e.day >= from && e.day <= to);
  const written = new Set(tagged.map((e) => e.day));
  if (written.size < MIN_DAYS) return null;
  const areas = (Object.keys(AREAS) as Area[]).map((area): AreaShare => {
    const hits = tagged.filter((e) => areasOf(e).includes(area));
    const days = new Set(hits.map((e) => e.day)).size;
    const m = mean(hits.map((e) => e.tags!.mood));
    return { area, days, share: Math.round((days / written.size) * 100) / 100, mood: m === null ? null : round1(m), entryIds: hits.map((e) => e.id) };
  });
  areas.sort((a, b) => b.days - a.days);
  return { writtenDays: written.size, areas, quiet: areas.filter((a) => a.share < 0.1).map((a) => a.area) };
}
