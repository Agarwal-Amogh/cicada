import { EMOTIONS, TRIGGERS } from '../vocabulary';

/** Relation words → the canonical name stored in tags. */
export const RELATIONS: Record<string, string> = {
  mum: 'Mum', mom: 'Mum', mummy: 'Mum', maa: 'Mum',
  dad: 'Dad', papa: 'Dad',
  didi: 'Didi', bhaiya: 'Bhaiya',
  roommate: 'roommate', boss: 'boss',
};
// A capitalised word right after one of these, or right before one of the
// second set (Hinglish: "Arjun ne", "Meera se"), is taken as a name.
const CUE_BEFORE = new Set(['with', 'at', 'told', 'called', 'met', 'texted', 'and']);
const CUE_AFTER = new Set(['ne', 'se', 'ko', 'ke', 'ki', 'ka', 'pe', 'aur', 'bhaiya', 'di', 'said', 'says', 'texted', 'called', 'and', 'got', 'posted', 'keeps', 'lent']);
const STOP = new Set([
  'i', 'im', 'me', 'my', 'we', 'he', 'she', 'they', 'it', 'the', 'a', 'an', 'this', 'that', 'then', 'but', 'so', 'also',
  'today', 'tonight', 'yesterday', 'tomorrow', 'god', 'sir', 'maam', 'class', 'lab',
  'aaj', 'kal', 'abhi', 'bas', 'phir', 'pehle', 'yaar', 'nani', 'nana', 'dadi', 'dada',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'instagram', 'youtube', 'twitter', 'whatsapp', 'netflix', 'google',
]);
const VOCAB = new Set([...EMOTIONS, ...TRIGGERS].flatMap((v) => [v.word, ...v.synonyms]));
const MAX = 5;

/** People an entry mentions: known names, relations, and new names after cue words. */
export function people(text: string, knownPeople: string[]): string[] {
  const out: string[] = [];
  const add = (name: string) => {
    if (out.length < MAX && !out.some((n) => n.toLowerCase() === name.toLowerCase())) out.push(name);
  };
  const raw = text.split(/[^A-Za-z]+/).filter(Boolean);
  const lower = raw.map((t) => t.toLowerCase());

  for (const name of knownPeople) {
    if (lower.includes(name.toLowerCase())) add(name);
  }
  for (const t of lower) if (RELATIONS[t]) add(RELATIONS[t]);
  raw.forEach((t, i) => {
    const l = lower[i];
    if (!/^[A-Z][a-z]{1,}$/.test(t) || STOP.has(l) || RELATIONS[l] || VOCAB.has(l)) return;
    const before = i > 0 && CUE_BEFORE.has(lower[i - 1]);
    const after = i + 1 < lower.length && CUE_AFTER.has(lower[i + 1]);
    if (before || after) add(t);
  });
  return out;
}
