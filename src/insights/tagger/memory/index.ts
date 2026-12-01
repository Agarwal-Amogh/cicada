// Correction memory: what the tagger learns from the user's corrections, built
// fresh for each tagging from the encrypted store (nothing leaves the phone).
//  - personal words: a word's meaning after 3+ matching corrections (rules)
//  - similar corrected entries: their tags become the model's worked examples,
//    and a near-identical one passes its correction straight on (carry-over)
import type { Correction, EntryWithTags, Tags } from '@/domain/types';

import { normalise } from '../rules/text';
import type { TagFields } from '../types';
import { applyKeywords, type KeywordRule, learnKeywords } from './keywords';
import { learnPersonalWords, type PersonalWords } from './personalWords';
import { buildIndex, similar, type SimilarityIndex, terms } from './similarity';

export type MemoryExample = { text: string; expected: TagFields };
type Corrected = { entryId: string; text: string; before: Tags; after: Tags };

export type TagMemory = {
  personalWords: PersonalWords;
  keywords: KeywordRule[];
  corrected: Corrected[];
  index: SimilarityIndex;
};

/** Similarity at which a corrected entry counts as "nearly the same" and passes its correction on. */
const CARRY_OVER = 0.6;
/** Similarity at which a corrected entry is useful as a worked example for the model. */
const EXAMPLE_MIN = 0.15;
const EXAMPLES = 3;
const EXAMPLE_CHARS = 300;
const MAX = 5;

const textOf = (e: EntryWithTags) => [e.title, e.body].filter(Boolean).join('\n');
const fields = ({ mood, energy, emotions, triggers, people }: Tags): TagFields => ({ mood, energy, emotions, triggers, people });

export function buildMemory(entries: EntryWithTags[], corrections: Correction[]): TagMemory {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const latest = new Map<string, Correction>();
  for (const c of corrections) if (byId.has(c.entryId)) latest.set(c.entryId, c);
  const corrected = [...latest.values()].map((c) => ({
    entryId: c.entryId,
    text: textOf(byId.get(c.entryId)!),
    before: c.before,
    after: c.after,
  }));
  return {
    personalWords: learnPersonalWords(corrections),
    keywords: learnKeywords(corrections, new Map(entries.map((e) => [e.id, textOf(e)]))),
    corrected,
    index: buildIndex(corrected.map((c) => ({ id: c.entryId, text: c.text }))),
  };
}

export const EMPTY_MEMORY: TagMemory = buildMemory([], []);

const find = (memory: TagMemory, id: string) => memory.corrected.find((c) => c.entryId === id)!;

/** The user's most similar corrected entries, with their corrected tags, as worked examples for the model. */
export function memoryExamples(memory: TagMemory, text: string, k = EXAMPLES): MemoryExample[] {
  return similar(memory.index, text, k, EXAMPLE_MIN).map(({ id }) => {
    const c = find(memory, id);
    const t = c.text.length > EXAMPLE_CHARS ? `${c.text.slice(0, EXAMPLE_CHARS)}…` : c.text;
    return { text: t, expected: fields(c.after) };
  });
}

const nearest = (memory: TagMemory, text: string) => similar(memory.index, text, 1, CARRY_OVER)[0];

/** If a corrected entry is nearly the same as this one, apply that correction's emotion and trigger changes. */
export function carryOver(memory: TagMemory, text: string, tags: Tags): Tags {
  const hit = nearest(memory, text);
  if (!hit) return tags;
  const c = find(memory, hit.id);
  const apply = (current: string[], before: string[], after: string[]) => {
    const removed = before.filter((x) => !after.includes(x));
    const added = after.filter((x) => !before.includes(x));
    return [...new Set([...current.filter((x) => !removed.includes(x)), ...added])].slice(0, MAX);
  };
  return {
    ...tags,
    emotions: apply(tags.emotions, c.before.emotions, c.after.emotions),
    triggers: apply(tags.triggers, c.before.triggers, c.after.triggers),
  };
}

/** Applies everything the memory knows after tagging: a near-identical entry's correction, then personal keywords. */
export function remember(memory: TagMemory, text: string, tags: Tags): Tags {
  return applyKeywords(memory.keywords, text, carryOver(memory, text, tags));
}

/** Whether the memory has anything to say about this text (a personal word or keyword in it, or a near-identical corrected entry). */
export function usesMemory(memory: TagMemory, text: string): boolean {
  if (nearest(memory, text)) return true;
  if (memory.keywords.length) {
    const words = new Set(terms(text));
    if (memory.keywords.some((r) => words.has(r.word))) return true;
  }
  const flat = ` ${normalise(text).join(' ')} `;
  return [...memory.personalWords.values()].some((r) => flat.includes(` ${r.phrase} `));
}
