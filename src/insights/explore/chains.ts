// Repeating chains: sequences across consecutive written days that keep
// recurring, e.g. an exam day, then anxious the next day, then tired. Built only
// from tags (emotions and triggers). It describes what followed what and how
// often; it never says one thing caused the next.
import { addDays } from '@/domain/dates';
import type { DayKey, EntryWithTags } from '@/domain/types';

import { type Day, itemKind, writtenDays } from './days';
import { HARD } from './recovery';

export type Chain = {
  /** Item ids in order, one per consecutive day. */
  steps: string[];
  labels: string[];
  /** How many times the whole sequence happened. */
  times: number;
  /** For two-step chains: on how many days the first step had a written next day. */
  of: number;
  /** The entry behind the first step of each occurrence. */
  receipts: string[];
};

const MIN_TIMES = 3;
const MIN_FOLLOW = 0.6;
/** The next step must be at least this many times more likely than the day after any written day. */
const MIN_LIFT = 1.5;

const label = (id: string) => id.slice(id.indexOf(':') + 1);
const counted = (id: string) => ['emotion', 'trigger'].includes(itemKind(id));
/** A chain starts from something hard: a trigger or a difficult feeling, never from a good day. */
const canStart = (id: string) => itemKind(id) === 'trigger' || HARD.includes(label(id));

export function repeatingChains(entries: EntryWithTags[], from: DayKey, to: DayKey): Chain[] {
  const days = writtenDays(entries, from, to);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const next = (d: Day) => byDay.get(addDays(d.day, 1));
  const items = (d: Day) => [...d.items].filter(counted);

  // Two-step chains: a on one day, b the very next (written) day.
  const pairs = new Map<string, { a: string; b: string; starts: Day[] }>();
  const withNext = new Map<string, number>();
  for (const d of days) {
    const n = next(d);
    if (!n) continue;
    for (const a of items(d)) {
      withNext.set(a, (withNext.get(a) ?? 0) + 1);
      for (const b of items(n)) {
        if (a === b) continue; // a feeling simply continuing is recovery, not a chain
        const key = `${a}>${b}`;
        const p = pairs.get(key) ?? { a, b, starts: [] };
        p.starts.push(d);
        pairs.set(key, p);
      }
    }
  }
  // How often each item turns up on the day after any written day: the bar a "next step" must clear.
  const followers = days.flatMap((d) => (next(d) ? [next(d)!] : []));
  const baseRate = (id: string) => followers.filter((n) => n.items.has(id)).length / Math.max(1, followers.length);
  const beatsBase = (id: string, rate: number) => rate >= MIN_LIFT * baseRate(id);

  const keptPairs = [...pairs.values()].filter((p) => {
    const rate = p.starts.length / (withNext.get(p.a) ?? 1);
    return canStart(p.a) && p.starts.length >= MIN_TIMES && rate >= MIN_FOLLOW && beatsBase(p.b, rate);
  });

  const receipts = (first: string, starts: Day[]) => starts.flatMap((d) => d.receipts.get(first)?.[0] ?? []);
  const chains: Chain[] = keptPairs.map((p) => ({
    steps: [p.a, p.b],
    labels: [label(p.a), label(p.b)],
    times: p.starts.length,
    of: withNext.get(p.a) ?? p.starts.length,
    receipts: receipts(p.a, p.starts),
  }));

  // Three-step chains: a kept pair, then c on the day after.
  for (const p of keptPairs) {
    const thirds = new Map<string, Day[]>();
    for (const d of p.starts) {
      const third = next(next(d)!);
      if (!third) continue;
      for (const c of items(third)) {
        if (c === p.a || c === p.b) continue;
        thirds.set(c, [...(thirds.get(c) ?? []), d]);
      }
    }
    for (const [c, starts] of thirds) {
      if (starts.length < MIN_TIMES || !beatsBase(c, starts.length / p.starts.length)) continue;
      chains.push({
        steps: [p.a, p.b, c],
        labels: [label(p.a), label(p.b), label(c)],
        times: starts.length,
        of: p.starts.length,
        receipts: receipts(p.a, starts),
      });
    }
  }

  return chains.sort((x, y) => y.steps.length - x.steps.length || y.times - x.times || x.labels.join().localeCompare(y.labels.join()));
}
