import type { PersonalWords } from '../memory/personalWords';
import { EMOTIONS, TRIGGERS } from '../vocabulary';
import { RELATIONS } from './people';
import { BOUNDARY, findPhrases, normalise } from './text';

// Whose feeling is it? A feeling belongs to someone else when the nearest
// person before it (a name, "she", "uski mummy", "Arjun ne") is its subject and
// no first-person word ("I", "me", "mujhe") comes after that person.
const THIRD = new Set(['he', 'she', 'they', 'his', 'their', 'woh', 'wo', 'usne', 'uska', 'uski', 'uske', 'unka', 'unki', 'unke', 'unhone', ...Object.keys(RELATIONS)]);
const FIRST = new Set(['i', 'im', 'me', 'my', 'myself', 'mujhe', 'main', 'mai', 'mera', 'meri', 'mere', 'maine', 'hum', 'humne']);
// A person right after these, or right before the second set, is an object ("with Meera", "Meera ke saath"), not the one feeling.
const OBJECT_BEFORE = new Set(['with', 'at', 'to', 'for', 'about', 'from', 'told', 'called', 'met', 'texted']);
const OBJECT_AFTER = new Set(['se', 'ko', 'ke', 'ki', 'ka', 'saath']);
const SUBJECT_WINDOW = 4;

// Negators before a match (English and Hinglish), and after it (Hinglish puts
// "nahi" after the word: "khush nahi hoon").
const NEG_BEFORE = new Set(['not', 'never', 'no', 'dont', 'didnt', 'isnt', 'wasnt', 'without', 'nahi', 'na', 'mat']);
// Only "nahi" after a word negates it; a trailing "na" is a question tag ("khush hoon na?").
const NEG_AFTER = new Set(['nahi']);
const INTENSIFIERS = new Set(['very', 'so', 'really', 'too', 'extremely', 'super', 'bahut', 'itna', 'itni', 'ekdum', 'kaafi', 'bilkul']);
const MAX = 5;

const emotionPhrases = new Map(EMOTIONS.flatMap((e) => e.synonyms.map((s) => [s, e.word] as [string, string])));
const triggerPhrases = new Map(TRIGGERS.flatMap((t) => t.synonyms.map((s) => [s, t.word] as [string, string])));
const weights = new Map(EMOTIONS.map((e) => [e.word, e]));

/** Rounds half away from zero, and never returns -0. */
export function roundAway(x: number): number {
  const r = Math.sign(x) * Math.round(Math.abs(x));
  return r === 0 ? 0 : r;
}
const clamp = (x: number) => Math.max(-2, Math.min(2, x));

/** Up to n tokens just before start, stopping at a sentence or clause end. */
function before(tokens: string[], start: number, n: number) {
  const out: string[] = [];
  for (let i = start - 1; i >= 0 && i >= start - n && tokens[i] !== BOUNDARY; i--) out.unshift(tokens[i]);
  return out;
}

/** Up to n tokens from end onwards, stopping at a sentence or clause end. */
function after(tokens: string[], end: number, n: number) {
  const out: string[] = [];
  for (let i = end; i < tokens.length && i < end + n && tokens[i] !== BOUNDARY; i++) out.push(tokens[i]);
  return out;
}

/** Which words in the entry led to a tag. */
export type Evidence = { tag: string; words: string };

/** One pass over the entry that yields the tags and the words behind each. */
function analyse(text: string, others: string[], personal?: PersonalWords) {
  const tokens = normalise(text);
  const names = new Set(others.map((o) => o.toLowerCase()));
  const someoneElses = (start: number) => {
    let third = -1;
    let first = -1;
    for (let i = Math.max(0, start - SUBJECT_WINDOW); i < start; i++) {
      const t = tokens[i];
      if (t === BOUNDARY) {
        third = -1;
        first = -1;
        continue;
      }
      if (FIRST.has(t)) first = i;
      else if ((THIRD.has(t) || names.has(t)) && !OBJECT_BEFORE.has(tokens[i - 1]) && !OBJECT_AFTER.has(tokens[i + 1])) third = i;
    }
    return third >= 0 && third > first;
  };
  // "pata nahi kyun" / "na jaane kyun" mean "don't know why", not "not".
  const idiom = (i: number) => ['kyun', 'kyu', 'jaane'].includes(tokens[i + 1]) || tokens[i - 1] === 'pata';
  const negatorBefore = (start: number) => {
    for (let i = start - 1; i >= 0 && i >= start - 3 && tokens[i] !== BOUNDARY; i--) {
      if (NEG_BEFORE.has(tokens[i]) && !idiom(i)) return true;
    }
    return false;
  };
  const negated = (start: number, end: number) =>
    negatorBefore(start) || after(tokens, end, 2).some((t) => NEG_AFTER.has(t));
  const intense = (start: number) => before(tokens, start, 2).some((t) => INTENSIFIERS.has(t));
  const words = (start: number, end: number) => tokens.slice(start, end).join(' ');

  let mood = 0;
  let energy = 0;
  const emotions: Evidence[] = [];
  // The user's own meaning of a word, learned from their corrections, comes before the shared vocabulary.
  const personalTag = (kind: 'emotion' | 'trigger', value: string, phrase: string): string | null => {
    const rule = personal?.get(`${kind}:${phrase}`);
    return rule ? rule.target : value;
  };

  for (const m of findPhrases(tokens, emotionPhrases)) {
    if (someoneElses(m.start)) continue;
    const tag = personalTag('emotion', m.value, words(m.start, m.end));
    if (tag === null) continue;
    const w = weights.get(tag)!;
    const k = intense(m.start) ? 1.5 : 1;
    if (negated(m.start, m.end)) {
      mood += w.mood * -0.5 * k;
      continue;
    }
    mood += w.mood * k;
    energy += w.energy * k;
    if (!emotions.some((e) => e.tag === tag) && emotions.length < MAX) emotions.push({ tag, words: words(m.start, m.end) });
  }

  const triggers: Evidence[] = [];
  for (const m of findPhrases(tokens, triggerPhrases)) {
    if (negated(m.start, m.end)) continue;
    const tag = personalTag('trigger', m.value, words(m.start, m.end));
    if (tag === null) continue;
    if (!triggers.some((t) => t.tag === tag) && triggers.length < MAX) triggers.push({ tag, words: words(m.start, m.end) });
  }

  return { mood: clamp(roundAway(mood)), energy: clamp(roundAway(energy)), emotions, triggers };
}

/**
 * Emotions, triggers, mood and energy from word lists, negation and intensity.
 * `others` are lower-case names of people the entry mentions, so their feelings aren't counted as the writer's.
 */
export function feelings(text: string, others: string[] = [], personal?: PersonalWords) {
  const a = analyse(text, others, personal);
  return { mood: a.mood, energy: a.energy, emotions: a.emotions.map((e) => e.tag), triggers: a.triggers.map((t) => t.tag) };
}

/** The words behind each emotion and trigger, so the app can show why it tagged an entry. Computed on demand; nothing extra is stored. */
export function explain(text: string, others: string[] = [], personal?: PersonalWords): { emotions: Evidence[]; triggers: Evidence[] } {
  const a = analyse(text, others, personal);
  return { emotions: a.emotions, triggers: a.triggers };
}
