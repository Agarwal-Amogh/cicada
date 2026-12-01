import { describe, expect, it } from '@jest/globals';

import type { Correction, Tags } from '@/domain/types';
import { applyKeywords, learnKeywords } from './keywords';

const tags = (emotions: string[], triggers: string[] = []): Tags => ({ mood: 0, energy: 0, emotions, triggers, people: [], tagger: 'rules' });
const fix = (entryId: string, add: string[]): Correction => ({
  entryId, createdAt: 0, before: tags([]), after: { ...tags(add), tagger: 'user' }, evidence: [],
});

describe('learnKeywords', () => {
  const texts = new Map([
    ['a', 'interview tomorrow at the bank'],
    ['b', 'another interview, HR round'],
    ['c', 'interview went long'],
    ['d', 'interview prep all day'],
    ['e', 'bank was closed'],
  ]);

  it('learns "interview -> anxious" after the user added anxious to 3+ of the entries with that word', () => {
    const rules = learnKeywords([fix('a', ['anxious']), fix('b', ['anxious']), fix('c', ['anxious']), fix('d', [])], texts);
    expect(rules).toContainEqual({ word: 'interview', kind: 'emotion', tag: 'anxious', votes: 3, of: 4 });
  });

  it('needs the tag in at least two thirds of the corrected entries with the word', () => {
    const rules = learnKeywords([fix('a', ['anxious']), fix('b', ['anxious']), fix('c', ['anxious']), fix('d', []), fix('e', [])], texts);
    expect(rules.find((r) => r.word === 'interview')).toBeDefined(); // 3 of 4
    const weak = learnKeywords([fix('a', ['anxious']), fix('b', ['anxious']), fix('c', ['anxious']), fix('d', []), fix('a', [])], new Map([...texts, ['a', 'interview'], ['d', 'interview'], ['b', 'interview'], ['c', 'interview']]));
    expect(weak.some((r) => r.word === 'interview' && r.votes / r.of < 2 / 3)).toBe(false);
  });

  it('needs at least 3 entries', () => {
    expect(learnKeywords([fix('a', ['anxious']), fix('b', ['anxious'])], texts)).toEqual([]);
  });

  it('learns triggers too', () => {
    const rules = learnKeywords(['a', 'b', 'c'].map((id) => ({ ...fix(id, []), after: { ...tags([], ['placements']), tagger: 'user' } })), texts);
    expect(rules).toContainEqual(expect.objectContaining({ word: 'interview', kind: 'trigger', tag: 'placements' }));
  });
});

describe('applyKeywords', () => {
  const rules = [{ word: 'interview', kind: 'emotion' as const, tag: 'anxious', votes: 3, of: 3 }];
  it('adds the learned tag when the word is in the entry', () => {
    expect(applyKeywords(rules, 'Interview kal hai', tags(['tired'])).emotions).toEqual(['tired', 'anxious']);
  });
  it('leaves other entries and already-present tags alone', () => {
    const t = tags(['anxious']);
    expect(applyKeywords(rules, 'interview', t)).toEqual(t);
    expect(applyKeywords(rules, 'ran with Kabir', tags([])).emotions).toEqual([]);
  });
});
