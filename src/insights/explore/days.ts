// Shared by the "inner world" views: each written day as a set of things that
// came up (people, emotions, triggers, habits done), with that day's mood and
// energy and which entries mentioned each thing (the receipts).
import { isJournal } from '@/domain/entryKinds';
import type { DayKey, EntryWithTags } from '@/domain/types';

import type { HabitInput } from '../dailyRows';

export type ItemKind = 'person' | 'emotion' | 'trigger' | 'habit';

export type Day = {
  day: DayKey;
  /** Average mood of the day's entries (tags, else the tapped mood), -2..2; null if none rated. */
  mood: number | null;
  /** Average energy of the day's tagged entries, -2..2; null if none tagged. */
  energy: number | null;
  /** Item ids like "person:Kabir", "emotion:happy", "trigger:exam", "habit:<id>". */
  items: Set<string>;
  /** Item id → ids of that day's entries behind it. */
  receipts: Map<string, string[]>;
};

export const itemId = (kind: ItemKind, value: string) => `${kind}:${value}`;
export const itemKind = (id: string) => id.slice(0, id.indexOf(':')) as ItemKind;
export const round1 = (x: number) => Math.round(x * 10) / 10;
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Every day with at least one entry between `from` and `to`, oldest first. */
export function writtenDays(entries: EntryWithTags[], from: DayKey, to: DayKey, habits?: HabitInput): Day[] {
  const byDay = new Map<DayKey, EntryWithTags[]>();
  for (const e of entries) {
    if (e.day < from || e.day > to || !isJournal(e)) continue; // dreams and letters are not the writer's days
    byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  }
  const doneOn = new Map<DayKey, string[]>();
  for (const c of habits?.checks ?? []) doneOn.set(c.day, [...(doneOn.get(c.day) ?? []), c.habitId]);

  return [...byDay.keys()].sort().map((day) => {
    const es = byDay.get(day)!;
    const receipts = new Map<string, string[]>();
    const add = (id: string, entryId: string) => {
      const list = receipts.get(id) ?? [];
      if (!list.includes(entryId)) list.push(entryId);
      receipts.set(id, list);
    };
    for (const e of es) {
      if (!e.tags) continue;
      for (const p of e.tags.people) add(itemId('person', p), e.id);
      for (const m of e.tags.emotions) add(itemId('emotion', m), e.id);
      for (const g of e.tags.triggers) add(itemId('trigger', g), e.id);
    }
    for (const h of doneOn.get(day) ?? []) for (const e of es) add(itemId('habit', h), e.id);
    const moods = es.flatMap((e) => (e.tags ? [e.tags.mood] : e.mood !== null ? [e.mood - 3] : []));
    const energies = es.flatMap((e) => (e.tags ? [e.tags.energy] : []));
    return { day, mood: mean(moods), energy: mean(energies), items: new Set(receipts.keys()), receipts };
  });
}
