import { EMOTIONS, TRIGGERS } from '../vocabulary';
import { findPhrases, normalise } from './text';

// Negators before a match (English and Hinglish), and after it (Hinglish puts
// "nahi" after the word: "khush nahi hoon").
const NEG_BEFORE = new Set(['not', 'never', 'no', 'dont', 'didnt', 'isnt', 'wasnt', 'without', 'nahi', 'na', 'mat']);
const NEG_AFTER = new Set(['nahi', 'na']);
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

function window(tokens: string[], from: number, to: number) {
  return tokens.slice(Math.max(0, from), Math.max(0, to));
}

/** Emotions, triggers, mood and energy from word lists, negation and intensity. */
export function feelings(text: string) {
  const tokens = normalise(text);
  const negated = (start: number, end: number) =>
    window(tokens, start - 3, start).some((t) => NEG_BEFORE.has(t)) ||
    window(tokens, end, end + 2).some((t) => NEG_AFTER.has(t));
  const intense = (start: number) => window(tokens, start - 2, start).some((t) => INTENSIFIERS.has(t));

  let mood = 0;
  let energy = 0;
  const emotions: string[] = [];
  for (const m of findPhrases(tokens, emotionPhrases)) {
    const w = weights.get(m.value)!;
    const k = intense(m.start) ? 1.5 : 1;
    if (negated(m.start, m.end)) {
      mood += w.mood * -0.5 * k;
      continue;
    }
    mood += w.mood * k;
    energy += w.energy * k;
    if (!emotions.includes(m.value) && emotions.length < MAX) emotions.push(m.value);
  }

  const triggers: string[] = [];
  for (const m of findPhrases(tokens, triggerPhrases)) {
    if (negated(m.start, m.end)) continue;
    if (!triggers.includes(m.value) && triggers.length < MAX) triggers.push(m.value);
  }

  return { mood: clamp(roundAway(mood)), energy: clamp(roundAway(energy)), emotions, triggers };
}
