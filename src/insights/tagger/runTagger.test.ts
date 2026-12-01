import { describe, expect, it } from '@jest/globals';

import type { Entry, EntryWithTags, Tags } from '@/domain/types';
import { rulesTagger } from './rules';
import { backfillTags, knownPeopleFrom, runOne, TAGGER_VERSION, tagAndSave, tagEntry } from './runTagger';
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

describe('re-tagging after a tagger update', () => {
  const tagged = (id: string, tagger: string): EntryWithTags => ({
    ...entry({ id, body: 'Finally said sorry to Camila.' }),
    tags: { mood: 0, energy: 0, emotions: [], triggers: [], people: ['Finally', 'Camila'], tagger },
  });
  const storeWith = (version: string | null) => {
    const meta = new Map<string, string>(version ? [['tagger-version', version]] : []);
    const saved: [string, Tags][] = [];
    const store = {
      listEntries: async () => [tagged('old', 'rules'), tagged('mine', 'user'), { ...tagged('sample', 'seed'), source: 'seed' as const }],
      saveTags: async (id: string, t: Tags) => { saved.push([id, t]); },
      getMeta: async (k: string) => meta.get(k) ?? null,
      setMeta: async (k: string, v: string) => { meta.set(k, v); },
    };
    return { store, saved, meta };
  };

  it('re-tags entries from an older tagger once, never user corrections or the sample', async () => {
    const { store, saved, meta } = storeWith('1');
    expect(await backfillTags(store as never, [rulesTagger])).toBe(1);
    expect(saved.map(([id]) => id)).toEqual(['old']);
    expect(saved[0][1].people).not.toContain('Finally');
    expect(meta.get('tagger-version')).toBe(String(TAGGER_VERSION));
    expect(await backfillTags(store as never, [rulesTagger])).toBe(0); // done: not again on the next start
  });
  it('does nothing when the tags are already current', async () => {
    const { store, saved } = storeWith(String(TAGGER_VERSION));
    expect(await backfillTags(store as never, [rulesTagger])).toBe(0);
    expect(saved).toEqual([]);
  });
});

describe('rules first, model after (review fix)', () => {
  const fakeStore = () => {
    const saved: [string, Tags][] = [];
    const store = {
      listEntries: async () => [{ ...entry({ id: 'u' }), tags: null }],
      saveTags: async (id: string, t: Tags) => {
        saved.push([id, t]);
      },
    };
    return { store, saved };
  };
  const neverLoads = () => new Promise<Tagger[]>(() => {});
  const model: Tagger = { name: 'gemma-3-1b', tag: async () => ({ mood: 2, energy: 2 }) };

  it('saves rules tags even when the model never finishes loading', async () => {
    const { store, saved } = fakeStore();
    await tagAndSave(store as never, entry({ id: 'u' }), neverLoads, 50);
    expect(saved).toHaveLength(1);
    expect(saved[0][1]).toMatchObject({ emotions: ['calm'], people: ['Meera'], tagger: 'rules' });
  });

  it('saves rules tags first, then the combined tags when the model answers', async () => {
    const { store, saved } = fakeStore();
    await tagAndSave(store as never, entry({ id: 'u' }), async () => [rulesTagger, model], 50);
    expect(saved).toHaveLength(2);
    expect(saved[0][1].tagger).toBe('rules');
    expect(saved[1][1]).toMatchObject({ mood: 2, energy: 2, emotions: ['calm'], tagger: 'gemma-3-1b+rules' });
  });

  it('backfills with rules even when the model never finishes loading', async () => {
    const { store, saved } = fakeStore();
    expect(await backfillTags(store as never, neverLoads, 50)).toBe(1);
    expect(saved.map(([id, t]) => [id, t.tagger])).toEqual([['u', 'rules']]);
  });
});
