import { describe, expect, it } from '@jest/globals';

import { addDays } from '@/domain/dates';
import type { DaySignals, EntryWithTags, Tags } from '@/domain/types';
import { weeklyReport } from './weeklyReport';

// Today is Wednesday 2026-12-02, so the report covers Mon 2026-11-23 .. Sun 2026-11-29 (last full week).
const TODAY = '2026-12-02';
const MON = '2026-11-23';

const tags = (mood: number, emotions: string[], extra: Partial<Tags> = {}): Tags => ({
  mood, energy: 0, emotions, triggers: [], people: [], tagger: 'rules', ...extra,
});
const entry = (day: string, t: Tags | null, body = 'x', mood: number | null = null): EntryWithTags => ({
  id: `e-${day}-${body}`, createdAt: 0, day, title: null, body, mood, source: 'user', tags: t,
});

describe('weeklyReport', () => {
  it('covers the last full week, Monday to Sunday', () => {
    const r = weeklyReport([], [], TODAY);
    expect(r.from).toBe(MON);
    expect(r.to).toBe('2026-11-29');
  });

  it('gives a 7-point mood line with gaps for days with no entry (never zero-filled)', () => {
    const r = weeklyReport(
      [entry(MON, tags(1, ['calm'])), entry(addDays(MON, 2), tags(-2, ['stressed'])), entry(addDays(MON, 2), tags(0, []), 'y')],
      [],
      TODAY,
    );
    expect(r.moodLine.map((d) => d.weekday)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(r.moodLine.map((d) => d.mood)).toEqual([1, null, -1, null, null, null, null]);
    expect(r.daysWritten).toBe(2);
    expect(r.entries).toBe(3);
  });

  it('ignores entries outside the week', () => {
    const r = weeklyReport([entry(addDays(MON, -1), tags(2, ['happy'])), entry(addDays(MON, 7), tags(2, ['happy']))], [], TODAY);
    expect(r.daysWritten).toBe(0);
    expect(r.emotions).toEqual([]);
  });

  it('counts recurring emotions by days, out of the days written, top 5', () => {
    const es = [
      entry(MON, tags(-1, ['stressed', 'tired'])),
      entry(addDays(MON, 1), tags(-1, ['stressed'])),
      entry(addDays(MON, 2), tags(1, ['calm'])),
      entry(addDays(MON, 3), tags(1, ['calm', 'happy'])),
      entry(addDays(MON, 4), tags(2, ['calm', 'happy', 'proud', 'excited', 'grateful'])),
    ];
    const r = weeklyReport(es, [], TODAY);
    expect(r.emotions).toHaveLength(5);
    expect(r.emotions[0]).toEqual({ emotion: 'calm', days: 3, of: 5 });
    expect(r.emotions[1]).toEqual({ emotion: 'happy', days: 2, of: 5 });
    expect(r.emotions[2]).toEqual({ emotion: 'stressed', days: 2, of: 5 });
  });

  it('reports a mood trend only with 2+ written days in each half and a clear change', () => {
    const rough = [entry(MON, tags(-2, [])), entry(addDays(MON, 1), tags(-1, []))];
    const bright = [entry(addDays(MON, 5), tags(1, [])), entry(addDays(MON, 6), tags(2, []))];
    const r = weeklyReport([...rough, ...bright], [], TODAY);
    expect(r.trend).toEqual({ direction: 'brighter', firstHalf: -1.5, secondHalf: 1.5, firstDays: 2, secondDays: 2 });
    expect(weeklyReport([...rough, bright[0]], [], TODAY).trend).toBeNull(); // only 1 day in the second half
    expect(weeklyReport([entry(MON, tags(0, [])), entry(addDays(MON, 1), tags(0, [])), ...bright.map((e) => ({ ...e, tags: tags(0, []) }))], [], TODAY).trend).toBeNull();
  });

  it('picks the strongest good pattern as what recharges you, and the hardest as what it noticed', () => {
    // Four weeks: active days (>9,000 steps) are good days, short-sleep days are rough.
    const entries: EntryWithTags[] = [];
    const days: DaySignals[] = [];
    for (let i = 0; i < 28; i++) {
      const day = addDays('2026-11-02', i);
      const active = i % 3 === 0;
      const short = i % 3 === 1;
      entries.push(entry(day, tags(active ? 2 : short ? -2 : 0, [])));
      days.push({
        day, sleepMinutes: short ? 300 : 460, sleepSource: 'phone-estimate', bedAt: null, wakeAt: null,
        steps: active ? 11000 : 5000, restingHeartRate: null, hrv: null, screenMinutes: null,
        lateScreenMinutes: null, socialMinutes: null, unlocks: null, source: 'seed',
      });
    }
    const r = weeklyReport(entries, days, TODAY);
    expect(r.recharge?.direction).toBe('good');
    expect(r.noticed?.direction).toBe('hard');
  });

  it('says nothing about patterns while there is too little data', () => {
    const r = weeklyReport([entry(MON, tags(1, ['calm']))], [], TODAY);
    expect(r.recharge).toBeNull();
    expect(r.noticed).toBeNull();
  });
});
