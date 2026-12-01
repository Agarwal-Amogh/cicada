import { describe, expect, it } from '@jest/globals';

import { entryMood, estimateCardHeight, journalColumns } from './journalColumns';

const e = (id: string, body: string) => ({ id, body });

describe('journalColumns', () => {
  it('puts the two newest side by side, left then right', () => {
    const [left, right] = journalColumns([e('a', 'One'), e('b', 'Two'), e('c', 'Three')]);
    expect(left[0].id).toBe('a');
    expect(right[0].id).toBe('b');
  });

  it('sends the next card to the shorter column', () => {
    const long = 'x'.repeat(200);
    const [left, right] = journalColumns([e('a', long), e('b', 'short'), e('c', 'short'), e('d', 'short')]);
    // One long card (208) balances two short ones (108 each); the fourth goes back left.
    expect(left.map((x) => x.id)).toEqual(['a', 'd']);
    expect(right.map((x) => x.id)).toEqual(['b', 'c']);
  });

  it('keeps every entry exactly once', () => {
    const all = Array.from({ length: 9 }, (_, i) => e(String(i), 'y'.repeat(i * 13)));
    const [left, right] = journalColumns(all);
    expect([...left, ...right].map((x) => x.id).sort()).toEqual(all.map((x) => x.id).sort());
  });

  it('caps a card at six lines of text', () => {
    expect(estimateCardHeight(e('a', 'z'.repeat(5000)))).toBe(estimateCardHeight(e('b', 'z'.repeat(108))));
  });
});

describe('entryMood', () => {
  it('prefers the tags, then the one-tap mood, else null', () => {
    const tags = { mood: -1, energy: 0, emotions: [], triggers: [], people: [], tagger: 'rules' };
    expect(entryMood({ tags, mood: 5 })).toBe(-1);
    expect(entryMood({ tags: null, mood: 5 })).toBe(2);
    expect(entryMood({ tags: null, mood: null })).toBeNull();
  });
});
