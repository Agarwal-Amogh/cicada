import { describe, expect, it } from '@jest/globals';

import { hoursMinutes, hoursMinutesShort, offUsual, usualSignals } from './dayStats';
import type { DaySignals } from './types';

const day = (sleep: number | null, steps: number | null): DaySignals => ({
  day: '2026-11-01',
  sleepMinutes: sleep,
  sleepSource: null,
  bedAt: null,
  wakeAt: null,
  steps,
  restingHeartRate: null,
  hrv: null,
  screenMinutes: null,
  lateScreenMinutes: null,
  socialMinutes: null,
  unlocks: null,
  source: 'seed',
});

describe('usualSignals', () => {
  it('averages only the days that have each signal', () => {
    const u = usualSignals([day(420, 5000), day(null, 7000), day(360, null)]);
    expect(u.sleepMinutes).toBe(390);
    expect(u.steps).toBe(6000);
    expect(u.restingHeartRate).toBeNull();
  });
});

describe('formatting', () => {
  it('writes hours and minutes', () => {
    expect(hoursMinutes(340)).toBe('5 h 40 m');
    expect(hoursMinutes(65)).toBe('1 h 05 m');
    expect(hoursMinutesShort(340)).toBe('5h 40m');
  });

  it('flags a value more than 15% from the usual', () => {
    expect(offUsual(340, 430)).toBe(true);
    expect(offUsual(420, 430)).toBe(false);
    expect(offUsual(420, null)).toBe(false);
  });
});
