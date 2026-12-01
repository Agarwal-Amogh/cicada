// The weekly report's data: a mood line, recurring emotions, what Cicada
// noticed, what recharges you, and how the week moved. Everything is counted
// from the tags and the pattern finder, with denominators, so every number the
// screen shows can be traced to days. Days without an entry stay empty (never
// zero). The trend only speaks with enough days on both sides.
import { addDays, startOfDay } from '@/domain/dates';
import type { DayKey, DaySignals, EntryWithTags } from '@/domain/types';

import { dailyRows, type HabitInput } from './dailyRows';
import { findPatterns, type Pattern } from './patterns';
import { PATTERN_WINDOW_DAYS } from './weekNote';
import { lastFullWeek } from './weeklyLetter';

export type ReportDay = { day: DayKey; weekday: string; mood: number | null };
export type EmotionCount = { emotion: string; days: number; of: number };
export type MoodTrend = {
  direction: 'brighter' | 'rougher';
  /** Average mood, -2..2, Monday–Thursday and Friday–Sunday. */
  firstHalf: number;
  secondHalf: number;
  firstDays: number;
  secondDays: number;
};

export type WeeklyReport = {
  from: DayKey;
  to: DayKey;
  /** Entries written in the week, and on how many different days. */
  entries: number;
  daysWritten: number;
  /** Monday to Sunday; mood is null on days with no entry. */
  moodLine: ReportDay[];
  /** Up to 5 emotions, by how many of the written days they came up on. */
  emotions: EmotionCount[];
  /** The hardest pattern behind this week, or null while there's too little data. */
  noticed: Pattern | null;
  /** The strongest good pattern: what seems to recharge you. */
  recharge: Pattern | null;
  /** Only when each half of the week has 2+ written days and the mood clearly moved. */
  trend: MoodTrend | null;
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TOP_EMOTIONS = 5;
const TREND_MIN_DAYS = 2;
const TREND_MIN_GAP = 0.8; // the same clear-gap bar the pattern finder uses
const round1 = (x: number) => Math.round(x * 10) / 10;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function weeklyReport(
  entries: EntryWithTags[],
  days: DaySignals[],
  today: DayKey,
  habits?: HabitInput,
): WeeklyReport {
  const { from, to } = lastFullWeek(today);
  const inWeek = entries.filter((e) => e.day >= from && e.day <= to);
  const rows = new Map(dailyRows(inWeek, []).map((r) => [r.day, r]));

  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const moodLine: ReportDay[] = week.map((day) => {
    const mood = rows.get(day)?.mood ?? null;
    return { day, weekday: WEEKDAYS[startOfDay(day).getDay()], mood: mood === null ? null : round1(mood) };
  });

  const written = week.filter((d) => inWeek.some((e) => e.day === d));
  const counts = new Map<string, number>();
  for (const d of written) for (const em of rows.get(d)?.emotions ?? []) counts.set(em, (counts.get(em) ?? 0) + 1);
  const emotions = [...counts]
    .map(([emotion, n]) => ({ emotion, days: n, of: written.length }))
    .sort((a, b) => b.days - a.days || a.emotion.localeCompare(b.emotion))
    .slice(0, TOP_EMOTIONS);

  const patterns = findPatterns(entries, days, addDays(to, -(PATTERN_WINDOW_DAYS - 1)), to, habits);
  const touchesWeek = (p: Pattern) => p.receipts.some((r) => r.day >= from && r.day <= to);
  const pick = (dir: Pattern['direction']) => {
    const ofDir = patterns.filter((p) => p.direction === dir);
    return ofDir.find(touchesWeek) ?? ofDir[0] ?? null;
  };

  return {
    from,
    to,
    entries: inWeek.length,
    daysWritten: written.length,
    moodLine,
    emotions,
    noticed: pick('hard'),
    recharge: pick('good'),
    trend: moodTrend(moodLine),
  };
}

function moodTrend(line: ReportDay[]): MoodTrend | null {
  const first = line.slice(0, 4).flatMap((d) => (d.mood === null ? [] : [d.mood]));
  const second = line.slice(4).flatMap((d) => (d.mood === null ? [] : [d.mood]));
  if (first.length < TREND_MIN_DAYS || second.length < TREND_MIN_DAYS) return null;
  const a = mean(first);
  const b = mean(second);
  if (Math.abs(b - a) < TREND_MIN_GAP) return null;
  return {
    direction: b > a ? 'brighter' : 'rougher',
    firstHalf: round1(a),
    secondHalf: round1(b),
    firstDays: first.length,
    secondDays: second.length,
  };
}
