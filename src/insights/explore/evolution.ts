// Evolution of self: how the journal has changed between the first and the
// latest month with enough writing — average mood, feelings that grew or faded,
// situations that came up more or less, and themes that are new. It needs at
// least two months with 6+ written days each, so it stays quiet for new users.
import type { DayKey, EntryWithTags } from '@/domain/types';

import { mean, round1 } from './days';
import { isJournal } from './kinds';
import { repeatedThemes } from './themes';

const MIN_DAYS_PER_MONTH = 6;
const MIN_SHARE_CHANGE = 0.2;
const MIN_MOOD_CHANGE = 0.5;

export type MonthSummary = {
  month: string; // YYYY-MM
  writtenDays: number;
  mood: number | null;
  feelings: { emotion: string; share: number }[];
  triggers: { trigger: string; share: number }[];
};
export type Shift = { value: string; before: number; after: number };
export type Evolution =
  | { ready: false; monthsWithEnoughWriting: number }
  | {
      ready: true;
      months: MonthSummary[];
      first: string;
      latest: string;
      /** Average mood then and now, when it moved by 0.5 or more. */
      mood: { before: number; after: number } | null;
      feelingsGrew: Shift[];
      feelingsFaded: Shift[];
      situationsGrew: Shift[];
      situationsFaded: Shift[];
      /** Themes that repeat in the latest month and did not come up in the first. */
      newThemes: string[];
    };

function shares(entries: EntryWithTags[], pick: (e: EntryWithTags) => string[], days: number) {
  const byValue = new Map<string, Set<DayKey>>();
  for (const e of entries) for (const v of pick(e)) byValue.set(v, (byValue.get(v) ?? new Set()).add(e.day));
  return new Map([...byValue].map(([v, d]) => [v, Math.round((d.size / days) * 100) / 100]));
}

function summarise(month: string, entries: EntryWithTags[]): MonthSummary {
  const days = new Set(entries.map((e) => e.day)).size;
  const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  const m = mean(entries.map((e) => e.tags!.mood));
  return {
    month,
    writtenDays: days,
    mood: m === null ? null : round1(m),
    feelings: top(shares(entries, (e) => e.tags!.emotions, days)).map(([emotion, share]) => ({ emotion, share })),
    triggers: top(shares(entries, (e) => e.tags!.triggers, days)).map(([trigger, share]) => ({ trigger, share })),
  };
}

function shifts(a: Map<string, number>, b: Map<string, number>) {
  const all = new Set([...a.keys(), ...b.keys()]);
  const list = [...all].map((value) => ({ value, before: a.get(value) ?? 0, after: b.get(value) ?? 0 }));
  const by = (x: Shift, y: Shift) => Math.abs(y.after - y.before) - Math.abs(x.after - x.before);
  return {
    grew: list.filter((s) => s.after - s.before >= MIN_SHARE_CHANGE).sort(by),
    faded: list.filter((s) => s.before - s.after >= MIN_SHARE_CHANGE).sort(by),
  };
}

export function evolution(entries: EntryWithTags[], from: DayKey, to: DayKey): Evolution {
  const tagged = entries.filter((e) => isJournal(e) && e.tags && e.day >= from && e.day <= to);
  const byMonth = new Map<string, EntryWithTags[]>();
  for (const e of tagged) byMonth.set(e.day.slice(0, 7), [...(byMonth.get(e.day.slice(0, 7)) ?? []), e]);
  const months = [...byMonth.keys()].sort().filter((m) => new Set(byMonth.get(m)!.map((e) => e.day)).size >= MIN_DAYS_PER_MONTH);
  if (months.length < 2) return { ready: false, monthsWithEnoughWriting: months.length };

  const first = months[0];
  const latest = months[months.length - 1];
  const a = byMonth.get(first)!;
  const b = byMonth.get(latest)!;
  const daysA = new Set(a.map((e) => e.day)).size;
  const daysB = new Set(b.map((e) => e.day)).size;
  const sa = summarise(first, a);
  const sb = summarise(latest, b);
  const feel = shifts(shares(a, (e) => e.tags!.emotions, daysA), shares(b, (e) => e.tags!.emotions, daysB));
  const sit = shifts(shares(a, (e) => e.tags!.triggers, daysA), shares(b, (e) => e.tags!.triggers, daysB));
  const themesThen = new Set(repeatedThemes(a, `${first}-01`, `${first}-31`).map((t) => t.phrase));
  const allThen = a.map((e) => e.body.toLowerCase()).join(' ');
  const newThemes = repeatedThemes(b, `${latest}-01`, `${latest}-31`)
    .map((t) => t.phrase)
    .filter((p) => !themesThen.has(p) && !allThen.includes(p));
  return {
    ready: true,
    months: months.map((m) => summarise(m, byMonth.get(m)!)),
    first,
    latest,
    mood: sa.mood !== null && sb.mood !== null && Math.abs(sb.mood - sa.mood) >= MIN_MOOD_CHANGE ? { before: sa.mood, after: sb.mood } : null,
    feelingsGrew: feel.grew,
    feelingsFaded: feel.faded,
    situationsGrew: sit.grew,
    situationsFaded: sit.faded,
    newThemes,
  };
}
