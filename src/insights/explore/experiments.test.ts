import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { asExperiment, deleteExperiment, type Experiment, experimentOutcome, loadExperiments, reportExperiment, saveExperiment } from './experiments';

const memStore = () => {
  const m = new Map<string, string>();
  return { getMeta: async (k: string) => m.get(k) ?? null, setMeta: async (k: string, v: string) => void m.set(k, v), raw: m };
};
const t = (mood: number): Tags => ({ mood, energy: 0, emotions: [], triggers: [], people: [], tagger: 'rules' });
let n = 0;
const e = (day: string, mood: number): EntryWithTags => ({ id: `e${++n}`, createdAt: n, day, title: null, body: 'x', mood: null, source: 'user', tags: t(mood) });
const day = (d: number) => `2026-11-${String(d).padStart(2, '0')}`;
const exp: Experiment = { id: 'x1', text: 'Phone out of the bedroom', startDay: day(8), days: 7, habitId: 'h1', felt: null, note: null };

describe('experiment storage', () => {
  it('saves, reports and deletes, round-tripping through JSON', async () => {
    const s = memStore();
    await saveExperiment(s, exp);
    await reportExperiment(s, 'x1', 'helped', '  slept earlier  ');
    expect(await loadExperiments(s)).toEqual([{ ...exp, felt: 'helped', note: 'slept earlier' }]);
    await deleteExperiment(s, 'x1');
    expect(await loadExperiments(s)).toEqual([]);
  });
  it('rejects bad input and survives corrupted storage', async () => {
    const s = memStore();
    await expect(saveExperiment(s, { ...exp, days: 0 })).rejects.toThrow('invalid');
    expect(asExperiment({ ...exp, felt: 'amazing' })).toBeNull();
    expect(asExperiment({ ...exp, startDay: 'tomorrow' })).toBeNull();
    s.raw.set('experiments', '{not json');
    expect(await loadExperiments(s)).toEqual([]);
    s.raw.set('experiments', JSON.stringify([exp, { id: 3 }]));
    expect(await loadExperiments(s)).toEqual([exp]);
  });
});

describe('experimentOutcome', () => {
  const before = [1, 2, 3, 4].map((d) => e(day(d), -1));
  const during = [8, 9, 10, 11].map((d) => e(day(d), 1));
  const checks = [8, 9, 10].map((d) => ({ habitId: 'h1', day: day(d) }));

  it('compares the experiment days with the same number of days before', () => {
    const o = experimentOutcome([...before, ...during], exp, day(20), checks);
    expect(o.status).toBe('finished');
    expect(o.during).toMatchObject({ from: day(8), to: day(14), writtenDays: 4, mood: 1 });
    expect(o.before).toMatchObject({ from: day(1), to: day(7), writtenDays: 4, mood: -1 });
    expect(o.habitRate).toBe(0.43);
    expect(o.verdict).toBe('better');
  });
  it('compares only the days so far while running, and says when there is too little writing', () => {
    const o = experimentOutcome([...before, e(day(8), 2)], exp, day(9));
    expect(o.status).toBe('running');
    expect(o.during.to).toBe(day(9));
    expect(o.before.from).toBe(day(6));
    expect(o.verdict).toBe('too little writing');
  });
});
