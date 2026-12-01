import { describe, expect, it } from '@jest/globals';

import { feelings, roundAway } from './feelings';

describe('feelings', () => {
  it('finds emotions and triggers', () => {
    const f = feelings('Two deadlines on Friday and I am so anxious.');
    expect(f.emotions).toEqual(['anxious']);
    expect(f.triggers).toEqual(['deadline']);
    expect(f.mood).toBe(-2); // -1 × 1.5 → -1.5 → -2
  });

  it('handles Hinglish', () => {
    const f = feelings('aaj bohot thak gaya, exam ki tension hai');
    expect(f.emotions.sort()).toEqual(['anxious', 'exhausted']);
    expect(f.triggers).toEqual(['exam']);
    expect(f.energy).toBeLessThan(0);
  });

  it('negation before cancels and flips mood (English)', () => {
    const f = feelings('I was not happy today');
    expect(f.emotions).toEqual([]);
    expect(f.mood).toBe(-1); // 1.5 × -0.5 = -0.75 → -1
  });

  it('Hinglish negation after cancels (Review Focus 3)', () => {
    expect(feelings('khush nahi hoon').emotions).toEqual([]);
    expect(feelings('tension nahi hai, sab theek').emotions).toEqual([]);
  });

  it('drops negated triggers', () => {
    expect(feelings('no deadline today, felt light').triggers).toEqual([]);
  });

  it('is neutral when nothing matches', () => {
    expect(feelings('Went to the market.')).toEqual({ mood: 0, energy: 0, emotions: [], triggers: [] });
  });

  it('caps lists at 5 and dedupes', () => {
    const f = feelings('sad sad upset angry tired bored lonely guilty anxious');
    expect(f.emotions.length).toBeLessThanOrEqual(5);
    expect(new Set(f.emotions).size).toBe(f.emotions.length);
    expect(f.mood).toBe(-2);
  });
});

describe('roundAway', () => {
  it('rounds halves away from zero', () => {
    expect(roundAway(0.5)).toBe(1);
    expect(roundAway(-0.5)).toBe(-1);
    expect(roundAway(0.4)).toBe(0);
    expect(Object.is(roundAway(-0.2), -0)).toBe(false);
  });
});
