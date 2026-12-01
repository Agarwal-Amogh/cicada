import { describe, expect, it } from '@jest/globals';

import { checkKindFields, hideSealed, isJournal, isSealed } from '@/domain/entryKinds';
import type { EntryWithTags, Tags } from '@/domain/types';
import { dailyRows } from '../dailyRows';
import { decisions, dreamJournal, letters } from './kinds';
import { writtenDays } from './days';

const t = (mood: number, emotions: string[] = [], people: string[] = []): Tags => ({ mood, energy: 0, emotions, triggers: [], people, tagger: 'rules' });
let n = 0;
const e = (day: string, body: string, extra: Partial<EntryWithTags> = {}, tags: Tags | null = t(0)): EntryWithTags => ({
  id: `e${++n}`, createdAt: n, day, title: null, body, mood: null, source: 'user', tags, ...extra,
});
const day = (d: number) => `2026-11-${String(d).padStart(2, '0')}`;

describe('entry kinds', () => {
  it('validates kind fields before storing', () => {
    expect(checkKindFields({ day: day(1) })).toEqual({ kind: 'journal', revealOn: null, followsUp: null });
    expect(checkKindFields({ day: day(1), kind: 'letter', revealOn: '2027-11-01' })).toEqual({ kind: 'letter', revealOn: '2027-11-01', followsUp: null });
    expect(() => checkKindFields({ day: day(1), kind: 'letter', revealOn: day(1) })).toThrow('opening day after');
    expect(() => checkKindFields({ day: day(1), kind: 'letter', revealOn: 'someday' })).toThrow();
    expect(() => checkKindFields({ day: day(1), kind: 'dream', revealOn: day(9) })).toThrow('only letters');
    expect(() => checkKindFields({ day: day(1), kind: 'dream', followsUp: 'e1' })).toThrow('decision outcome');
    expect(() => checkKindFields({ day: day(1), kind: 'poem' as never })).toThrow('unknown entry kind');
  });

  it('keeps sealed letters unreadable until they open', () => {
    const letter = e(day(1), 'Dear me in a year', { kind: 'letter', revealOn: '2027-11-01' }, t(1, ['hopeful']));
    expect(isSealed(letter, day(2))).toBe(true);
    expect(isSealed(letter, '2027-11-01')).toBe(false);
    const [hidden] = hideSealed([letter], day(2));
    expect(hidden).toMatchObject({ body: '', title: null, tags: null, revealOn: '2027-11-01' });
    expect(hideSealed([letter], '2027-11-01')[0].body).toBe('Dear me in a year');
  });

  it('lists letters with their opening day', () => {
    const l = e(day(1), 'x', { kind: 'letter', revealOn: day(20) });
    expect(letters([l, e(day(2), 'y')], day(20))).toEqual([{ entryId: l.id, writtenOn: day(1), revealOn: day(20), sealed: false, opensToday: true }]);
  });

  it('keeps dreams and letters out of the days patterns are built from', () => {
    const entries = [
      e(day(1), 'real day', {}, t(1)),
      e(day(1), 'falling dream', { kind: 'dream' }, t(-2, ['scared'])),
      e(day(2), 'letter', { kind: 'letter', revealOn: day(30) }, t(2)),
      e(day(3), 'decided to switch branch', { kind: 'decision' }, t(0)),
    ];
    expect(entries.map(isJournal)).toEqual([true, false, false, true]);
    expect(writtenDays(entries, day(1), day(30)).map((d) => [d.day, d.mood])).toEqual([[day(1), 1], [day(3), 0]]);
    expect(dailyRows(entries, []).map((r) => r.day)).toEqual([day(1), day(3)]);
  });
});

describe('decisions', () => {
  it('pairs decisions with their outcomes and flags ones due for a look back', () => {
    const d1 = e(day(1), 'Decided to drop the club to focus on DSA', { kind: 'decision' });
    const out = e('2026-12-05', 'Dropping the club was right, solved 80 problems', { kind: 'decision', followsUp: d1.id }, t(2));
    const d2 = e(day(2), 'Taking the hostel room on the 4th floor', { kind: 'decision' });
    const list = decisions([d1, out, d2], '2026-12-10');
    expect(list.map((x) => x.entryId)).toEqual([d2.id, d1.id]);
    expect(list[1].outcomes).toEqual([{ entryId: out.id, day: '2026-12-05', excerpt: out.body, mood: 2 }]);
    expect(list[1].dueForReview).toBe(false);
    expect(list[0]).toMatchObject({ reviewOn: '2026-12-02', dueForReview: true });
  });
});

describe('dreamJournal', () => {
  it('shows what recurs in dreams, without interpreting it', () => {
    const dreams = [3, 9, 15].map((d) => e(day(d), 'Missed the train again, exam hall was empty', { kind: 'dream' }, t(-1, ['anxious'], ['Mum'])));
    const r = dreamJournal([...dreams, e(day(4), 'missed the train irl')], day(1), day(30));
    expect(r.dreams).toBe(3);
    expect(r.themes.map((x) => x.phrase)).toContain('missed');
    expect(r.feelings).toEqual([{ emotion: 'anxious', dreams: 3 }]);
    expect(r.people).toEqual([{ person: 'Mum', dreams: 3 }]);
  });
});
