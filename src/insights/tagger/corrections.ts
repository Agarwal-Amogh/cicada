// The user's corrections to an entry's tags. A correction is the user's own
// word about their own day, so it always wins: it is saved with tagger 'user',
// and the AI never overwrites it (see runTagger). Insights are computed from
// the tags each time, so they follow a correction straight away.
import type { JournalStore } from '@/data/store';
import type { Tags } from '@/domain/types';

import { explain, roundAway } from './rules/feelings';
import type { TagFields } from './types';
import { toEmotion, toTrigger } from './vocabulary';

/** `tags.tagger` for tags the user corrected. */
export const USER_TAGGER = 'user';

const MAX = 5;
const NEUTRAL: TagFields = { mood: 0, energy: 0, emotions: [], triggers: [], people: [] };

const score = (x: number) => Math.max(-2, Math.min(2, roundAway(x)));

function words(list: string[], map: (s: string) => string | null): string[] {
  const out: string[] = [];
  for (const s of list) {
    const w = map(s);
    if (w && !out.includes(w) && out.length < MAX) out.push(w);
  }
  return out;
}

/** A person's name as the user typed it: letters and spaces only, trimmed, no duplicates. */
const personName = (s: string) => {
  const name = s.trim().replace(/\s+/g, ' ');
  return /^[\p{L}][\p{L} ]{0,30}$/u.test(name) ? name : null;
};

/** The current tags with the user's changes applied and checked. */
export function applyCorrection(current: Tags | null, changes: Partial<TagFields>): Tags {
  const base: TagFields = current ? { ...current } : { ...NEUTRAL, emotions: [], triggers: [], people: [] };
  const out: TagFields = { ...base };
  if (changes.mood !== undefined && Number.isFinite(changes.mood)) out.mood = score(changes.mood);
  if (changes.energy !== undefined && Number.isFinite(changes.energy)) out.energy = score(changes.energy);
  if (changes.emotions) out.emotions = words(changes.emotions, toEmotion);
  if (changes.triggers) out.triggers = words(changes.triggers, toTrigger);
  if (changes.people) {
    const people = words(changes.people, personName);
    out.people = people.filter((p, i) => people.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i);
  }
  const { mood, energy, emotions, triggers, people } = out;
  return { mood, energy, emotions, triggers, people, tagger: USER_TAGGER };
}

/** Saves the user's correction to one entry's tags and returns the saved tags. */
export async function correctTags(
  store: Pick<JournalStore, 'listEntries' | 'saveTags' | 'logCorrection' | 'transaction'>,
  entryId: string,
  changes: Partial<TagFields>,
): Promise<Tags> {
  const entry = (await store.listEntries()).find((e) => e.id === entryId);
  if (!entry) throw new Error('No such entry');
  const before = entry.tags ?? { ...NEUTRAL, emotions: [], triggers: [], people: [], tagger: 'none' };
  const tags = applyCorrection(entry.tags, changes);
  // The words behind the old emotions and triggers, so the memory can learn what this user means by them.
  const text = [entry.title, entry.body].filter(Boolean).join('\n');
  const found = explain(text, before.people.map((p) => p.toLowerCase()));
  const evidence = [...found.emotions, ...found.triggers];
  await store.transaction(async () => {
    await store.saveTags(entryId, tags);
    await store.logCorrection({ entryId, createdAt: Date.now(), before, after: tags, evidence });
  });
  return tags;
}

/** True when the user has corrected this entry, so no tagger may overwrite its tags. */
export async function isCorrected(store: Pick<JournalStore, 'listEntries'>, entryId: string): Promise<boolean> {
  const entry = (await store.listEntries()).find((e) => e.id === entryId);
  return entry?.tags?.tagger === USER_TAGGER;
}
