// Emotional DNA: a profile of how this person tends to feel, built only from
// what repeats in their own journal. It is a summary of evidence, not a
// personality type: every line has its days and entries, and it changes as
// they write. People appear only on the lifting side (Cicada never blames a person).
import type { DayKey, EntryWithTags } from '@/domain/types';

import type { HabitInput } from '../dailyRows';
import { LEARNING_DAYS } from '../learning';
import { MIN_STRENGTH } from '../patterns';
import { type Day, type ItemKind, itemKind, mean, round1, writtenDays } from './days';
import { energyMap } from './energyMap';
import { isJournal } from './kinds';
import { mixedFeelings } from './mixedFeelings';
import { recovery } from './recovery';

const MIN_WRITTEN_DAYS = LEARNING_DAYS;
const MIN_DAYS = 3;
const MIN_GAP = 0.8;
const MIN_HELD = 0.66;

export type MoodLink = { id: string; kind: ItemKind; label: string; days: number; mood: number; otherMood: number; entryIds: string[] };

export type EmotionalProfile =
  | { ready: false; writtenDays: number; needDays: number }
  | {
      ready: true;
      writtenDays: number;
      /** Feelings on the most days, with their share of written days (0..1). */
      feelings: { emotion: string; share: number }[];
      /** People, situations and habits that come with clearly better days. */
      lifts: MoodLink[];
      /** Situations and habits that come with clearly harder days (never people). */
      weighs: MoodLink[];
      /** What comes with energised days. */
      energisers: string[];
      /** How long a hard spell typically lasts, in days (null if too few spells). */
      recoveryDays: number | null;
      /** The mixed feeling that comes up most, if any repeats. */
      mixed: { good: string; hard: string; about: string | null } | null;
    };

/** Items whose days have a clearly different mood from the other written days. */
export function moodLinks(days: Day[], habitName: Map<string, string> = new Map()): MoodLink[] {
  const rated = days.filter((d) => d.mood !== null);
  const ids = new Set(rated.flatMap((d) => [...d.items]).filter((id) => itemKind(id) !== 'emotion'));
  const out: (MoodLink & { strength: number })[] = [];
  for (const id of ids) {
    const inside = rated.filter((d) => d.items.has(id));
    const outside = rated.filter((d) => !d.items.has(id));
    if (inside.length < MIN_DAYS || outside.length < MIN_DAYS) continue;
    const a = mean(inside.map((d) => d.mood!))!;
    const b = mean(outside.map((d) => d.mood!))!;
    if (Math.abs(a - b) < MIN_GAP) continue;
    // Same bar as the pattern finder (patterns.ts), so the profile never claims what the patterns would not:
    // a day holds only if it was clearly good (>= 1) or clearly rough (<= -1), and the link must be strong enough.
    const held = inside.filter((d) => (a > b ? d.mood! >= 1 : d.mood! <= -1)).length;
    if (held / inside.length < MIN_HELD) continue;
    if (Math.abs(a - b) * (held / inside.length) * Math.sqrt(inside.length) < MIN_STRENGTH) continue;
    const kind = itemKind(id);
    const value = id.slice(id.indexOf(':') + 1);
    out.push({
      id,
      kind,
      label: kind === 'habit' ? (habitName.get(value) ?? value) : value,
      days: inside.length,
      mood: round1(a),
      otherMood: round1(b),
      entryIds: [...new Set(inside.flatMap((d) => d.receipts.get(id) ?? []))],
      strength: Math.abs(a - b) * (held / inside.length) * Math.sqrt(inside.length),
    });
  }
  return out.sort((x, y) => y.strength - x.strength).map(({ strength: _, ...l }) => l);
}

export function emotionalProfile(entries: EntryWithTags[], from: DayKey, to: DayKey, habits?: HabitInput): EmotionalProfile {
  const journal = entries.filter(isJournal);
  const days = writtenDays(journal, from, to, habits);
  if (days.length < MIN_WRITTEN_DAYS) return { ready: false, writtenDays: days.length, needDays: MIN_WRITTEN_DAYS };

  const counts = new Map<string, number>();
  for (const d of days) for (const id of d.items) if (itemKind(id) === 'emotion') counts.set(id.slice(8), (counts.get(id.slice(8)) ?? 0) + 1);
  const feelings = [...counts]
    .filter(([, c]) => c >= MIN_DAYS)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([emotion, c]) => ({ emotion, share: Math.round((c / days.length) * 100) / 100 }));

  const links = moodLinks(days, new Map((habits?.habits ?? []).map((h) => [h.id, h.name])));
  const mixed = mixedFeelings(journal, from, to).recurring[0];
  return {
    ready: true,
    writtenDays: days.length,
    feelings,
    lifts: links.filter((l) => l.mood > l.otherMood).slice(0, 5),
    weighs: links.filter((l) => l.mood < l.otherMood && l.kind !== 'person').slice(0, 5),
    energisers: energyMap(journal, from, to, habits).energising.filter((l) => l.kind !== 'emotion').slice(0, 3).map((l) => l.label),
    recoveryDays: recovery(journal, from, to).anyHard?.typicalDays ?? null,
    mixed: mixed ? { good: mixed.good, hard: mixed.hard, about: mixed.about?.value ?? null } : null,
  };
}
