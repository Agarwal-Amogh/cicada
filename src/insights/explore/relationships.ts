// Relationship timeline: how the entries that mention each person have felt
// over time. It describes the writer's entries, never the other person, so the
// UI should word a lower line as "entries mentioning Riya were lower lately",
// not as a judgement of Riya.
import type { DayKey, EntryWithTags } from '@/domain/types';

import { mean, round1 } from './days';
import { isJournal } from './kinds';

const MIN_ENTRIES = 3;
const MIN_EACH_HALF = 2;
const MIN_GAP = 0.8;

export type RelationshipPoint = { day: DayKey; mood: number; entryId: string; emotions: string[] };
export type Relationship = {
  person: string;
  entries: number;
  /** Every entry that mentions them, oldest first. */
  points: RelationshipPoint[];
  /** Average mood of those entries, and of the writer's other entries (-2..2). */
  mood: number;
  otherMood: number | null;
  /** Earlier half against recent half of their entries; null when there are too few to say. */
  earlier: number | null;
  recent: number | null;
  trend: 'warmer' | 'cooler' | 'steady' | null;
  /** The feelings that come up most in their entries. */
  feelings: { emotion: string; count: number }[];
  firstDay: DayKey;
  lastDay: DayKey;
};

export function relationshipTimeline(entries: EntryWithTags[], from: DayKey, to: DayKey): Relationship[] {
  const inRange = entries
    .filter((e) => isJournal(e) && e.tags && e.day >= from && e.day <= to)
    .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt);
  const people = new Set(inRange.flatMap((e) => e.tags!.people));
  const out: Relationship[] = [];
  for (const person of people) {
    const theirs = inRange.filter((e) => e.tags!.people.includes(person));
    if (theirs.length < MIN_ENTRIES) continue;
    const others = inRange.filter((e) => !e.tags!.people.includes(person));
    const points = theirs.map((e) => ({ day: e.day, mood: e.tags!.mood, entryId: e.id, emotions: e.tags!.emotions }));
    const half = Math.floor(points.length / 2);
    const early = points.slice(0, half);
    const late = points.slice(points.length - half);
    let earlier: number | null = null;
    let recent: number | null = null;
    let trend: Relationship['trend'] = null;
    if (half >= MIN_EACH_HALF) {
      earlier = round1(mean(early.map((p) => p.mood))!);
      recent = round1(mean(late.map((p) => p.mood))!);
      const gap = recent - earlier;
      trend = gap >= MIN_GAP ? 'warmer' : gap <= -MIN_GAP ? 'cooler' : 'steady';
    }
    const counts = new Map<string, number>();
    for (const p of points) for (const m of p.emotions) counts.set(m, (counts.get(m) ?? 0) + 1);
    out.push({
      person,
      entries: theirs.length,
      points,
      mood: round1(mean(points.map((p) => p.mood))!),
      otherMood: others.length ? round1(mean(others.map((e) => e.tags!.mood))!) : null,
      earlier,
      recent,
      trend,
      feelings: [...counts]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 3)
        .map(([emotion, count]) => ({ emotion, count })),
      firstDay: points[0].day,
      lastDay: points[points.length - 1].day,
    });
  }
  return out.sort((a, b) => b.entries - a.entries || a.person.localeCompare(b.person));
}
