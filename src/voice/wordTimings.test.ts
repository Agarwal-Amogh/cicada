import { describe, expect, it } from '@jest/globals';

import { wordAt, wordTimings } from './wordTimings';

const align = (text: string, step = 0.1) => ({
  characters: text.split(''),
  character_start_times_seconds: text.split('').map((_, i) => i * step),
  character_end_times_seconds: text.split('').map((_, i) => (i + 1) * step),
});

describe('wordTimings', () => {
  it('gives each word the time of its first character', () => {
    const text = 'Slept  badly again.';
    const w = wordTimings(text, align(text));
    expect(w.map((x) => text.slice(x.from, x.to))).toEqual(['Slept', 'badly', 'again.']);
    expect(w[1].start).toBeCloseTo(0.7);
  });

  it('still splits words without an alignment, all at zero', () => {
    const w = wordTimings('a b', null);
    expect(w).toHaveLength(2);
    expect(w.every((x) => x.start === 0)).toBe(true);
  });

  it('never lets time go backwards', () => {
    const text = 'one two';
    const a = align(text);
    a.character_start_times_seconds[4] = 0; // a glitch in the alignment
    const w = wordTimings(text, a);
    expect(w[1].start).toBeGreaterThanOrEqual(w[0].start);
  });
});

describe('wordAt', () => {
  const words = [
    { from: 0, to: 1, start: 0 },
    { from: 2, to: 3, start: 1 },
    { from: 4, to: 5, start: 2 },
  ];
  it('finds the word being spoken', () => {
    expect(wordAt(words, 1.5)).toBe(1);
    expect(wordAt(words, 9)).toBe(2);
    expect(wordAt(words, -1)).toBe(-1);
  });
});
