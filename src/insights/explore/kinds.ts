// Views for the kinds of writing besides the journal: future-self letters, the
// decision journal and the dream journal. The rules themselves (what counts as
// journal, what is sealed) live in domain/entryKinds.ts.
import { addDays } from '@/domain/dates';
import { kindOf } from '@/domain/entryKinds';
import type { DayKey, Entry, EntryWithTags } from '@/domain/types';

import { excerptOf } from './smallWins';
import { repeatedThemes, type Theme } from './themes';

export { hideSealed, isJournal, isSealed, kindOf } from '@/domain/entryKinds';

// ---------- future-self letters ----------

export type Letter = { entryId: string; writtenOn: DayKey; revealOn: DayKey; sealed: boolean; opensToday: boolean };

/** Every letter with its opening day, soonest first. */
export function letters(entries: Entry[], today: DayKey): Letter[] {
  return entries
    .filter((e) => kindOf(e) === 'letter' && e.revealOn)
    .map((e) => ({ entryId: e.id, writtenOn: e.day, revealOn: e.revealOn!, sealed: e.revealOn! > today, opensToday: e.revealOn === today }))
    .sort((a, b) => a.revealOn.localeCompare(b.revealOn));
}

// ---------- decision journal ----------

/** How long after a decision Cicada suggests looking back at it. */
export const REVIEW_AFTER_DAYS = 30;

export type Decision = {
  entryId: string;
  day: DayKey;
  excerpt: string;
  /** Outcome entries written later, oldest first. */
  outcomes: { entryId: string; day: DayKey; excerpt: string; mood: number | null }[];
  reviewOn: DayKey;
  /** No outcome yet and the review day has come. */
  dueForReview: boolean;
};

/** Decisions, newest first, each with the outcomes recorded against it. */
export function decisions(entries: EntryWithTags[], today: DayKey): Decision[] {
  const outcomes = entries.filter((e) => e.followsUp);
  return entries
    .filter((e) => kindOf(e) === 'decision' && !e.followsUp)
    .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt)
    .map((e) => {
      const mine = outcomes
        .filter((o) => o.followsUp === e.id)
        .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt)
        .map((o) => ({ entryId: o.id, day: o.day, excerpt: excerptOf(o.body), mood: o.tags?.mood ?? null }));
      const reviewOn = addDays(e.day, REVIEW_AFTER_DAYS);
      return { entryId: e.id, day: e.day, excerpt: excerptOf(e.body), outcomes: mine, reviewOn, dueForReview: !mine.length && reviewOn <= today };
    });
}

// ---------- dream journal ----------

export type DreamJournal = {
  dreams: number;
  /** Things that recur across dreams (3+ dreams). No meanings are offered: only what repeats. */
  themes: Theme[];
  /** Feelings tagged in dreams, most common first. */
  feelings: { emotion: string; dreams: number }[];
  people: { person: string; dreams: number }[];
};

export function dreamJournal(entries: EntryWithTags[], from: DayKey, to: DayKey): DreamJournal {
  const dreams = entries.filter((e) => kindOf(e) === 'dream' && e.day >= from && e.day <= to);
  const count = (pick: (e: EntryWithTags) => string[]) => {
    const m = new Map<string, number>();
    for (const d of dreams) for (const v of new Set(pick(d))) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return {
    dreams: dreams.length,
    themes: repeatedThemes(dreams, from, to),
    feelings: count((d) => d.tags?.emotions ?? []).map(([emotion, n]) => ({ emotion, dreams: n })),
    people: count((d) => d.tags?.people ?? []).map(([person, n]) => ({ person, dreams: n })),
  };
}
