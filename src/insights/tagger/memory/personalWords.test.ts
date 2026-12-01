import { describe, expect, it } from '@jest/globals';

import type { Correction, Tags } from '@/domain/types';
import { feelings } from '../rules/feelings';
import { learnPersonalWords } from './personalWords';

const tags = (emotions: string[], triggers: string[] = []): Tags => ({ mood: 0, energy: 0, emotions, triggers, people: [], tagger: 'rules' });
const fix = (from: string[], to: string[], evidence: { tag: string; words: string }[], fromT: string[] = [], toT: string[] = []): Correction => ({
  entryId: 'e', createdAt: 0, before: tags(from, fromT), after: { ...tags(to, toT), tagger: 'user' }, evidence,
});
const tension = { tag: 'anxious', words: 'tension' };

describe('learnPersonalWords', () => {
  it('learns a word meaning after the same correction 3 times', () => {
    const rules = learnPersonalWords([1, 2, 3].map(() => fix(['anxious'], ['stressed'], [tension])));
    expect(rules.get('emotion:tension')).toEqual({ kind: 'emotion', phrase: 'tension', target: 'stressed', votes: 3, of: 3 });
  });

  it('needs at least 3 matching corrections', () => {
    expect(learnPersonalWords([1, 2].map(() => fix(['anxious'], ['stressed'], [tension]))).size).toBe(0);
  });

  it('needs the same answer at least two thirds of the time', () => {
    const mixed = [
      ...[1, 2, 3].map(() => fix(['anxious'], ['stressed'], [tension])),
      ...[1, 2].map(() => fix(['anxious'], ['sad'], [tension])),
    ];
    expect(learnPersonalWords(mixed).get('emotion:tension')).toBeUndefined();
  });

  it('learns to ignore a word when the user keeps removing its tag without a replacement', () => {
    const rules = learnPersonalWords([1, 2, 3].map(() => fix(['anxious'], [], [tension])));
    expect(rules.get('emotion:tension')).toMatchObject({ target: null, votes: 3 });
  });

  it('learns triggers too', () => {
    const office = { tag: 'work', words: 'office' };
    const rules = learnPersonalWords([1, 2, 3].map(() => fix([], [], [office], ['work'], ['commute'])));
    expect(rules.get('trigger:office')).toMatchObject({ kind: 'trigger', target: 'commute' });
  });
});

describe('feelings with personal words', () => {
  const rules = learnPersonalWords([1, 2, 3].map(() => fix(['anxious'], ['stressed'], [tension])));
  it("uses the user's meaning of a word", () => {
    expect(feelings('bahut tension hai', [], rules).emotions).toEqual(['stressed']);
  });
  it('still respects negation', () => {
    expect(feelings('tension nahi hai', [], rules).emotions).toEqual([]);
  });
  it('leaves other words alone', () => {
    expect(feelings('so nervous', [], rules).emotions).toEqual(['anxious']);
  });
  it('drops a word the user taught it to ignore', () => {
    const ignore = learnPersonalWords([1, 2, 3].map(() => fix(['anxious'], [], [tension])));
    expect(feelings('tension', [], ignore).emotions).toEqual([]);
  });
});
