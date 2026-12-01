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

// ---------- then and now ----------

const MIN_PERIOD_DAYS = 6;
const QUOTE = 90;

export type Period = {
  label: string;
  from: DayKey;
  to: DayKey;
  writtenDays: number;
  mood: number | null;
  /** The feeling on the most days, and a real line from an entry that had it. */
  feeling: string | null;
  quote: { entryId: string; text: string } | null;
};
export type ThenAndNow = {
  then: Period;
  now: Period;
  /** Each written day's mood across both periods, oldest first, for the line between them. */
  line: { day: DayKey; mood: number }[];
  /** One sentence on what changed, or null when nothing changed clearly. */
  sentence: string | null;
} | null;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1];

function firstSentence(text: string): string {
  const s = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0];
  return s.length > QUOTE ? `${s.slice(0, QUOTE).replace(/\s+\S*$/, '')}…` : s;
}

function period(label: string, es: EntryWithTags[]): Period {
  const days = [...new Set(es.map((e) => e.day))].sort();
  const counts = new Map<string, Set<DayKey>>();
  for (const e of es) for (const m of e.tags!.emotions) counts.set(m, (counts.get(m) ?? new Set()).add(e.day));
  const feeling = [...counts].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  const withIt = feeling ? es.filter((e) => e.tags!.emotions.includes(feeling)) : [];
  const q = withIt.sort((a, b) => a.body.length - b.body.length)[0];
  const m = mean(es.map((e) => e.tags!.mood));
  return { label, from: days[0], to: days[days.length - 1], writtenDays: days.length, mood: m === null ? null : round1(m), feeling, quote: q ? { entryId: q.id, text: firstSentence(q.body) } : null };
}

/**
 * Two moments side by side: the first and latest month with enough writing, or, with only one
 * month, its earlier and later halves. Null until each side has six written days.
 */
export function thenAndNow(entries: EntryWithTags[], from: DayKey, to: DayKey): ThenAndNow {
  const tagged = entries.filter((e) => isJournal(e) && e.tags && e.day >= from && e.day <= to).sort((a, b) => a.day.localeCompare(b.day));
  const byMonth = new Map<string, EntryWithTags[]>();
  for (const e of tagged) byMonth.set(e.day.slice(0, 7), [...(byMonth.get(e.day.slice(0, 7)) ?? []), e]);
  const months = [...byMonth.keys()].sort().filter((m) => new Set(byMonth.get(m)!.map((e) => e.day)).size >= MIN_PERIOD_DAYS);
  let a: EntryWithTags[];
  let b: EntryWithTags[];
  let labels: [string, string];
  if (months.length >= 2) {
    a = byMonth.get(months[0])!;
    b = byMonth.get(months[months.length - 1])!;
    labels = [monthName(months[0]), monthName(months[months.length - 1])];
  } else {
    const days = [...new Set(tagged.map((e) => e.day))];
    if (days.length < MIN_PERIOD_DAYS * 2) return null;
    const cut = days[Math.floor(days.length / 2)];
    a = tagged.filter((e) => e.day < cut);
    b = tagged.filter((e) => e.day >= cut);
    const same = a[0].day.slice(0, 7) === b[b.length - 1].day.slice(0, 7);
    labels = same ? [`Early ${monthName(a[0].day)}`, `Late ${monthName(b[0].day)}`] : [monthName(a[0].day), monthName(b[b.length - 1].day)];
  }
  const then = period(labels[0], a);
  const now = period(labels[1], b);
  const sit = shifts(shares(a, (e) => e.tags!.triggers, then.writtenDays), shares(b, (e) => e.tags!.triggers, now.writtenDays));
  const feel = shifts(shares(a, (e) => e.tags!.emotions, then.writtenDays), shares(b, (e) => e.tags!.emotions, now.writtenDays));
  const more = sit.grew[0]?.value ?? null;
  const less = sit.faded[0]?.value ?? null;
  let sentence: string | null = null;
  if (more && less) sentence = `You're writing more about ${more} and less about ${less}.`;
  else if (more) sentence = `You're writing more about ${more} lately.`;
  else if (less) sentence = `You're writing less about ${less} lately.`;
  else if (feel.grew[0]) sentence = `You feel ${feel.grew[0].value} more often lately.`;
  const line = [...new Set(tagged.map((e) => e.day))].map((day) => ({ day, mood: round1(mean(tagged.filter((e) => e.day === day).map((e) => e.tags!.mood))!) }));
  return { then, now, line, sentence };
}
