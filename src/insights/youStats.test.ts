import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags } from '@/domain/types';

import { daysKept, moodLine, moodMix, mostDays, wordCount, writingSince } from './youStats';

const entry = (day: string, mood: number | null, body = 'a b c'): EntryWithTags => ({
  id: `${day}-${body}`,
  createdAt: 0,
  day,
  title: null,
  body,
  mood,
  source: 'user',
  tags: null,
});

describe('you stats', () => {
  it('marks which of seven days were kept', () => {
    expect(daysKept([entry('2026-11-23', 3), entry('2026-11-25', 3)], '2026-11-23')).toEqual([
      true, false, true, false, false, false, false,
    ]);
  });

  it('counts words, titles included', () => {
    expect(wordCount([{ title: 'Two words', body: 'and three more' }])).toBe(5);
  });

  it('counts each day once, at its average mood', () => {
    // 23rd: great + okay averages to good; 24th: rough; 30th is outside the range.
    const mix = moodMix([entry('2026-11-23', 5), entry('2026-11-23', 3, 'x'), entry('2026-11-24', 1), entry('2026-11-30', 5)], '2026-11-01', '2026-11-29');
    expect(mix).toEqual([1, 0, 0, 1, 0]);
  });

  it('names the mood most days had, the better one on a tie', () => {
    expect(mostDays([1, 0, 0, 1, 0])).toBe(3);
    expect(mostDays([0, 0, 0, 0, 0])).toBeNull();
  });

  it('only names a mood that clearly leads', () => {
    expect(moodLine([1, 1, 1, 6, 1], 'this month')).toBe('Most days this month felt good.');
    // Great and rough tie: never say "great".
    expect(moodLine([6, 5, 3, 3, 6], 'lately')).toBe('A mixed stretch: 9 good or great days, 11 low or rough.');
  });

  it('finds the first day written', () => {
    expect(writingSince([entry('2026-11-05', 3), entry('2026-10-12', 3)])).toBe('2026-10-12');
    expect(writingSince([])).toBeNull();
  });
});
