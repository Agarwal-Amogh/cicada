import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { evolution } from './evolution';
import { emotionalProfile } from './profile';

const t = (mood: number, emotions: string[] = [], triggers: string[] = [], people: string[] = [], energy = 0): Tags => ({
  mood, energy, emotions, triggers, people, tagger: 'rules',
});
let n = 0;
const e = (day: string, tags: Tags, body = 'x'): EntryWithTags => ({
  id: `e${++n}`, createdAt: n, day, title: null, body, mood: null, source: 'user', tags,
});
const nov = (d: number) => `2026-11-${String(d).padStart(2, '0')}`;
const dec = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;

describe('emotionalProfile', () => {
  it('waits for the learning period (14 written days)', () => {
    expect(emotionalProfile([e(nov(1), t(0))], nov(1), nov(30))).toEqual({ ready: false, writtenDays: 1, needDays: 14 });
  });

  // 14 days (the learning period): exams are hard, Meera days are good, Dad days are hard (Dad must never be listed as weighing).
  const entries = [
    ...[1, 2, 3, 4].map((d) => e(nov(d), t(-2, ['stressed', 'anxious'], ['exam']))),
    ...[5, 6, 7].map((d) => e(nov(d), t(2, ['happy'], [], ['Meera'], 2))),
    ...[8, 9, 10].map((d) => e(nov(d), t(-1, ['sad'], ['family'], ['Dad']))),
    e(nov(11), t(1, ['hopeful', 'anxious'], ['placements'])),
    e(nov(12), t(1, ['hopeful', 'anxious'], ['placements'])),
    e(nov(13), t(0)),
    e(nov(14), t(0)),
  ];
  const p = emotionalProfile(entries, nov(1), nov(30));

  it('lists the most common feelings by share of written days', () => {
    if (!p.ready) throw new Error('not ready');
    expect(p.feelings[0]).toEqual({ emotion: 'anxious', share: 0.43 });
  });
  it('names what lifts and what weighs, never a person on the weighing side', () => {
    if (!p.ready) throw new Error('not ready');
    expect(p.lifts.map((l) => l.label)).toEqual(['Meera']);
    expect(p.weighs.map((l) => l.label)).toContain('exam');
    expect(p.weighs.map((l) => l.label)).not.toContain('Dad');
  });
  it('includes energisers and the repeating mixed feeling', () => {
    if (!p.ready) throw new Error('not ready');
    expect(p.energisers).toEqual(['Meera']);
    expect(p.mixed).toEqual({ good: 'hopeful', hard: 'anxious', about: 'placements' });
  });
});

describe('evolution', () => {
  it('needs two months with 6+ written days', () => {
    expect(evolution([e(nov(1), t(0))], nov(1), dec(31))).toEqual({ ready: false, monthsWithEnoughWriting: 0 });
  });
  it('shows what grew and faded between the first and latest month', () => {
    const entries = [
      ...[1, 2, 3, 4, 5, 6].map((d) => e(nov(d), t(-1, ['anxious'], ['exam']), 'exam prep library')),
      ...[1, 2, 3, 4, 5, 6].map((d) => e(dec(d), t(1, ['calm'], ['work']), 'internship standup notes')),
    ];
    const r = evolution(entries, nov(1), dec(31));
    if (!r.ready) throw new Error('not ready');
    expect(r.mood).toEqual({ before: -1, after: 1 });
    expect(r.feelingsGrew).toEqual([{ value: 'calm', before: 0, after: 1 }]);
    expect(r.feelingsFaded).toEqual([{ value: 'anxious', before: 1, after: 0 }]);
    expect(r.situationsGrew.map((s) => s.value)).toEqual(['work']);
    expect(r.newThemes).toContain('internship standup');
  });
});
