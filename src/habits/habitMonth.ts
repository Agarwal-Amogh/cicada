import { addDays, daysBetween } from '@/domain/dates';
import type { DayKey, Habit, HabitCheck } from '@/domain/types';
import { monthStart, shiftMonth } from '@/insights/moodGrid';

export type HabitCell = {
  day: DayKey;
  /**
   * 'done', 'missed' (tracked but not ticked), 'untracked' (before the habit
   * was added; ticking one moves the habit's start back to it), or 'future'.
   */
  state: 'done' | 'missed' | 'untracked' | 'future';
  isToday: boolean;
};

export type HabitMonthRow = {
  habit: Habit;
  cells: HabitCell[];
  /** Days ticked this month, out of days tracked so far this month. */
  done: number;
  tracked: number;
  /** Consecutive ticked days ending today (or yesterday, if today isn't ticked yet). */
  streak: number;
};

/** A paper-style monthly habit tracker: one row per habit, one cell per day. */
export function habitMonth(month: DayKey, habits: Habit[], checks: HabitCheck[], today: DayKey): HabitMonthRow[] {
  const first = monthStart(month);
  const last = addDays(shiftMonth(first, 1), -1);
  const days = daysBetween(first, last);
  const ticked = new Set(checks.map((c) => `${c.habitId}|${c.day}`));
  return habits.map((habit) => {
    const has = (d: DayKey) => ticked.has(`${habit.id}|${d}`);
    const cells: HabitCell[] = days.map((day) => ({
      day,
      isToday: day === today,
      state: day > today ? 'future' : day < habit.createdDay ? 'untracked' : has(day) ? 'done' : 'missed',
    }));
    let streak = 0;
    for (let d = has(today) ? today : addDays(today, -1); d >= habit.createdDay && has(d); d = addDays(d, -1)) streak++;
    return {
      habit,
      cells,
      done: cells.filter((c) => c.state === 'done').length,
      tracked: cells.filter((c) => c.state === 'done' || c.state === 'missed').length,
      streak,
    };
  });
}
