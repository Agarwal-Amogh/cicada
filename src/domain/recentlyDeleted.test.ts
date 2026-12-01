import { describe, expect, it } from '@jest/globals';

import { daysLeft, KEEP_DAYS, purgeCutoff } from './recentlyDeleted';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 1, 12, 0).getTime();

describe('Recently Deleted', () => {
  it('keeps entries for 30 days', () => {
    expect(KEEP_DAYS).toBe(30);
    expect(daysLeft(NOW, NOW)).toBe(30);
    expect(daysLeft(NOW - 1 * DAY, NOW)).toBe(29);
    expect(daysLeft(NOW - 29.5 * DAY, NOW)).toBe(1);
  });

  it('never shows negative days', () => {
    expect(daysLeft(NOW - 45 * DAY, NOW)).toBe(0);
  });

  it('purges only entries deleted more than 30 days ago', () => {
    const cutoff = purgeCutoff(NOW);
    expect(NOW - 31 * DAY < cutoff).toBe(true);
    expect(NOW - 29 * DAY < cutoff).toBe(false);
  });
});
