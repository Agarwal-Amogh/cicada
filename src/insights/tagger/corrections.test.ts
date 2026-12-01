import { describe, expect, it } from '@jest/globals';

import type { Correction, Entry, EntryWithTags, Tags } from '@/domain/types';
import { applyCorrection, correctTags, USER_TAGGER } from './corrections';
import { backfillTags, tagAndSave } from './runTagger';
import type { Tagger } from './types';

const ai: Tags = { mood: -1, energy: 0, emotions: ['anxious'], triggers: ['exam'], people: ['Kabir'], tagger: 'gemma-3-1b+rules' };

describe('applyCorrection', () => {
  it("keeps the user's changes, marks them as the user's, and keeps fields they didn't touch", () => {
    expect(applyCorrection(ai, { emotions: ['stressed'], people: [] })).toEqual({
      mood: -1, energy: 0, emotions: ['stressed'], triggers: ['exam'], people: [], tagger: USER_TAGGER,
    });
  });
  it('checks the changes like any other tags: vocabulary words, ranges, sane names', () => {
    expect(applyCorrection(ai, { mood: 9, emotions: ['Nervous', 'purple'], triggers: ['exams'], people: [' Riya ', '<script>', 'riya'] })).toEqual({
      mood: 2, energy: 0, emotions: ['anxious'], triggers: ['exam'], people: ['Riya'], tagger: USER_TAGGER,
    });
  });
  it('starts from neutral tags when the entry had none', () => {
    expect(applyCorrection(null, { emotions: ['happy'] })).toEqual({
      mood: 0, energy: 0, emotions: ['happy'], triggers: [], people: [], tagger: USER_TAGGER,
    });
  });
});

// An in-memory store with one entry.
const makeStore = (tags: Tags | null) => {
  const e: EntryWithTags = { id: 'e1', createdAt: 0, day: '2026-12-01', title: null, body: 'exam kal hai, tension', mood: null, source: 'user', tags };
  const saved: Tags[] = [];
  const log: Correction[] = [];
  const store = {
    listEntries: async () => [{ ...e, tags: saved.at(-1) ?? e.tags }],
    saveTags: async (_id: string, t: Tags) => {
      saved.push(t);
    },
    logCorrection: async (c: Correction) => {
      log.push(c);
    },
    listCorrections: async () => log,
    transaction: async (work: () => Promise<void>) => work(),
  };
  return { e, saved, log, store };
};

describe('correctTags', () => {
  it("saves the corrected tags for that entry and returns them", async () => {
    const { saved, store } = makeStore(ai);
    const out = await correctTags(store as never, 'e1', { mood: 1 });
    expect(out).toMatchObject({ mood: 1, tagger: USER_TAGGER });
    expect(saved).toEqual([out]);
  });

  it('records the correction with what changed and the words behind the old tags', async () => {
    const { log, store } = makeStore(ai);
    await correctTags(store as never, 'e1', { emotions: ['stressed'] });
    expect(log).toEqual([
      expect.objectContaining({
        entryId: 'e1',
        before: ai,
        after: expect.objectContaining({ emotions: ['stressed'], tagger: USER_TAGGER }),
        evidence: expect.arrayContaining([{ tag: 'anxious', words: 'tension' }, { tag: 'exam', words: 'exam' }]),
      }),
    ]);
  });
});

describe('the AI never overwrites a correction', () => {
  it("drops Gemma's late upgrade if the user corrected the entry while it was running", async () => {
    const { e, saved, store } = makeStore(null);
    let release!: () => void;
    const slowModel: Tagger = {
      name: 'gemma-3-1b',
      tag: () => new Promise((resolve) => { release = () => resolve({ mood: -2, energy: -2 }); }),
    };
    const entry: Entry = { ...e };
    const running = tagAndSave(store as never, entry, async () => [slowModel], 1000);
    await new Promise((r) => setTimeout(r, 20)); // rules tags are saved; Gemma is still thinking
    await correctTags(store as never, 'e1', { mood: 2 });
    release();
    await running;
    expect(saved.at(-1)).toMatchObject({ mood: 2, tagger: USER_TAGGER });
  });

  it('backfill never touches a corrected entry', async () => {
    const { saved, store } = makeStore({ ...ai, tagger: USER_TAGGER });
    expect(await backfillTags(store as never, [])).toBe(0);
    expect(saved).toEqual([]);
  });
});
