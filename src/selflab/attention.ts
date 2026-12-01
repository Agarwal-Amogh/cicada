// Module 4, attention diversity (information theory): H = -sum p_i log2 p_i,
// normalised by log2 K for the categories seen. Two versions, kept apart:
// mention-based (how many sentences touched each activity, goal or concern) and
// duration-weighted (stated hours per activity, when given). High or low entropy is
// neither good nor bad; we only report how it goes with your other reports.
import { addDays } from '@/domain/dates';

import { mean, quantile, rng, round } from './maths';
import type { DayFeatures, Meta, Status, TimedObservation } from './types';

const H = (counts: number[]) => {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return 0;
  return -counts.filter((c) => c > 0).reduce((a, c) => a + (c / total) * Math.log2(c / total), 0);
};

export type AttentionDay = { day: string; categories: number; mention: number; mentionNorm: number; duration: number | null };
export type Attention = Meta & {
  /** Share of all mentions per category, largest first. */
  distribution: { category: string; share: number; hours: number | null }[];
  days: AttentionDay[];
  /** Days that were both spread out (normalised H >= 0.85, 3+ categories) and mention switching. */
  fragmented: string[];
  /** Difference in same-day cognition and next-day energy between more and less spread-out days. */
  relations: { outcome: string; diff: number; low: number; high: number; n: number }[];
};

export function attention(days: DayFeatures[], timed: TimedObservation[], modelVersion = 'm4'): Attention {
  const all = new Map<string, number>();
  const allHours = new Map<string, number>();
  const out: AttentionDay[] = [];
  for (const d of days) {
    const counts = new Map<string, number>();
    const hours = new Map<string, number>();
    for (const t of d.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
    for (const t of timed.filter((x) => x.day === d.day && x.task !== 'energy')) {
      counts.set(t.task, (counts.get(t.task) ?? 0) + 1);
      if (t.hours !== null) hours.set(t.task, (hours.get(t.task) ?? 0) + t.hours);
    }
    for (const [k, v] of counts) all.set(k, (all.get(k) ?? 0) + v);
    for (const [k, v] of hours) allHours.set(k, (allHours.get(k) ?? 0) + v);
    const c = [...counts.values()];
    if (!c.length) continue;
    const h = H(c);
    out.push({ day: d.day, categories: c.length, mention: round(h), mentionNorm: c.length > 1 ? round(h / Math.log2(c.length)) : 0, duration: hours.size >= 2 ? round(H([...hours.values()])) : null });
  }
  const total = [...all.values()].reduce((a, b) => a + b, 0) || 1;
  const distribution = [...all.entries()].map(([category, n]) => ({ category, share: round(n / total), hours: allHours.get(category) ?? null })).sort((a, b) => b.share - a.share);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const fragmented = out.filter((a) => a.categories >= 3 && a.mentionNorm >= 0.85 && byDay.get(a.day)?.values.switching === 1).map((a) => a.day);

  // Split days at the median entropy and compare outcomes, with a bootstrap interval.
  const med = quantile(out.map((a) => a.mention), 0.5);
  const relations: Attention['relations'] = [];
  const r = rng(61);
  for (const [outcome, get] of [
    ['same-day cognition', (a: AttentionDay) => byDay.get(a.day)?.state.cognition],
    ['next-day energy', (a: AttentionDay) => byDay.get(addDays(a.day, 1))?.state.energy],
  ] as const) {
    const hi = out.filter((a) => a.mention > med).map(get).filter((v): v is number => v !== undefined);
    const lo = out.filter((a) => a.mention <= med).map(get).filter((v): v is number => v !== undefined);
    if (hi.length < 5 || lo.length < 5) continue;
    const diffs = Array.from({ length: 300 }, () => mean(hi.map(() => hi[r.int(hi.length)])) - mean(lo.map(() => lo[r.int(lo.length)])));
    relations.push({ outcome, diff: round(mean(hi) - mean(lo)), low: round(quantile(diffs, 0.1)), high: round(quantile(diffs, 0.9)), n: hi.length + lo.length });
  }
  const status: Status = out.length < 10 ? 'insufficient_data' : 'exploratory';
  return {
    distribution,
    days: out,
    fragmented,
    relations,
    status,
    n: out.length,
    modelVersion,
    limitations: [
      'Mention-based entropy counts what you wrote about, not how long your attention stayed there.',
      'Duration-weighted entropy uses only stated hours, so it covers fewer days.',
      'A spread-out day is not a bad day; this only shows how spread relates to your other reports.',
    ],
  };
}
