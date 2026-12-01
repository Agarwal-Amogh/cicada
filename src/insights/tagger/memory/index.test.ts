import { describe, expect, it } from '@jest/globals';

import type { Correction, EntryWithTags, Tags } from '@/domain/types';
import { buildMemory, carryOver, memoryExamples, usesMemory } from './index';

const tags = (emotions: string[], triggers: string[] = [], tagger = 'rules'): Tags => ({ mood: -1, energy: 0, emotions, triggers, people: [], tagger });
const entry = (id: string, body: string, t: Tags): EntryWithTags => ({ id, createdAt: 0, day: '2026-11-10', title: null, body, mood: null, source: 'user', tags: t });
const fix = (entryId: string, before: Tags, after: Tags): Correction => ({ entryId, createdAt: 0, before, after, evidence: [] });

const entries = [
  entry('viva', 'viva kal hai, bahut tension', tags(['stressed'], ['exam'], 'user')),
  entry('run', 'ran with Kabir, felt fresh', tags(['energetic'])),
];
const corrections = [fix('viva', tags(['anxious'], ['exam']), tags(['stressed'], ['exam'], 'user'))];
const memory = buildMemory(entries, corrections);

describe('memoryExamples', () => {
  it("gives the most similar corrected entries with the user's tags, for the model's prompt", () => {
    expect(memoryExamples(memory, 'viva parso hai, tension')).toEqual([
      { text: 'viva kal hai, bahut tension', expected: { mood: -1, energy: 0, emotions: ['stressed'], triggers: ['exam'], people: [] } },
    ]);
  });
  it('only uses corrected entries, and nothing that is not similar', () => {
    expect(memoryExamples(memory, 'ran with Kabir again')).toEqual([]);
  });
  it('cuts long example texts so the prompt fits', () => {
    const long = 'viva '.repeat(200);
    const m = buildMemory([entry('l', long, tags(['stressed'], [], 'user'))], [fix('l', tags(['anxious']), tags(['stressed'], [], 'user'))]);
    expect(memoryExamples(m, 'viva')[0].text.length).toBeLessThanOrEqual(301);
  });
});

describe('carryOver', () => {
  it("applies a near-identical corrected entry's change to the new tags", () => {
    const out = carryOver(memory, 'viva kal hai, bahut tension!', tags(['anxious'], ['exam']));
    expect(out.emotions).toEqual(['stressed']);
    expect(out.triggers).toEqual(['exam']);
  });
  it('leaves tags alone when nothing is similar enough', () => {
    const t = tags(['anxious'], ['exam']);
    expect(carryOver(memory, 'exam next week, a bit anxious about the syllabus', t)).toBe(t);
  });
});

describe('usesMemory', () => {
  it('tells whether memory changed anything, so tags can say so', () => {
    expect(usesMemory(memory, 'viva kal hai, bahut tension!')).toBe(true);
    expect(usesMemory(memory, 'ran with Kabir')).toBe(false);
  });
});
