import { describe, expect, it } from '@jest/globals';

import { clock, closer, hours, likely, ratio, strength } from './words';

describe('Mind map words', () => {
  it('names a link by its strength, either direction', () => {
    expect(strength(0.72)).toBe('strong');
    expect(strength(-0.41)).toBe('clear');
    expect(strength(0.15)).toBe('small');
  });

  it('says a likely range in words', () => {
    expect(likely('mood', -0.01, 1.11)).toBe('likely okay to good');
    expect(likely('energy', 0.82, 2)).toBe('likely high to very high');
    expect(likely('stress', -1.2, -0.6)).toBe('likely low');
  });

  it('turns shares into plain ratios', () => {
    expect(ratio(0.24)).toBe('1 in 4');
    expect(ratio(0.33)).toBe('1 in 3');
    expect(ratio(0.77)).toBe('3 in 4');
    expect(ratio(0.5)).toBe('about half');
    expect(ratio(0.97)).toBe('almost always');
  });

  it('measures the model against the better guess', () => {
    expect(closer(0.45, 0.88, 0.76)).toBe(41);
    expect(closer(0.41, 0.5, 0.47)).toBe(13);
  });

  it('formats times and lengths', () => {
    expect(clock(7 * 60)).toBe('07:00');
    expect(clock(24 * 60 + 30)).toBe('00:30');
    expect(hours(480)).toBe('8 h');
    expect(hours(90)).toBe('1 h 30 min');
  });
});
