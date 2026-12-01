import { describe, expect, it } from '@jest/globals';

import { buildSeedMonth } from '@/data/seed/seedMonth';
import { addDays } from '@/domain/dates';
import type { EntryWithTags, Habit, HabitCheck } from '@/domain/types';
import { dailyRows } from '@/insights/dailyRows';
import { findPatterns } from '@/insights/patterns';
import { weeklyLetter } from '@/insights/weeklyLetter';

import { habitMonth } from './habitMonth';

const TODAY = '2026-11-23';
const FROM = addDays(TODAY, -34);
const month = buildSeedMonth(TODAY);
const entries: EntryWithTags[] = month.entries.map(({ entry, tags }) => ({ ...entry, tags }));
const habits = { habits: month.habits, checks: month.checks };
const patterns = findPatterns(entries, month.days, FROM, TODAY, habits);
const byId = new Map(patterns.map((p) => [p.id, p]));

describe('sample habits', () => {
  it('has three habits, added on the first day, and nothing ticked today', () => {
    expect(month.habits.map((h) => h.name)).toEqual(['Coffee after 4 PM', 'Gym', 'Meditate']);
    expect(month.habits.every((h) => h.createdDay === FROM)).toBe(true);
    expect(month.checks.some((c) => c.day === TODAY)).toBe(false);
  });
});

describe('habits in the daily rows', () => {
  it('marks what was tracked and what was done', () => {
    const rows = dailyRows(entries, month.days, habits);
    const gymDay = month.checks.find((c) => c.habitId === 'seed-habit-gym')!.day;
    const row = rows.find((r) => r.day === gymDay)!;
    expect(row.habitsDone).toContain('seed-habit-gym');
    expect(row.habitsTracked).toEqual(['seed-habit-coffee', 'seed-habit-gym', 'seed-habit-meditate']);
  });

  it('treats days before a habit was added as not tracked, not skipped', () => {
    const late: Habit = { id: 'late', name: 'Late habit', createdDay: addDays(TODAY, -3), sort: 9 };
    const rows = dailyRows(entries, month.days, { habits: [late], checks: [] });
    expect(rows.find((r) => r.day === addDays(TODAY, -10))!.habitsTracked).toEqual([]);
    expect(rows.find((r) => r.day === addDays(TODAY, -1))!.habitsTracked).toEqual(['late']);
  });
});

describe('habit patterns', () => {
  it('links late coffee to that night’s short sleep', () => {
    const p = byId.get('habit-sleep-seed-habit-coffee')!;
    expect(p).toMatchObject({ kind: 'habit-sleep', direction: 'hard', title: 'Coffee after 4 PM and short nights' });
    expect(p.held).toBe(p.of);
    expect(p.sentence).toMatch(/^On days with coffee after 4 PM, you slept \d h \d\d m that night, against \d h \d\d m otherwise\.$/);
    expect(p.receipts.every((r) => r.value! < 360)).toBe(true);
  });

  it('sees gym days as better days, with skipped days flatter', () => {
    const p = byId.get('habit-mood-seed-habit-gym')!;
    expect(p).toMatchObject({ kind: 'habit-mood', direction: 'good', held: 6, of: 6 });
    expect(p.sentence).toMatch(/Days you skipped it were flatter/);
  });

  it('stays quiet about a habit with no real pattern', () => {
    expect(patterns.some((p) => p.id.includes('meditate'))).toBe(false);
  });

  it('still finds every pattern it found without habits', () => {
    const without = findPatterns(entries, month.days, FROM, TODAY).map((p) => p.id);
    for (const id of without) expect(byId.has(id)).toBe(true);
  });

  it('drops a habit that rides on exactly the same days as another pattern', () => {
    const runDays = month.days.filter((d) => d.steps! > 9000).map((d) => d.day);
    const twin: Habit = { id: 'twin', name: 'Run', createdDay: FROM, sort: 9 };
    const checks: HabitCheck[] = runDays.map((day) => ({ habitId: 'twin', day }));
    const found = findPatterns(entries, month.days, FROM, TODAY, { habits: [twin], checks });
    expect(found.some((p) => p.id === 'habit-mood-twin')).toBe(false);
    expect(found.some((p) => p.id === 'active-days')).toBe(true);
  });

  it('reaches the weekly letter’s flashcards', () => {
    const letter = weeklyLetter(entries, month.days, TODAY, habits);
    expect(letter.patterns.some((p) => p.kind === 'habit-sleep')).toBe(true);
  });
});

describe('the monthly habit grid', () => {
  it('lays out November with done, missed, untracked and future days', () => {
    const rows = habitMonth('2026-11-01', month.habits, month.checks, TODAY);
    expect(rows).toHaveLength(3);
    const gym = rows.find((r) => r.habit.name === 'Gym')!;
    expect(gym.cells).toHaveLength(30);
    expect(gym.cells.find((c) => c.day === TODAY)).toMatchObject({ state: 'missed', isToday: true });
    expect(gym.cells.find((c) => c.day === '2026-11-30')!.state).toBe('future');
    expect(gym.done).toBe(gym.cells.filter((c) => c.state === 'done').length);
    const lateHabit: Habit = { id: 'n', name: 'New', createdDay: '2026-11-20', sort: 3 };
    const newRow = habitMonth('2026-11-01', [lateHabit], [], TODAY)[0];
    expect(newRow.cells.find((c) => c.day === '2026-11-10')!.state).toBe('untracked');
    expect(newRow.tracked).toBe(4);
  });

  it('counts a streak ending today, or yesterday if today isn’t ticked yet', () => {
    const h: Habit = { id: 's', name: 'Streak', createdDay: '2026-11-01', sort: 0 };
    const checks = ['2026-11-20', '2026-11-21', '2026-11-22'].map((day) => ({ habitId: 's', day }));
    expect(habitMonth('2026-11-01', [h], checks, TODAY)[0].streak).toBe(3);
    expect(habitMonth('2026-11-01', [h], [...checks, { habitId: 's', day: TODAY }], TODAY)[0].streak).toBe(4);
    expect(habitMonth('2026-11-01', [h], checks.slice(0, 2), TODAY)[0].streak).toBe(0);
  });
});
