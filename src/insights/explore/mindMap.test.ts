import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { mindMap } from './mindMap';

const t = (mood: number, emotions: string[], triggers: string[] = [], people: string[] = []): Tags => ({
  mood, energy: 0, emotions, triggers, people, tagger: 'rules',
});
const e = (id: string, day: string, tags: Tags | null): EntryWithTags => ({
  id, createdAt: 0, day, title: null, body: id, mood: null, source: 'user', tags,
});

const entries = [
  e('a', '2026-11-10', t(2, ['happy'], [], ['Kabir'])),
  e('b', '2026-11-11', t(2, ['happy', 'energetic'], [], ['Kabir'])),
  e('c', '2026-11-12', t(-1, ['anxious'], ['exam'])),
  e('d', '2026-11-13', t(-2, ['anxious', 'tired'], ['exam', 'late night'])),
  e('f', '2026-11-14', t(1, ['happy'], [], ['Kabir'])),
  e('g', '2026-11-15', t(0, ['bored'])), // one-off: stays off the map
  e('h', '2026-12-20', t(2, ['happy'], [], ['Kabir'])), // outside the window
];
const habits = {
  habits: [{ id: 'gym', name: 'Gym', createdDay: '2026-11-01', sort: 0 }],
  checks: [{ habitId: 'gym', day: '2026-11-10' }, { habitId: 'gym', day: '2026-11-11' }],
};

describe('mindMap', () => {
  const map = mindMap(entries, '2026-11-01', '2026-11-30', habits);
  const node = (id: string) => map.nodes.find((n) => n.id === id);

  it('makes nodes for people, emotions, triggers and habits that came up on 2+ days', () => {
    expect(node('person:Kabir')).toMatchObject({ kind: 'person', label: 'Kabir', days: 3 });
    expect(node('emotion:happy')).toMatchObject({ kind: 'emotion', days: 3 });
    expect(node('trigger:exam')).toMatchObject({ kind: 'trigger', days: 2 });
    expect(node('habit:gym')).toMatchObject({ kind: 'habit', label: 'Gym', days: 2 });
    expect(node('emotion:bored')).toBeUndefined();
    expect(map.daysWritten).toBe(6);
  });

  it("gives each node the mood on its days and the entries behind it (receipts)", () => {
    expect(node('person:Kabir')).toMatchObject({ mood: 1.7, entryIds: ['a', 'b', 'f'] });
    expect(node('trigger:exam')).toMatchObject({ mood: -1.5, entryIds: ['c', 'd'] });
  });

  it('links things that came up on the same days, 2+ days, with the mood then', () => {
    const link = (a: string, b: string) => map.links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
    expect(link('person:Kabir', 'emotion:happy')).toMatchObject({ days: 3, mood: 1.7 });
    expect(link('trigger:exam', 'emotion:anxious')).toMatchObject({ days: 2, mood: -1.5 });
    expect(link('habit:gym', 'person:Kabir')).toMatchObject({ days: 2 });
    expect(link('trigger:exam', 'person:Kabir')).toBeUndefined();
  });

  it('is empty when there is too little to connect', () => {
    expect(mindMap([entries[0]], '2026-11-01', '2026-11-30')).toEqual({ nodes: [], links: [], daysWritten: 1 });
  });
});
