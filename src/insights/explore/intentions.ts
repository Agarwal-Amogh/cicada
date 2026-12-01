// Intentions, unfinished chapters, and intention vs action.
// An intention is a sentence where the writer says what they will, want or
// need to do ("I'll start running", "kal se padhai karunga"). A later entry that
// shares its key words follows it up; one that also says it happened ("did",
// "finally", "ho gaya") marks it done. Nothing here judges: an open intention
// may simply have stopped mattering, and the UI should offer it as a question.
import { addDays } from '@/domain/dates';
import type { DayKey, EntryWithTags, Habit, HabitCheck } from '@/domain/types';

import { normalise } from '../tagger/rules/text';
import { isJournal } from './kinds';
import { phrasesOf } from './themes';

const INTENT =
  /\b(i will|i'll|i am going to|i'm going to|im going to|gonna|i want to|i wanna|i plan to|planning to|i need to|i have to|i should|i must|from tomorrow|starting tomorrow|from monday|this week i|next week i|kal se|karunga|karungi|karna hai|karna padega|karni hai)\b/i;
const DONE =
  /\b(did it|did|done|finished|completed|started|managed|finally|went|submitted|cleared|passed|achieved|kept|kar liya|kar li|ho gaya|ho gayi|kiya|nipta)\b/i;
/** An intention this old with no follow-up counts as an unfinished chapter. */
export const OPEN_AFTER_DAYS = 14;
const FOLLOW_UP_WITHIN_DAYS = 60;
const TEXT = 140;

export type IntentionStatus = 'done' | 'mentioned' | 'open' | 'recent';
export type Intention = {
  entryId: string;
  day: DayKey;
  text: string;
  keyWords: string[];
  status: IntentionStatus;
  followUpId: string | null;
};

const sentences = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);

/** Words that say how or when, not what: they never identify an intention. */
const GENERIC = new Set(
  'ill im ive id dont wont cant start starting stop try trying properly every daily more less pakka sure definitely maybe finally regularly early late soon'.split(' '),
);

const words = (text: string) => [...phrasesOf(text)].filter((p) => !p.includes(' ') && !GENERIC.has(p) && !INTENT.test(p));

/**
 * What the writer means to do: the words after the last intention phrase ("I'll start *running*"),
 * or, in Hinglish where the verb comes last, the words between the intention phrases ("kal se *dsa practice* karunga").
 */
function keyWordsOf(sentence: string): string[] {
  const matches = [...sentence.matchAll(new RegExp(INTENT.source, 'gi'))];
  const last = matches[matches.length - 1];
  const after = words(sentence.slice((last.index ?? 0) + last[0].length));
  if (after.length) return after.slice(0, 6);
  const first = matches[0];
  const start = matches.length > 1 ? (first.index ?? 0) + first[0].length : 0;
  return words(sentence.slice(start, last.index)).slice(0, 6);
}

/** Every intention in the range, oldest first, with whether a later entry followed it up. */
export function intentions(entries: EntryWithTags[], from: DayKey, to: DayKey): Intention[] {
  const journal = entries.filter(isJournal).sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt);
  const out: Intention[] = [];
  for (const e of journal.filter((x) => x.day >= from && x.day <= to)) {
    for (const s of sentences(e.body)) {
      if (!INTENT.test(s) || s.endsWith('?')) continue;
      const keyWords = keyWordsOf(s);
      if (!keyWords.length) continue;
      const later = journal.filter((x) => x.day > e.day && x.day <= addDays(e.day, FOLLOW_UP_WITHIN_DAYS) && x.day <= to);
      const mentions = later.filter((x) => {
        const words = new Set(normalise(x.body));
        return keyWords.some((k) => words.has(k));
      });
      const done = mentions.find((x) => sentences(x.body).some((s2) => DONE.test(s2) && keyWords.some((k) => normalise(s2).includes(k))));
      const status: IntentionStatus = done ? 'done' : mentions.length ? 'mentioned' : e.day <= addDays(to, -OPEN_AFTER_DAYS) ? 'open' : 'recent';
      out.push({
        entryId: e.id,
        day: e.day,
        text: s.length > TEXT ? `${s.slice(0, TEXT).replace(/\s+\S*$/, '')}…` : s,
        keyWords,
        status,
        followUpId: (done ?? mentions[mentions.length - 1])?.id ?? null,
      });
    }
  }
  return out;
}

// ---------- unfinished chapters ----------

export type LowNote = { trigger: string; lastDay: DayKey; entryIds: string[] };
export type UnfinishedChapters = {
  /** Things the writer meant to do that were never mentioned again. */
  intentions: Intention[];
  /** Worries that came up 3+ times and were last written about on a hard day, then not again for two weeks. */
  lowNotes: LowNote[];
};

export function unfinishedChapters(entries: EntryWithTags[], from: DayKey, to: DayKey): UnfinishedChapters {
  const tagged = entries.filter((e) => isJournal(e) && e.tags && e.day >= from && e.day <= to).sort((a, b) => a.day.localeCompare(b.day));
  const lowNotes: LowNote[] = [];
  for (const trigger of new Set(tagged.flatMap((e) => e.tags!.triggers))) {
    const about = tagged.filter((e) => e.tags!.triggers.includes(trigger));
    const last = about[about.length - 1];
    if (about.length >= 3 && last.tags!.mood <= -1 && last.day <= addDays(to, -OPEN_AFTER_DAYS)) {
      lowNotes.push({ trigger, lastDay: last.day, entryIds: about.map((e) => e.id) });
    }
  }
  return {
    intentions: intentions(entries, from, to).filter((i) => i.status === 'open').reverse(),
    lowNotes: lowNotes.sort((a, b) => b.lastDay.localeCompare(a.lastDay)),
  };
}

// ---------- intention vs action ----------

export type HabitFollowThrough = { habitId: string; name: string; trackedDays: number; doneDays: number; rate: number };
export type IntentionVsAction = {
  /** What happened to the intentions written in the range. */
  said: { total: number; done: number; mentioned: number; open: number; recent: number };
  /** Habits: days they were tracked against days they were done. */
  habits: HabitFollowThrough[];
};

function daysInclusive(a: DayKey, b: DayKey): number {
  let n = 0;
  for (let d = a; d <= b; d = addDays(d, 1)) n++;
  return n;
}

export function intentionVsAction(entries: EntryWithTags[], from: DayKey, to: DayKey, habits?: { habits: Habit[]; checks: HabitCheck[] }): IntentionVsAction {
  const list = intentions(entries, from, to);
  const count = (s: IntentionStatus) => list.filter((i) => i.status === s).length;
  const follow = (habits?.habits ?? []).flatMap((h) => {
    const start = h.createdDay > from ? h.createdDay : from;
    if (start > to) return [];
    const trackedDays = daysInclusive(start, to);
    const doneDays = new Set((habits?.checks ?? []).filter((c) => c.habitId === h.id && c.day >= start && c.day <= to).map((c) => c.day)).size;
    return [{ habitId: h.id, name: h.name, trackedDays, doneDays, rate: Math.round((doneDays / trackedDays) * 100) / 100 }];
  });
  return {
    said: { total: list.length, done: count('done'), mentioned: count('mentioned'), open: count('open'), recent: count('recent') },
    habits: follow.sort((a, b) => b.rate - a.rate),
  };
}
