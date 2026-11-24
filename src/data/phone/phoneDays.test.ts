import { describe, expect, it } from '@jest/globals';

import { startOfDay } from '@/domain/dates';

import { appMinutes, estimateSleep, minutesWithin, phoneDay, screenSpans, type UsageEvent } from './phoneDays';

const DAY = '2026-11-22';
const MIN = 60_000;
// A moment on DAY: at(-1, 23, 30) is 11:30 PM the evening before.
const at = (dayOffset: number, h: number, m = 0) =>
  startOfDay(DAY).getTime() + dayOffset * 24 * 60 * MIN + (h * 60 + m) * MIN;
const on = (t: number): UsageEvent => ({ t, kind: 'on' });
const off = (t: number): UsageEvent => ({ t, kind: 'off' });

// Evening use, a scroll until 1:40 AM, two notification glances in the night,
// up at 7:10 AM, a morning on the phone.
const night: UsageEvent[] = [
  on(at(-1, 21, 0)), off(at(-1, 22, 15)),
  on(at(-1, 23, 20)), off(at(0, 1, 40)),
  on(at(0, 3, 12)), off(at(0, 3, 12) + 20_000),
  on(at(0, 5, 2)), off(at(0, 5, 2) + 45_000),
  on(at(0, 7, 10)), off(at(0, 8, 0)),
  { t: at(0, 7, 11), kind: 'unlock' },
  { t: at(0, 12, 0), kind: 'unlock' },
  on(at(0, 12, 0)), off(at(0, 12, 30)),
  { t: at(0, 12, 5), kind: 'resume', pkg: 'com.instagram.android' },
  { t: at(0, 12, 25), kind: 'pause', pkg: 'com.instagram.android' },
  { t: at(0, 12, 25), kind: 'resume', pkg: 'com.android.chrome' },
  { t: at(0, 12, 30), kind: 'pause', pkg: 'com.android.chrome' },
];

describe('screen spans', () => {
  it('pairs on and off events', () => {
    expect(screenSpans([on(10), off(20), on(30), off(45)], 0, 100)).toEqual([
      { start: 10, end: 20 },
      { start: 30, end: 45 },
    ]);
  });

  it('closes a span left open at the end, and opens one that started before', () => {
    expect(screenSpans([off(20), on(30)], 0, 100)).toEqual([
      { start: 0, end: 20 },
      { start: 30, end: 100 },
    ]);
  });

  it('counts minutes inside a window only', () => {
    expect(minutesWithin([{ start: 0, end: 30 * MIN }], 10 * MIN, 60 * MIN)).toBe(20);
  });
});

describe('sleep estimate', () => {
  it('finds the night between the last scroll and getting up, ignoring glances', () => {
    const sleep = estimateSleep(screenSpans(night, at(-1, 18), at(0, 14)), DAY)!;
    expect(new Date(sleep.bedAt).getHours()).toBe(1);
    expect(new Date(sleep.bedAt).getMinutes()).toBe(40);
    expect(new Date(sleep.wakeAt).getHours()).toBe(7);
    expect(sleep.minutes).toBe(5 * 60 + 30);
  });

  it('claims nothing when the phone was idle all evening', () => {
    expect(estimateSleep(screenSpans([on(at(0, 9)), off(at(0, 9, 30))], at(-1, 18), at(0, 14)), DAY)).toBeNull();
  });

  it('claims nothing when the phone was used all night', () => {
    const busy: UsageEvent[] = [];
    for (let h = 21; h < 36; h += 2) busy.push(on(at(-1, h)), off(at(-1, h, 105)));
    expect(estimateSleep(screenSpans(busy, at(-1, 18), at(0, 14)), DAY)).toBeNull();
  });
});

describe('one day from the phone', () => {
  const now = at(0, 23, 59);

  it('builds the row: sleep, late use, screen time, unlocks, social apps', () => {
    const row = phoneDay(DAY, night, null, now);
    expect(row).toMatchObject({
      day: DAY,
      sleepMinutes: 330,
      sleepSource: 'phone-estimate',
      lateScreenMinutes: 100,
      unlocks: 2,
      socialMinutes: 20,
      steps: null,
      source: 'device',
    });
    // 00:00-01:40, two glances (about a minute), 07:10-08:00, 12:00-12:30.
    expect(row.screenMinutes).toBeGreaterThanOrEqual(180);
    expect(row.screenMinutes).toBeLessThanOrEqual(182);
  });

  it('prefers a watch’s sleep and takes steps from Health Connect', () => {
    const row = phoneDay(DAY, night, {
      steps: 8400,
      sleepMinutes: 360,
      bedAt: at(0, 1, 30),
      wakeAt: at(0, 7, 30),
      restingHeartRate: 62,
    }, now);
    expect(row).toMatchObject({ steps: 8400, sleepMinutes: 360, sleepSource: 'watch', restingHeartRate: 62 });
    expect(row.lateScreenMinutes).toBe(90);
  });

  it('only counts today up to now', () => {
    const row = phoneDay(DAY, night, null, at(0, 7, 30));
    expect(row.unlocks).toBe(1);
    expect(row.screenMinutes).toBeLessThan(130);
  });

  it('adds up only the listed apps', () => {
    expect(appMinutes(night, new Set(['com.android.chrome']), at(0, 0), at(1, 0))).toBe(5);
  });
});
