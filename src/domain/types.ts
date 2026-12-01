// Cicada's core records. Names follow the vault glossary (Domain/Glossary.md):
// an Entry is what the user writes, Tags are what the on-device model pulls
// from it, and a day's Signals are what the body and phone did.

/** A local calendar day, `YYYY-MM-DD`. */
export type DayKey = string;

export type Entry = {
  id: string;
  /** When it was written, ms since epoch. */
  createdAt: number;
  /** The local day it belongs to. */
  day: DayKey;
  title: string | null;
  body: string;
  /** The optional one-tap mood on save, 1 (rough) to 5 (great). */
  mood: number | null;
  /** `seed` marks the sample month; `user` is real writing. */
  source: 'user' | 'seed';
  /** When it was moved to Recently Deleted, ms since epoch. Null while it's in the journal. */
  deletedAt?: number | null;
  /** What kind of writing this is; missing means an ordinary journal entry. */
  kind?: EntryKind;
  /** Letters to your future self: the day the letter opens. Until then it stays sealed. */
  revealOn?: DayKey | null;
  /** Decision journal: the decision entry this one reports the outcome of. */
  followsUp?: string | null;
};

/**
 * journal: ordinary entries (patterns are built from these and from decisions).
 * dream: dream journal, explored on its own and never mixed into mood patterns.
 * decision: a decision and the reasoning behind it; a later entry with followsUp records how it turned out.
 * letter: a letter to your future self, sealed until revealOn.
 */
export type EntryKind = 'journal' | 'dream' | 'decision' | 'letter';

export type Tags = {
  /** How the entry feels, -2 (very negative) to 2 (very positive). */
  mood: number;
  /** How much energy it carries, -2 (drained) to 2 (wired). */
  energy: number;
  emotions: string[];
  triggers: string[];
  people: string[];
  /** Which tagger produced these (`seed`, `rules`, or a model name). */
  tagger: string;
};

export type EntryWithTags = Entry & { tags: Tags | null };

/**
 * One day's body and phone data. Sleep belongs to the day you woke up.
 * Any field can be missing: no watch means no heart rate.
 */
export type DaySignals = {
  day: DayKey;
  sleepMinutes: number | null;
  /** Where sleep came from: a watch, or estimated from phone use. */
  sleepSource: 'watch' | 'phone-estimate' | null;
  /** Went to bed, ms since epoch. */
  bedAt: number | null;
  /** Woke up, ms since epoch. */
  wakeAt: number | null;
  steps: number | null;
  restingHeartRate: number | null;
  hrv: number | null;
  screenMinutes: number | null;
  /** Phone use between midnight and falling asleep. */
  lateScreenMinutes: number | null;
  socialMinutes: number | null;
  unlocks: number | null;
  source: 'seed' | 'device';
};

/** A daily habit the user ticks off (vault Decision 0011). */
export type Habit = {
  id: string;
  name: string;
  /** The day it was added. Days before it count as "not tracked", never as "skipped". */
  createdDay: DayKey;
  sort: number;
};

/** One tick: the habit was done on that day. */
export type HabitCheck = { habitId: string; day: DayKey };
