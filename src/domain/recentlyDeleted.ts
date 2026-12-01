// Recently Deleted, like Apple's: a deleted entry waits here for 30 days,
// then goes for good. Restoring brings it back into the journal and patterns.

export const KEEP_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

/** Whole days left before a deleted entry is removed for good (never below 0). */
export function daysLeft(deletedAt: number, now: number): number {
  return Math.max(0, KEEP_DAYS - Math.floor((now - deletedAt) / DAY));
}

/** Entries deleted before this moment are past their 30 days. */
export function purgeCutoff(now: number): number {
  return now - KEEP_DAYS * DAY;
}
