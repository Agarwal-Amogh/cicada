import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { lifeBalance } from './lifeBalance';
import { mixedFeelings, mixedPairs } from './mixedFeelings';
import { relationshipTimeline } from './relationships';

const t = (mood: number, emotions: string[] = [], triggers: string[] = [], people: string[] = []): Tags => ({
  mood, energy: 0, emotions, triggers, people, tagger: 'rules',
});
let n = 0;
const e = (day: string, tags: Tags | null, body = 'x', extra: Partial<EntryWithTags> = {}): EntryWithTags => ({
  id: `e${++n}`, createdAt: n, day, title: null, body, mood: null, source: 'user', tags, ...extra,
});
const day = (d: number) => `2026-11-${String(d).padStart(2, '0')}`;

describe('relationshipTimeline', () => {
  const entries = [
    e(day(1), t(-1, ['hurt'], ['disagreement'], ['Riya'])),
    e(day(3), t(-1, ['sad'], [], ['Riya'])),
    e(day(10), t(1, ['happy'], [], ['Riya'])),
    e(day(12), t(2, ['happy', 'loved'], [], ['Riya'])),
    e(day(5), t(1, ['happy'], [], ['Kabir'])),
    e(day(6), t(0, [], [], ['Kabir'])),
    e(day(7), t(0)),
  ];
  const [riya, kabir] = relationshipTimeline(entries, day(1), day(30));

  it('follows each person mentioned in 3+ entries, oldest first', () => {
    expect(riya.person).toBe('Riya');
    expect(riya.points.map((p) => p.day)).toEqual([day(1), day(3), day(10), day(12)]);
    expect(kabir).toBeUndefined(); // only 2 entries
  });
  it('compares the earlier half with the recent half', () => {
    expect(riya.earlier).toBe(-1);
    expect(riya.recent).toBe(1.5);
    expect(riya.trend).toBe('warmer');
  });
  it('lists the feelings that come up with them', () => {
    expect(riya.feelings[0]).toEqual({ emotion: 'happy', count: 2 });
  });
  it('ignores dreams', () => {
    const dreams = [1, 2, 3].map((d) => e(day(d), t(-2, [], [], ['Mum']), 'dream', { kind: 'dream' }));
    expect(relationshipTimeline(dreams, day(1), day(30))).toEqual([]);
  });
});

describe('mixedFeelings', () => {
  it('pairs good and hard feelings in one entry', () => {
    expect(mixedPairs(['hopeful', 'anxious', 'tired'])).toEqual([['hopeful', 'anxious']]);
    expect(mixedPairs(['sad', 'tired'])).toEqual([]);
  });
  it('finds the situations that keep bringing mixed feelings', () => {
    const entries = [
      e(day(1), t(0, ['hopeful', 'anxious'], ['placements'])),
      e(day(4), t(0, ['hopeful', 'anxious'], ['placements'])),
      e(day(5), t(1, ['happy'], ['placements'])),
      e(day(6), t(0, ['proud', 'guilty'], [], ['Mum'])),
    ];
    const r = mixedFeelings(entries, day(1), day(30));
    expect(r.mixedEntries).toBe(3);
    expect(r.recurring).toHaveLength(1);
    expect(r.recurring[0]).toMatchObject({ about: { kind: 'trigger', value: 'placements' }, good: 'hopeful', hard: 'anxious', days: [day(1), day(4)] });
  });
});

describe('lifeBalance', () => {
  it('needs a week of writing before saying anything', () => {
    expect(lifeBalance([e(day(1), t(0, [], ['exam']))], day(1), day(30))).toBeNull();
  });
  it('shares written days between areas, with how they felt', () => {
    const entries = [
      ...[1, 2, 3, 4, 5].map((d) => e(day(d), t(-1, [], ['exam']))),
      e(day(6), t(2, [], [], ['Kabir'])),
      e(day(7), t(1, [], ['family'])),
      e(day(8), t(0)),
    ];
    const r = lifeBalance(entries, day(1), day(30))!;
    expect(r.writtenDays).toBe(8);
    expect(r.areas[0]).toMatchObject({ area: 'study & work', days: 5, share: 0.63, mood: -1 });
    expect(r.areas[1]).toMatchObject({ area: 'relationships', days: 2, mood: 1.5 });
    expect(r.quiet).toEqual(['health & rest', 'everyday life']);
  });
});
