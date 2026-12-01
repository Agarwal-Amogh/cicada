// Personal keywords: what the user keeps ADDING. If they add the same feeling
// or trigger to 3+ entries sharing a word, and to at least two thirds of the
// entries with that word that they corrected, Cicada learns "interview ->
// anxious" for them and adds it from then on. (Personal words handle swaps;
// this handles feelings the rules keep missing.)
import type { Correction, Tags } from '@/domain/types';

import { terms } from './similarity';

export type KeywordRule = { word: string; kind: 'emotion' | 'trigger'; tag: string; votes: number; of: number };

const MIN_VOTES = 3;
const MIN_SHARE = 2 / 3;
const MAX = 5;

/** Learns keyword rules from corrections; `texts` maps entry id to its text. Only the latest correction per entry counts. */
export function learnKeywords(corrections: Correction[], texts: Map<string, string>): KeywordRule[] {
  const latest = new Map<string, Correction>();
  for (const c of corrections) if (texts.has(c.entryId)) latest.set(c.entryId, c);

  const seen = new Map<string, number>(); // word -> corrected entries containing it
  const added = new Map<string, number>(); // `${word}|${kind}|${tag}` -> entries where the user added it
  for (const c of latest.values()) {
    const words = new Set(terms(texts.get(c.entryId)!));
    for (const w of words) seen.set(w, (seen.get(w) ?? 0) + 1);
    for (const kind of ['emotion', 'trigger'] as const) {
      const field = kind === 'emotion' ? 'emotions' : 'triggers';
      for (const tag of c.after[field].filter((x) => !c.before[field].includes(x))) {
        for (const w of words) added.set(`${w}|${kind}|${tag}`, (added.get(`${w}|${kind}|${tag}`) ?? 0) + 1);
      }
    }
  }

  const rules: KeywordRule[] = [];
  for (const [key, votes] of added) {
    const [word, kind, tag] = key.split('|') as [string, KeywordRule['kind'], string];
    const of = seen.get(word) ?? votes;
    if (votes >= MIN_VOTES && votes / of >= MIN_SHARE) rules.push({ word, kind, tag, votes, of });
  }
  return rules.sort((a, b) => b.votes - a.votes || a.word.localeCompare(b.word));
}

/** Adds the user's keyword tags that apply to this text and are missing. Returns the same object when nothing applies. */
export function applyKeywords(rules: KeywordRule[], text: string, tags: Tags): Tags {
  if (!rules.length) return tags;
  const words = new Set(terms(text));
  const emotions = [...tags.emotions];
  const triggers = [...tags.triggers];
  let changed = false;
  for (const r of rules) {
    if (!words.has(r.word)) continue;
    const list = r.kind === 'emotion' ? emotions : triggers;
    if (!list.includes(r.tag) && list.length < MAX) {
      list.push(r.tag);
      changed = true;
    }
  }
  return changed ? { ...tags, emotions, triggers } : tags;
}
