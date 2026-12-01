// Rules for the kinds of writing (see EntryKind in types.ts), shared by the
// store, which validates and seals, and by the insights, which filter.
import type { DayKey, Entry, EntryKind, EntryWithTags } from './types';

export const ENTRY_KINDS: EntryKind[] = ['journal', 'dream', 'decision', 'letter'];

export const kindOf = (e: Pick<Entry, 'kind'>): EntryKind => e.kind ?? 'journal';

/** Entries that describe the writer's real days (journal entries and decisions); only these feed patterns. */
export const isJournal = (e: Pick<Entry, 'kind'>): boolean => kindOf(e) === 'journal' || kindOf(e) === 'decision';

/** A letter to the future self that may not be read yet. */
export const isSealed = (e: Pick<Entry, 'kind' | 'revealOn'>, today: DayKey): boolean =>
  kindOf(e) === 'letter' && !!e.revealOn && e.revealOn > today;

/** Blanks sealed letters (text and tags), so no screen, search or insight can read them early. */
export function hideSealed<T extends EntryWithTags>(entries: T[], today: DayKey): T[] {
  return entries.map((e) => (isSealed(e, today) ? { ...e, title: null, body: '', tags: null } : e));
}

const isDay = (v: unknown): v is DayKey => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Validates an entry's kind fields before they are stored. Returns the cleaned fields or throws. */
export function checkKindFields(e: Pick<Entry, 'day' | 'kind' | 'revealOn' | 'followsUp'>): Required<Pick<Entry, 'kind' | 'revealOn' | 'followsUp'>> {
  const kind = kindOf(e);
  if (!ENTRY_KINDS.includes(kind)) throw new Error(`unknown entry kind: ${String(e.kind)}`);
  if (kind === 'letter') {
    if (!isDay(e.revealOn) || e.revealOn <= e.day) throw new Error('a letter needs an opening day after the day it was written');
    if (e.followsUp) throw new Error('a letter cannot follow up an entry');
    return { kind, revealOn: e.revealOn, followsUp: null };
  }
  if (e.revealOn != null) throw new Error('only letters have an opening day');
  if (e.followsUp != null && (kind !== 'decision' || typeof e.followsUp !== 'string' || !e.followsUp)) {
    throw new Error('only a decision outcome can follow up an entry');
  }
  return { kind, revealOn: null, followsUp: e.followsUp ?? null };
}
