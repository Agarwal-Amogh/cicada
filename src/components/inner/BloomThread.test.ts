import { describe, expect, it, jest } from '@jest/globals';

import { solve } from './BloomThread';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('solve', () => {
  it('finds pulls so overlapping bells still hit every knot exactly', () => {
    const s = 62;
    const bell = (a: number, b: number) => Math.exp(-((a - b) ** 2) / (2 * s * s));
    const ys = [200, 300];
    const want = [-60, 60];
    const pull = solve(ys.map((a) => ys.map((b) => bell(a, b))), want);
    for (const [j, y] of ys.entries()) expect(ys.reduce((a, k, i) => a + pull[i] * bell(y, k), 0)).toBeCloseTo(want[j], 6);
  });
  it('handles no knots', () => {
    expect(solve([], [])).toEqual([]);
  });
});
