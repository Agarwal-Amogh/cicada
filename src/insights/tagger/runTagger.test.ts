import { describe, expect, it } from '@jest/globals';

import type { Entry, EntryWithTags, Tags } from '@/domain/types';
import { rulesTagger } from './rules';
import { backfillTags, knownPeopleFrom, runOne, tagEntry } from './runTagger';
import type { Tagger } from './types';

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: 'e1', createdAt: 0, day: '2026-12-01', title: null, body: 'Lunch with Meera, felt calm.', mood: null, source: 'user', ...over,
});

const hangs: Tagger = { name: 'hang', tag: () => new Promise(() => {}) };
const throws: Tagger = { name: 'boom', tag: async () => { throw new Error('x'); } };
const junk: Tagger = { name: 'junk', tag: async () => ({ mood: 99, emotions: ['purple'], people: ['Zed'] }) as never };

describe('runOne (Review Focus 5)', () => {
  it('times out a hanging tagger', async () => {
    expect(await runOne(hangs, 'x', [], 50)).toEqual({ name: 'hang', fields: null });
  });
  it('turns a throw into null', async () => {
    expect(await runOne(throws, 'x', [])).toEqual({ name: 'boom', fields: null });
  });
  it('validates junk', async () => {
    expect(await runOne(junk, 'calm day', [])).toEqual({ name: 'junk', fields: { mood: 2, emotions: [], people: [] } });
  });
});

describe('tagEntry', () => {
  it('still tags with rules when the model hangs', async () => {
    const tags = await tagEntry(entry(), [rulesTagger, hangs], [], 50);
    expect(tags).toMatchObject({ emotions: ['calm'], people: ['Meera'], tagger: 'rules' });
  });
});

describe('knownPeopleFrom', () => {
  it('collects people from earlier tags', () => {
    const tagged = (people: string[]): EntryWithTags => ({ ...entry(), tags: { mood: 0, energy: 0, emotions: [], triggers: [], people, tagger: 'seed' } });
    expect(knownPeopleFrom([tagged(['Meera', 'Mum']), tagged(['Meera', 'Arjun']), { ...entry(), tags: null }]).sort()).toEqual(['Arjun', 'Meera', 'Mum']);
  });
});

describe('backfillTags', () => {
  it('tags only untagged user entries and saves them', async () => {
    const saved: [string, Tags][] = [];
    const store = {
      listEntries: async () => [
        { ...entry({ id: 'a' }), tags: null },
        { ...entry({ id: 'b', source: 'seed' }), tags: null },
        { ...entry({ id: 'c' }), tags: { mood: 0, energy: 0, emotions: [], triggers: [], people: [], tagger: 'rules' } },
      ],
      saveTags: async (id: string, t: Tags) => { saved.push([id, t]); },
    };
    expect(await backfillTags(store as never, [rulesTagger])).toBe(1);
    expect(saved.map(([id]) => id)).toEqual(['a']);
  });
});
