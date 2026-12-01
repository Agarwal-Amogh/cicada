// Bloom & Thread: the people in your journal as flowers, each on a thread that
// runs through time. Every entry about someone is a leaf on their thread; an
// entry with two or more of them is a knot where their threads meet (a shared
// memory); a plan involving them that hasn't happened yet is a bud. Best days
// (a great mood) are golden leaves. Descriptive only: it shows when people came
// up and with whom, never a score of the relationship.
import type { DayKey, EntryWithTags } from '@/domain/types';

import { intentions } from './intentions';
import { isJournal } from './kinds';

const MAX_PEOPLE = 4;
/** A "great" day on the tag scale. */
const GOLDEN_MOOD = 1.5;

export type Leaf = { entryId: string; day: DayKey; mood: number; golden: boolean; with: string[] };
export type Knot = { entryId: string; day: DayKey; people: string[] };
export type Bud = { entryId: string; day: DayKey; text: string };
export type Strand = {
  person: string;
  /** Stable look for their flower, from their name: petal count 5-8 and petal shape 0..1. */
  petals: number;
  shape: number;
  leaves: Leaf[];
  buds: Bud[];
  firstDay: DayKey;
  lastDay: DayKey;
};
export type Bloom = { strands: Strand[]; knots: Knot[]; from: DayKey; to: DayKey } | null;

/** A small, stable hash of a name, so the same person always gets the same flower. */
export function nameHash(name: string): number {
  let h = 2166136261;
  for (const c of name.toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function bloom(entries: EntryWithTags[], from: DayKey, to: DayKey): Bloom {
  const tagged = entries
    .filter((e) => isJournal(e) && e.tags && e.day >= from && e.day <= to && e.tags.people.length > 0)
    .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt);
  const counts = new Map<string, number>();
  for (const e of tagged) for (const p of new Set(e.tags!.people)) counts.set(p, (counts.get(p) ?? 0) + 1);
  const shown = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_PEOPLE)
    .map(([p]) => p);
  if (!shown.length) return null;

  const plans = intentions(entries, from, to).filter((i) => i.status === 'recent' || i.status === 'mentioned');
  const strands: Strand[] = shown.map((person) => {
    const mine = tagged.filter((e) => e.tags!.people.includes(person));
    const h = nameHash(person);
    return {
      person,
      petals: 5 + (h % 4),
      shape: ((h >>> 8) % 100) / 100,
      leaves: mine.map((e) => ({
        entryId: e.id,
        day: e.day,
        mood: e.tags!.mood,
        golden: e.tags!.mood >= GOLDEN_MOOD,
        with: e.tags!.people.filter((p) => p !== person && shown.includes(p)),
      })),
      buds: plans
        .filter((i) => mine.some((e) => e.id === i.entryId))
        .map((i) => ({ entryId: i.entryId, day: i.day, text: i.text })),
      firstDay: mine[0].day,
      lastDay: mine[mine.length - 1].day,
    };
  });
  const knots = tagged
    .map((e) => ({ entryId: e.id, day: e.day, people: shown.filter((p) => e.tags!.people.includes(p)) }))
    .filter((k) => k.people.length >= 2);
  return { strands, knots, from: tagged[0].day, to: tagged[tagged.length - 1].day };
}
