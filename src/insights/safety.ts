import { addDays } from '@/domain/dates';
import type { DayKey, EntryWithTags } from '@/domain/types';

// Crisis support (Vision: "Crisis words show helplines"). If a recent entry
// mentions self-harm or not wanting to live, Cicada quietly offers a helpline.
// It never diagnoses, never reacts in the moment of writing, and never tells
// anyone: the check runs on the phone, on the text the user already saved.
//
// Phrases, not single words, so "dying to see the movie" or "this killed me"
// don't trigger it. Includes common Hinglish. When in doubt, offering help to
// someone who didn't need it costs little; missing someone who did costs a lot.

const PHRASES = [
  // English
  /\bkill(ing)? myself\b/,
  /\bend(ing)? (it all|my life|everything)\b/,
  /\btake my (own )?life\b/,
  /\bsuicid(e|al)\b/,
  /\bwant(ed)? to die\b/,
  /\bwish i (was|were) dead\b/,
  /\bbetter off (dead|without me)\b/,
  /\bno (reason|point) (to|in) (live|living|go on|going on)\b/,
  /\bdon'?t want to (live|be alive|exist)( anymore)?\b/,
  /\bself[- ]?harm\b/,
  /\bhurt(ing)? myself\b/,
  /\bcut(ting)? myself\b/,
  /\bcan'?t (go on|do this) anymore\b/,
  // Hinglish
  /\bmar(na)? jaana? chah(ta|ti)\b/,
  /\bmarna chah(ta|ti)\b/,
  /\bkhudkushi\b/,
  /\bjeena nahi chah(ta|ti)\b/,
  /\bzinda nahi rehna\b/,
];

/** Whether a piece of writing mentions self-harm or not wanting to live. */
export function mentionsCrisis(text: string): boolean {
  const t = text.toLowerCase().replace(/[’‘]/g, "'");
  return PHRASES.some((p) => p.test(t));
}

/** How far back an entry can be for the card to show. */
export const SUPPORT_DAYS = 3;

/**
 * The most recent entry from the last few days that mentions a crisis and
 * that the user hasn't already said "not now" to. Null if none.
 */
export function entryNeedingSupport(
  entries: EntryWithTags[],
  today: DayKey,
  dismissed: Set<string>,
): EntryWithTags | null {
  const from = addDays(today, -(SUPPORT_DAYS - 1));
  return (
    entries.find(
      (e) => e.day >= from && e.day <= today && !dismissed.has(e.id) && mentionsCrisis(`${e.title ?? ''} ${e.body}`),
    ) ?? null
  );
}

/** India's national tele-mental-health line (Government of India), free and 24×7. */
export const HELPLINE = { name: 'Tele-MANAS', number: '14416', alt: '1-800-891-4416' } as const;
export const EMERGENCY_NUMBER = '112';
