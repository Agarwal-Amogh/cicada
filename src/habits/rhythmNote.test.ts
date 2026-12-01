import { describe, expect, it } from '@jest/globals';

import { habitMonth } from './habitMonth';
import { rhythmNote } from './rhythmNote';

const d = (n: number) => `2026-11-${String(n).padStart(2, '0')}`;
const walk = { id: 'w', name: 'Walk', createdDay: d(1), sort: 0 };
const read = { id: 'r', name: 'Read', createdDay: d(1), sort: 1 };

describe('rhythmNote', () => {
  it('names the habit whose days felt clearly different', () => {
    const checks = [1, 2, 3, 4].map((n) => ({ habitId: 'w', day: d(n) }));
    const rows = habitMonth(d(1), [walk], checks, d(8));
    const moods = new Map([1, 2, 3, 4].map((n) => [d(n), 1] as [string, number]).concat([5, 6, 7, 8].map((n) => [d(n), -1])));
    expect(rhythmNote(rows, moods)).toBe('On days you did Walk, your entries were brighter.');
  });
  it('falls back to the steadiest habit when no habit stands out', () => {
    const checks = [...[1, 2, 3, 4, 5].map((n) => ({ habitId: 'r', day: d(n) })), { habitId: 'w', day: d(1) }];
    const rows = habitMonth(d(1), [walk, read], checks, d(5));
    expect(rhythmNote(rows, new Map())).toBe('Your steadiest habit was Read: 5 of 5 days.');
  });
  it('says nothing without habits, or before there is anything true to say', () => {
    expect(rhythmNote([], new Map())).toBeNull();
    expect(rhythmNote(habitMonth(d(1), [walk], [], d(1)), new Map())).toBeNull();
  });
});
