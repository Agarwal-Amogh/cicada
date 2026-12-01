// Small wins: entries where the writer felt proud, relieved, confident or
// grateful, gathered so achievements that are easy to skim past stay visible.
import type { DayKey, EntryWithTags } from '@/domain/types';

const WIN_FEELINGS = ['proud', 'relieved', 'confident', 'grateful'];
const EXCERPT = 120;

export type SmallWin = {
  entryId: string;
  day: DayKey;
  /** The win feelings in that entry, in the order they were tagged. */
  feelings: string[];
  about: string[];
  with: string[];
  excerpt: string;
};

/** A short excerpt of an entry, cut at a word. */
export function excerptOf(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= EXCERPT) return flat;
  const cut = flat.slice(0, EXCERPT);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : EXCERPT)}…`;
}

/** Wins between `from` and `to`, newest first. */
export function smallWins(entries: EntryWithTags[], from: DayKey, to: DayKey): SmallWin[] {
  return entries
    .filter((e) => e.day >= from && e.day <= to && e.tags?.emotions.some((m) => WIN_FEELINGS.includes(m)))
    .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt)
    .map((e) => ({
      entryId: e.id,
      day: e.day,
      feelings: e.tags!.emotions.filter((m) => WIN_FEELINGS.includes(m)),
      about: e.tags!.triggers,
      with: e.tags!.people,
      excerpt: excerptOf(e.body),
    }));
}
