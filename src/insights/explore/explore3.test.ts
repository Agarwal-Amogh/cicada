import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { gratitude } from './gratitude';
import { intentions, intentionVsAction, unfinishedChapters } from './intentions';
import { phrasesOf, repeatedThemes } from './themes';

const t = (mood: number, emotions: string[] = [], triggers: string[] = [], people: string[] = []): Tags => ({
  mood, energy: 0, emotions, triggers, people, tagger: 'rules',
});
let n = 0;
const e = (day: string, body: string, tags: Tags | null = t(0)): EntryWithTags => ({
  id: `e${++n}`, createdAt: n, day, title: null, body, mood: null, source: 'user', tags,
});
const day = (d: number) => `2026-11-${String(d).padStart(2, '0')}`;

describe('repeatedThemes', () => {
  it('finds words and phrases that come back on 3+ different days', () => {
    const entries = [
      e(day(1), 'hostel food was terrible again'),
      e(day(4), 'skipped hostel food, ate maggi'),
      e(day(9), 'Hostel food. Never again.'),
      e(day(10), 'gym in the morning'),
      e(day(11), 'gym again'),
      e(day(29), 'went to the gym with Kabir', t(1, [], [], ['Kabir'])),
    ];
    const themes = repeatedThemes(entries, day(1), day(30));
    expect(themes.map((x) => x.phrase)).toEqual(['hostel food', 'gym']); // a tie: phrases say more, so they come first
    expect(themes[1]).toMatchObject({ days: 3, firstDay: day(10), lastDay: day(29), recent: true });
    expect(themes[0].recent).toBe(false);
  });
  it('leaves out feelings, people, stop words and numbers', () => {
    expect([...phrasesOf('I was so anxious about the 2 tests with Kabir', new Set(['kabir']))]).toEqual(['tests']);
  });
});

describe('gratitude', () => {
  it('finds thankful entries and who or what they keep being about', () => {
    const entries = [
      e(day(1), 'Thank god for Meera, she sat with me all evening', t(1, [], [], ['Meera'])),
      e(day(5), 'so grateful Meera called', t(1, ['grateful'], [], ['Meera'])),
      e(day(6), 'normal day'),
    ];
    const g = gratitude(entries, day(1), day(30));
    expect(g.entries.map((x) => x.day)).toEqual([day(5), day(1)]);
    expect(g.sources).toEqual([{ kind: 'person', value: 'Meera', times: 2, entryIds: [entries[1].id, entries[0].id] }]);
  });
});

describe('intentions', () => {
  const entries = [
    e(day(1), "Too much scrolling. From tomorrow I'll start running every morning."),
    e(day(3), 'Running was hard but I did it, 2 km.'),
    e(day(2), 'I want to learn guitar properly.'),
    e(day(4), 'kal se dsa practice karunga, pakka'),
    e(day(25), 'I need to call grandma'),
    e(day(5), 'Should I quit the club?'),
  ];
  const list = intentions(entries, day(1), day(30));

  it('reads English and Hinglish intentions, skipping questions', () => {
    expect(list.map((i) => i.day)).toEqual([day(1), day(2), day(4), day(25)]);
  });
  it('marks an intention done when a later entry says it happened', () => {
    expect(list[0]).toMatchObject({ status: 'done', followUpId: entries[1].id, keyWords: ['running'] });
  });
  it('marks old intentions with no follow-up as open, and new ones as recent', () => {
    expect(list[1].status).toBe('open');
    expect(list[2].status).toBe('open');
    expect(list[3].status).toBe('recent');
  });
  it('gathers open intentions and worries left on a low note as unfinished chapters', () => {
    const worries = [1, 3, 5].map((d) => e(day(d), 'placement stuff', t(d === 5 ? -2 : 0, [], ['placements'])));
    const u = unfinishedChapters([...entries, ...worries], day(1), day(30));
    expect(u.intentions.map((i) => i.day)).toEqual([day(4), day(2)]);
    expect(u.lowNotes).toEqual([{ trigger: 'placements', lastDay: day(5), entryIds: worries.map((w) => w.id) }]);
  });
  it('sets what was said against what was done, for writing and for habits', () => {
    const r = intentionVsAction(entries, day(1), day(30), {
      habits: [{ id: 'h1', name: 'Run', createdDay: day(21), sort: 0 }],
      checks: [{ habitId: 'h1', day: day(21) }, { habitId: 'h1', day: day(22) }, { habitId: 'h1', day: day(1) }],
    });
    expect(r.said).toEqual({ total: 4, done: 1, mentioned: 0, open: 2, recent: 1 });
    expect(r.habits).toEqual([{ habitId: 'h1', name: 'Run', trackedDays: 10, doneDays: 2, rate: 0.2 }]);
  });
});
