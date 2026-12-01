import { describe, expect, it } from '@jest/globals';

import { buildIndex, similar, terms } from './similarity';

describe('terms', () => {
  it('keeps meaningful words, unifies Hinglish spellings, drops filler and numbers', () => {
    expect(terms('Bohot tension hai, the viva is at 9 tomorrow!')).toEqual(['bahut', 'tension', 'viva', 'tomorrow']);
  });
});

describe('similar', () => {
  const docs = [
    { id: 'viva', text: 'viva parso hai, bahut tension' },
    { id: 'run', text: 'ran with Kabir before class, felt fresh' },
    { id: 'tension1', text: 'money tension again' },
    { id: 'tension2', text: 'ghar pe tension' },
    { id: 'tension3', text: 'tension at work' },
  ];
  const index = buildIndex(docs);

  it('ranks the most similar entry first', () => {
    expect(similar(index, 'kal viva hai, tension')[0].id).toBe('viva');
  });

  it('counts rare words more than common ones', () => {
    // "tension" is in 4 of 5 entries, "viva" in 1: an entry sharing "viva" beats one sharing only "tension".
    const r = similar(index, 'viva and tension');
    expect(r[0].id).toBe('viva');
    expect(r[0].score).toBeGreaterThan(r[1].score);
  });

  it('matches Hinglish spelling variants', () => {
    expect(similar(index, 'bohot tension, viva')[0].id).toBe('viva');
  });

  it('returns nothing for filler-only text, an empty journal, or below the minimum score', () => {
    expect(similar(index, 'the and hai ki')).toEqual([]);
    expect(similar(buildIndex([]), 'viva')).toEqual([]);
    expect(similar(index, 'kabir', 5, 0.99)).toEqual([]);
  });

  it('returns at most k results with scores between 0 and 1', () => {
    const r = similar(index, 'tension', 2);
    expect(r).toHaveLength(2);
    for (const x of r) {
      expect(x.score).toBeGreaterThan(0);
      expect(x.score).toBeLessThanOrEqual(1);
    }
  });
});
