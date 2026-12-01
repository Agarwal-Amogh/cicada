import { describe, expect, it } from '@jest/globals';

import { formatScores, scoreItems } from './score';

const t = (mood: number, energy: number, emotions: string[], triggers: string[] = [], people: string[] = []) =>
  ({ mood, energy, emotions, triggers, people });

describe('scoreItems', () => {
  it('scores mood exact and within one', () => {
    const s = scoreItems([t(2, 0, []), t(-1, 0, [])], [t(2, 0, []), t(1, 0, [])]);
    expect(s.mood).toEqual({ exact: 0.5, within1: 0.5 });
    expect(s.n).toBe(2);
  });
  it('computes micro precision, recall and F1, case-insensitive', () => {
    const s = scoreItems([t(0, 0, ['tired', 'sad'])], [t(0, 0, ['Tired', 'angry'])]);
    expect(s.emotions.precision).toBeCloseTo(0.5);
    expect(s.emotions.recall).toBeCloseTo(0.5);
    expect(s.emotions.f1).toBeCloseTo(0.5);
  });
  it('treats nothing-expected and nothing-predicted as perfect', () => {
    expect(scoreItems([t(0, 0, [])], [t(0, 0, [])]).people).toEqual({ precision: 1, recall: 1, f1: 1 });
  });
  it('formats a readable table', () => {
    const out = formatScores('rules dev', scoreItems([t(0, 0, [])], [t(0, 0, [])]));
    expect(out).toContain('rules dev');
    expect(out).toContain('emotions');
  });
});
