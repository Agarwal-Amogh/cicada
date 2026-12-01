// Emotional recovery: how long difficult feelings tend to last in someone's
// journal. A spell runs from the first written day with the feeling to the next
// written day without it (calendar days between). A spell still going when the
// journal ends is left out: not knowing is not the same as feeling better.
import { startOfDay } from '@/domain/dates';
import type { DayKey, EntryWithTags } from '@/domain/types';

import { type Day, itemId, writtenDays } from './days';

/** Difficult feelings (tired, exhausted and bored are left out: they're states, not hurts). */
export const HARD = [
  'anxious', 'scared', 'stressed', 'overwhelmed', 'sad', 'hurt', 'lonely', 'disappointed',
  'confused', 'jealous', 'ashamed', 'frustrated', 'irritated', 'angry', 'guilty',
];
const MIN_SPELLS = 3;

export type Recovery = {
  emotion: string;
  /** Finished spells, how long one typically lasted (median days), and how many lasted no longer than that. */
  spells: number;
  typicalDays: number;
  withinTypical: number;
  /** The entry that started each spell. */
  receipts: string[];
};
export type RecoveryReport = { feelings: Recovery[]; anyHard: Omit<Recovery, 'emotion'> | null };

const daysApart = (a: DayKey, b: DayKey) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86_400_000);

function spellsOf(days: Day[], has: (d: Day) => boolean) {
  const out: { start: Day; length: number }[] = [];
  let start: Day | null = null;
  for (const d of days) {
    if (has(d)) start ??= d;
    else if (start) {
      out.push({ start, length: daysApart(start.day, d.day) });
      start = null;
    }
  }
  return out; // a spell still open at the end is dropped
}

function summarise(spells: { start: Day; length: number }[], firstReceipt: (d: Day) => string | undefined) {
  if (spells.length < MIN_SPELLS) return null;
  const lengths = spells.map((s) => s.length).sort((a, b) => a - b);
  const typicalDays = lengths[Math.floor((lengths.length - 1) / 2)];
  return {
    spells: spells.length,
    typicalDays,
    withinTypical: lengths.filter((l) => l <= typicalDays).length,
    receipts: spells.flatMap((s) => firstReceipt(s.start) ?? []),
  };
}

export function recovery(entries: EntryWithTags[], from: DayKey, to: DayKey): RecoveryReport {
  const days = writtenDays(entries, from, to);
  const feelings: Recovery[] = [];
  for (const emotion of HARD) {
    const id = itemId('emotion', emotion);
    const s = summarise(spellsOf(days, (d) => d.items.has(id)), (d) => d.receipts.get(id)?.[0]);
    if (s) feelings.push({ emotion, ...s });
  }
  feelings.sort((a, b) => b.spells - a.spells || a.emotion.localeCompare(b.emotion));

  const hardIds = HARD.map((h) => itemId('emotion', h));
  const anyHard = summarise(
    spellsOf(days, (d) => hardIds.some((id) => d.items.has(id))),
    (d) => hardIds.map((id) => d.receipts.get(id)?.[0]).find(Boolean),
  );
  return { feelings, anyHard };
}
