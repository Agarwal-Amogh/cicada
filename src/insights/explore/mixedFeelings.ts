// Emotional contradictions: entries that hold a good and a hard feeling at the
// same time ("hopeful but anxious about placements"). Mixed feelings are normal;
// the point is to notice which situations keep bringing them.
import type { DayKey, EntryWithTags } from '@/domain/types';

import { EMOTIONS } from '../tagger/vocabulary';
import { isJournal } from './kinds';
import { HARD } from './recovery';

const POSITIVE = new Set(EMOTIONS.filter((e) => e.mood > 0).map((e) => e.word));
const HARD_SET = new Set(HARD);
const MIN_TIMES = 2;

export type MixedFeeling = {
  /** What the entries were about: a trigger, a person, or nothing named. */
  about: { kind: 'trigger' | 'person'; value: string } | null;
  good: string;
  hard: string;
  /** Entries holding both, oldest first. */
  entryIds: string[];
  days: DayKey[];
};
export type MixedFeelings = { mixedEntries: number; taggedEntries: number; recurring: MixedFeeling[] };

/** The good/hard pairs in one entry's emotions. */
export function mixedPairs(emotions: string[]): [string, string][] {
  const good = emotions.filter((m) => POSITIVE.has(m));
  const hard = emotions.filter((m) => HARD_SET.has(m));
  return good.flatMap((g) => hard.map((h): [string, string] => [g, h]));
}

export function mixedFeelings(entries: EntryWithTags[], from: DayKey, to: DayKey): MixedFeelings {
  const tagged = entries
    .filter((e) => isJournal(e) && e.tags && e.day >= from && e.day <= to)
    .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt);
  const groups = new Map<string, MixedFeeling>();
  let mixedEntries = 0;
  for (const e of tagged) {
    const pairs = mixedPairs(e.tags!.emotions);
    if (!pairs.length) continue;
    mixedEntries++;
    const abouts: MixedFeeling['about'][] = [
      ...e.tags!.triggers.map((value) => ({ kind: 'trigger' as const, value })),
      ...e.tags!.people.map((value) => ({ kind: 'person' as const, value })),
    ];
    for (const [good, hard] of pairs) {
      for (const about of abouts.length ? abouts : [null]) {
        const key = `${about ? `${about.kind}:${about.value}` : '-'}|${good}|${hard}`;
        const g = groups.get(key) ?? { about, good, hard, entryIds: [], days: [] };
        g.entryIds.push(e.id);
        if (!g.days.includes(e.day)) g.days.push(e.day);
        groups.set(key, g);
      }
    }
  }
  const recurring = [...groups.values()]
    .filter((g) => g.entryIds.length >= MIN_TIMES)
    .sort((a, b) => b.entryIds.length - a.entryIds.length || Number(!!b.about) - Number(!!a.about));
  return { mixedEntries, taggedEntries: tagged.length, recurring };
}
