import { describe, expect, it } from '@jest/globals';

import { weigh } from './decide';

describe('Decision lab', () => {
  const criteria = [
    { name: 'Time for study', weight: 2 },
    { name: 'Creative interest', weight: 1 },
  ];

  it('weights scores by what matters', () => {
    const [a, b] = weigh({ criteria, options: [{ name: 'A', scores: [8, 5] }, { name: 'B', scores: [5, 8] }] });
    expect(a.low).toBeCloseTo(7);
    expect(a.high).toBeCloseTo(7);
    expect(b.low).toBeCloseTo(6);
  });

  it('turns an unknown score into a range', () => {
    const [, b] = weigh({ criteria, options: [{ name: 'A', scores: [8, 5] }, { name: 'B', scores: [5, null] }] });
    expect(b.low).toBeCloseTo(10 / 3);
    expect(b.high).toBeCloseTo(20 / 3);
  });

  it('names an option beaten on every known score', () => {
    const [a, b] = weigh({ criteria, options: [{ name: 'A', scores: [8, 6] }, { name: 'B', scores: [5, 6] }] });
    expect(a.beatenBy).toBeNull();
    expect(b.beatenBy).toBe('A');
  });

  it('says nothing when a score is unknown or the options trade off', () => {
    const r = weigh({ criteria, options: [{ name: 'A', scores: [8, null] }, { name: 'B', scores: [5, 6] }] });
    expect(r.every((x) => x.beatenBy === null)).toBe(true);
  });

  it('needs two options and something that matters', () => {
    expect(weigh({ criteria: [{ name: 'x', weight: 0 }], options: [{ name: 'A', scores: [1] }, { name: 'B', scores: [2] }] })).toEqual([]);
    expect(weigh({ criteria, options: [{ name: 'A', scores: [1, 2] }] })).toEqual([]);
  });
});
