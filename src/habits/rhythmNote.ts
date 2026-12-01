import type { DayKey } from '@/domain/types';

import type { HabitMonthRow } from './habitMonth';

const MIN_DAYS = 3;
const MIN_GAP = 0.5;

/**
 * The one line under the monthly rhythm, always true to the month: the habit
 * whose days felt most different (with at least 3 days done and 3 not, and a
 * clear gap), or else the steadiest habit. Null when nothing was tracked.
 */
export function rhythmNote(rows: HabitMonthRow[], moods: Map<DayKey, number>): string | null {
  let best: { name: string; gap: number } | null = null;
  for (const r of rows) {
    const tracked = r.cells.filter((c) => (c.state === 'done' || c.state === 'missed') && moods.has(c.day));
    const on = tracked.filter((c) => c.state === 'done').map((c) => moods.get(c.day)!);
    const off = tracked.filter((c) => c.state === 'missed').map((c) => moods.get(c.day)!);
    if (on.length < MIN_DAYS || off.length < MIN_DAYS) continue;
    const gap = on.reduce((a, b) => a + b, 0) / on.length - off.reduce((a, b) => a + b, 0) / off.length;
    if (Math.abs(gap) >= MIN_GAP && (!best || Math.abs(gap) > Math.abs(best.gap))) best = { name: r.habit.name, gap };
  }
  if (best) {
    return best.gap > 0
      ? `On days you did ${best.name}, your entries were brighter.`
      : `On days you did ${best.name}, your entries were heavier.`;
  }
  // Early in a month (or for an untouched habit) there is nothing true to say yet.
  const steady = [...rows].filter((r) => r.tracked >= 5 && r.done > 0).sort((a, b) => b.done / b.tracked - a.done / a.tracked)[0];
  if (!steady) return null;
  return `Your steadiest habit was ${steady.habit.name}: ${steady.done} of ${steady.tracked} days.`;
}
