// The personal mind map: the people, feelings, triggers and habits in someone's
// journal, linked when they come up on the same days. Every node and link has a
// day count, the mood on those days, and the entries behind it, so a tap on the
// map always leads back to what was actually written.
import type { DayKey, EntryWithTags } from '@/domain/types';

import type { HabitInput } from '../dailyRows';
import { type Day, type ItemKind, itemKind, mean, round1, writtenDays } from './days';

export type MapNode = {
  id: string;
  kind: ItemKind;
  label: string;
  /** Written days it came up on. */
  days: number;
  /** Average mood on those days, -2..2. */
  mood: number | null;
  entryIds: string[];
};
export type MapLink = { a: string; b: string; days: number; mood: number | null };
export type MindMap = { nodes: MapNode[]; links: MapLink[]; daysWritten: number };

const MIN_DAYS = 2;
const MAX_NODES = 30;
const MAX_LINKS = 60;

const moodOf = (days: Day[]) => {
  const m = mean(days.flatMap((d) => (d.mood === null ? [] : [d.mood])));
  return m === null ? null : round1(m);
};

export function mindMap(entries: EntryWithTags[], from: DayKey, to: DayKey, habits?: HabitInput): MindMap {
  const days = writtenDays(entries, from, to, habits);
  const habitName = new Map((habits?.habits ?? []).map((h) => [h.id, h.name]));

  const daysOf = new Map<string, Day[]>();
  for (const d of days) for (const id of d.items) daysOf.set(id, [...(daysOf.get(id) ?? []), d]);

  const nodes: MapNode[] = [...daysOf]
    .filter(([, ds]) => ds.length >= MIN_DAYS)
    .map(([id, ds]) => {
      const value = id.slice(id.indexOf(':') + 1);
      const kind = itemKind(id);
      return {
        id,
        kind,
        label: kind === 'habit' ? (habitName.get(value) ?? value) : value,
        days: ds.length,
        mood: moodOf(ds),
        entryIds: [...new Set(ds.flatMap((d) => d.receipts.get(id) ?? []))],
      };
    })
    .sort((a, b) => b.days - a.days || a.id.localeCompare(b.id))
    .slice(0, MAX_NODES);

  const kept = nodes.map((n) => n.id);
  const links: MapLink[] = [];
  for (let i = 0; i < kept.length; i++) {
    for (let j = i + 1; j < kept.length; j++) {
      const both = days.filter((d) => d.items.has(kept[i]) && d.items.has(kept[j]));
      if (both.length >= MIN_DAYS) links.push({ a: kept[i], b: kept[j], days: both.length, mood: moodOf(both) });
    }
  }
  links.sort((x, y) => y.days - x.days);

  return { nodes, links: links.slice(0, MAX_LINKS), daysWritten: days.length };
}
