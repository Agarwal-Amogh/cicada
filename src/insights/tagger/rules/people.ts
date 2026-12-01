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
const CUE_BEFORE = new Set(['with', 'told', 'called', 'met', 'texted', 'and']);
// "at" names a person only after a verb aimed at someone ("snapped at Arjun"), not a place ("dinner at Dominos").
const AT_VERBS = new Set(['snapped', 'shouted', 'yelled', 'angry', 'mad', 'laughed', 'smiled', 'screamed', 'annoyed', 'irritated']);
// At the start of a sentence any noun is capitalised, so only a strong cue counts there
// ("Arjun ne", "Kavya told", "Riya and I"); "College se", "Lecture got" are not people.
// Verbs that need a person doing them ("Amog came over", "Riya saved the day"); not "made" or "was", which things do too.
const PERSON_VERBS = ['came', 'saved', 'visited', 'helped', 'messaged', 'invited', 'hugged', 'asked', 'replied', 'apologised', 'apologized', 'cooked', 'smiled', 'laughed', 'cried', 'shouted', 'yelled', 'promised', 'introduced'];
const STRONG_AFTER = new Set(['ne', 'said', 'says', 'told', 'texted', 'called', 'posted', 'keeps', 'lent', 'didn', ...PERSON_VERBS]);
const CUE_AFTER = new Set(['ne', 'se', 'ko', 'ke', 'ki', 'ka', 'pe', 'aur', 'bhaiya', 'di', 'said', 'says', 'texted', 'called', 'and', 'got', 'posted', 'keeps', 'lent', ...PERSON_VERBS]);
const STOP = new Set([
  'i', 'im', 'me', 'my', 'we', 'he', 'she', 'they', 'it', 'the', 'a', 'an', 'this', 'that', 'then', 'but', 'so', 'also',
  // Words that open a sentence and are never names ("Finally said sorry to Camila").
  'finally', 'honestly', 'actually', 'maybe', 'still', 'just', 'again', 'every', 'everyone', 'someone', 'nobody', 'after', 'before',
  'when', 'while', 'because', 'okay', 'ok', 'oh', 'well', 'sadly', 'luckily', 'hopefully', 'basically', 'literally', 'seriously',
  'suddenly', 'later', 'now', 'first', 'next', 'last', 'both', 'all', 'nothing', 'everything', 'somehow', 'anyway', 'thankfully',
  'today', 'tonight', 'yesterday', 'tomorrow', 'god', 'sir', 'maam', 'class', 'lab',
  'aaj', 'kal', 'abhi', 'bas', 'phir', 'pehle', 'yaar', 'nani', 'nana', 'dadi', 'dada',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'instagram', 'youtube', 'twitter', 'whatsapp', 'netflix', 'google',
  'college', 'hostel', 'lecture', 'canteen', 'library', 'mess', 'campus', 'school', 'results', 'coffee', 'maggi',
  'dinner', 'lunch', 'breakfast', 'gym', 'metro', 'exam', 'office', 'home', 'ghar',
]);
const VOCAB = new Set([...EMOTIONS, ...TRIGGERS].flatMap((v) => [v.word, ...v.synonyms]));
const MAX = 5;

/** A word that could be a person's name (capitalised, not a common word, relation or feeling). */
const nameLike = (t: string) => /^[A-Z][a-z]{1,}$/.test(t) && !STOP.has(t.toLowerCase()) && !RELATIONS[t.toLowerCase()] && !VOCAB.has(t.toLowerCase());

/** People an entry mentions: known names, relations, and new names after cue words. */
export function people(text: string, knownPeople: string[]): string[] {
  const out: string[] = [];
  const add = (name: string) => {
    if (out.length < MAX && !out.some((n) => n.toLowerCase() === name.toLowerCase())) out.push(name);
  };
  // Words, with a flag for the first word of each sentence.
  const raw: string[] = [];
  const sentenceStart: boolean[] = [];
  let atStart = true;
  for (const part of text.match(/[A-Za-z]+|[.!?\n]+/g) ?? []) {
    if (/^[.!?\n]+$/.test(part)) {
      atStart = true;
      continue;
    }
    raw.push(part);
    sentenceStart.push(atStart);
    atStart = false;
  }
  const lower = raw.map((t) => t.toLowerCase());

  // A remembered "name" that is really a common word ("College") is ignored.
  for (const name of knownPeople) {
    const l = name.toLowerCase();
    if (!STOP.has(l) && !VOCAB.has(l) && lower.includes(l)) add(name);
  }
  for (const t of lower) if (RELATIONS[t]) add(RELATIONS[t]);
  raw.forEach((t, i) => {
    if (!nameLike(t)) return;
    const prev = sentenceStart[i] ? undefined : lower[i - 1];
    const next = lower[i + 1];
    const andName = next === 'and' && (lower[i + 2] === 'i' || (raw[i + 2] !== undefined && nameLike(raw[i + 2])));
    const before = prev !== undefined && (CUE_BEFORE.has(prev) || (prev === 'at' && AT_VERBS.has(lower[i - 2])));
    const after = sentenceStart[i] ? STRONG_AFTER.has(next) || andName : CUE_AFTER.has(next);
    if (before || after) add(t);
  });
  return out;
}
