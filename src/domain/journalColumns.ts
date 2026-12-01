import type { EntryWithTags } from './types';

/** Lines a home card shows at most before it cuts the text. */
export const CARD_MAX_LINES = 6;
/** About how many characters fit on one line of a half-width card. */
const CHARS_PER_LINE = 18;
/** A card's height without its text: padding, the date row and the gap above the words. */
const CARD_CHROME = 88;
const LINE_HEIGHT = 20;

/** Roughly how tall an entry's home card will be, so columns can be balanced before layout. */
export function estimateCardHeight(entry: Pick<EntryWithTags, 'body'>): number {
  const lines = Math.min(CARD_MAX_LINES, Math.max(1, Math.ceil(entry.body.trim().length / CHARS_PER_LINE)));
  return CARD_CHROME + lines * LINE_HEIGHT;
}

/**
 * Home's two columns (Decision 0014, the "kept" look). Entries arrive newest
 * first; each goes to the shorter column, so the newest stay at the top and
 * the order reads across, left then right.
 */
export function journalColumns<T extends Pick<EntryWithTags, 'body'>>(entries: T[]): [T[], T[]] {
  const cols: [T[], T[]] = [[], []];
  const heights = [0, 0];
  for (const e of entries) {
    const c = heights[0] <= heights[1] ? 0 : 1;
    cols[c].push(e);
    heights[c] += estimateCardHeight(e);
  }
  return cols;
}

/** An entry's mood on the tag scale (-2..2): its tags, else the one-tap mood. Null if neither. */
export function entryMood(entry: Pick<EntryWithTags, 'tags' | 'mood'>): number | null {
  if (entry.tags) return entry.tags.mood;
  return entry.mood !== null ? entry.mood - 3 : null;
}
