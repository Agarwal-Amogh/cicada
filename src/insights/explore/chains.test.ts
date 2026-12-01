import { describe, expect, it } from '@jest/globals';

import { addDays } from '@/domain/dates';
import type { EntryWithTags, Tags } from '@/domain/types';
import { repeatingChains } from './chains';

const t = (emotions: string[], triggers: string[] = []): Tags => ({ mood: 0, energy: 0, emotions, triggers, people: [], tagger: 'rules' });
const e = (day: string, emotions: string[], triggers: string[] = []): EntryWithTags => ({
  id: `e-${day}`, createdAt: 0, day, title: null, body: '', mood: null, source: 'user', tags: t(emotions, triggers),
});

describe('repeatingChains', () => {
  // Three times: an exam day, anxious the next day, tired the day after. Then a calm stretch.
  const start = '2026-11-01';
  const entries: EntryWithTags[] = [];
  for (const k of [0, 5, 10]) {
    entries.push(e(addDays(start, k), [], ['exam']));
    entries.push(e(addDays(start, k + 1), ['anxious']));
    entries.push(e(addDays(start, k + 2), ['tired']));
  }
  entries.push(e(addDays(start, 20), ['calm']), e(addDays(start, 21), ['calm']));
  const chains = repeatingChains(entries, start, '2026-11-30');

  it('finds a sequence across consecutive days that repeats 3+ times, longest first', () => {
    expect(chains[0]).toMatchObject({
      steps: ['trigger:exam', 'emotion:anxious', 'emotion:tired'],
      labels: ['exam', 'anxious', 'tired'],
      times: 3,
      receipts: ['e-2026-11-01', 'e-2026-11-06', 'e-2026-11-11'],
    });
  });

  it('also reports the two-step parts with how often the second followed the first', () => {
    expect(chains).toContainEqual(expect.objectContaining({ steps: ['trigger:exam', 'emotion:anxious'], times: 3, of: 3 }));
  });

  it('only starts a chain from a trigger or a difficult feeling, never from a good one', () => {
    const days = ['2026-11-01', '2026-11-02', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10'];
    const good = days.map((d, i) => e(d, i % 2 ? ['anxious'] : ['happy']));
    expect(repeatingChains(good, '2026-11-01', '2026-11-30')).toEqual([]);
  });

  it('drops a next step that is no more likely than on any other day', () => {
    // "tired" follows almost every day, so exam → tired says nothing.
    const es: EntryWithTags[] = [];
    for (let i = 0; i < 12; i++) es.push(e(addDays('2026-11-01', i), ['tired'], i % 4 === 0 ? ['exam'] : []));
    expect(repeatingChains(es, '2026-11-01', '2026-11-30').some((c) => c.labels.join() === 'exam,tired')).toBe(false);
  });

  it('ignores a feeling simply continuing, and sequences with fewer than 3 repeats', () => {
    expect(chains.some((c) => c.steps[0] === c.steps[1])).toBe(false);
    expect(chains.some((c) => c.labels.includes('calm'))).toBe(false);
  });

  it('needs the next day to be written: a gap breaks a chain', () => {
    const gappy = [e('2026-11-01', [], ['exam']), e('2026-11-03', ['anxious'])];
    expect(repeatingChains([...gappy, ...gappy.map((x) => ({ ...x, day: addDays(x.day, 7), id: `${x.id}b` }))], start, '2026-11-30')).toEqual([]);
  });
});
