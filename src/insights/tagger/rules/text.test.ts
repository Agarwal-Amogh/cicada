import { describe, expect, it } from '@jest/globals';

import { findPhrases, normalise } from './text';

describe('normalise', () => {
  it('lower-cases, drops apostrophes, and marks sentence and clause ends with |', () => {
    expect(normalise("Couldn't sleep. SO tired!!")).toEqual(['couldnt', 'sleep', '|', 'so', 'tired']);
    expect(normalise('Fine... really, fine.')).toEqual(['fine', '|', 'really', '|', 'fine']);
  });
  it('unifies Hinglish spellings', () => {
    expect(normalise('bohot thk gya, nhi pata')).toEqual(['bahut', 'thak', 'gaya', '|', 'nahi', 'pata']);
  });
  it('keeps digits and handles empty or emoji-only text', () => {
    expect(normalise('till 2 am')).toEqual(['till', '2', 'am']);
    expect(normalise('')).toEqual([]);
    expect(normalise('   😀🎉  ')).toEqual([]);
  });
});

describe('findPhrases', () => {
  const phrases = new Map([
    ['thak', 'tired'],
    ['bahut thak', 'exhausted'],
    ['late night', 'late night'],
  ]);
  it('finds single and multi-word phrases with positions', () => {
    expect(findPhrases(normalise('late night again'), phrases)).toEqual([{ value: 'late night', start: 0, end: 2 }]);
  });
  it('prefers the longest match and drops overlaps', () => {
    expect(findPhrases(normalise('aaj bahut thak gaya'), phrases)).toEqual([{ value: 'exhausted', start: 1, end: 3 }]);
  });
  it('never matches across a sentence end', () => {
    expect(findPhrases(normalise('it was late. night came'), phrases)).toEqual([]);
  });
  it('matches whole words only', () => {
    expect(findPhrases(normalise('thakaan'), phrases)).toEqual([]);
  });
});
