import { useMemo } from 'react';

import { useDays, useHabits } from '@/data/DataProvider';
import { addDays } from '@/domain/dates';
import { type Usual, usualSignals } from '@/domain/dayStats';
import type { DayKey, DaySignals, Habit } from '@/domain/types';

/** How far back "your usual" looks. */
const USUAL_DAYS = 28;

export type DayStatsData = { signals: DaySignals | null; usual: Usual; habits: Habit[]; done: Set<string> };

/** One day's signals and habits, with the usual of the four weeks before it. Null until loaded. */
export function useDayStats(day: DayKey | null): DayStatsData | null {
  const key = day ?? '1970-01-01';
  const days = useDays(addDays(key, -USUAL_DAYS), key);
  const habits = useHabits(key, key);
  return useMemo(() => {
    if (!day || !days || !habits) return null;
    return {
      signals: days.find((d) => d.day === day) ?? null,
      usual: usualSignals(days.filter((d) => d.day !== day)),
      // Only habits that existed that day.
      habits: habits.habits.filter((h) => h.createdDay <= day),
      done: new Set(habits.checks.filter((c) => c.day === day).map((c) => c.habitId)),
    };
  }, [day, days, habits]);
}
