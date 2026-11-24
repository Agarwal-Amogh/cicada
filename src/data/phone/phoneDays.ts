import { addDays, startOfDay } from '@/domain/dates';
import type { DayKey, DaySignals } from '@/domain/types';

// Turns the phone's raw usage events into one row per day. Pure, so it is
// tested without a phone (phoneDays.test.ts). The native module only hands
// over events; every judgement about them is made here.

export type UsageEvent = { t: number; kind: 'on' | 'off' | 'unlock' | 'resume' | 'pause'; pkg?: string };
type Span = { start: number; end: number };

const MIN = 60_000;
const HOUR = 60 * MIN;
/** Screen-on moments shorter than this (a notification, a glance at the time) don't wake you up. */
const GLANCE = 2 * MIN;
/** The shortest stretch that counts as a night's sleep. */
const MIN_SLEEP = 3 * HOUR;

/** Apps counted as social media, by package name. */
export const SOCIAL_APPS = new Set([
  'com.instagram.android',
  'com.instagram.barcelona',
  'com.facebook.katana',
  'com.facebook.orca',
  'com.snapchat.android',
  'com.twitter.android',
  'com.zhiliaoapp.musically',
  'com.ss.android.ugc.trill',
  'com.reddit.frontpage',
  'com.google.android.youtube',
  'com.whatsapp',
  'org.telegram.messenger',
  'com.linkedin.android',
  'com.pinterest',
]);

/** Screen-on spans, from on/off events. A span still open at `to` ends there. */
export function screenSpans(events: UsageEvent[], from: number, to: number): Span[] {
  const sorted = events.filter((e) => e.kind === 'on' || e.kind === 'off').sort((a, b) => a.t - b.t);
  const spans: Span[] = [];
  let openAt: number | null = sorted[0]?.kind === 'off' ? from : null;
  for (const e of sorted) {
    if (e.kind === 'on' && openAt === null) openAt = Math.max(e.t, from);
    if (e.kind === 'off' && openAt !== null) {
      if (e.t > openAt) spans.push({ start: openAt, end: Math.min(e.t, to) });
      openAt = null;
    }
  }
  if (openAt !== null && openAt < to) spans.push({ start: openAt, end: to });
  return spans;
}

/** Minutes of spans falling between `a` and `b`. */
export function minutesWithin(spans: Span[], a: number, b: number): number {
  let ms = 0;
  for (const s of spans) ms += Math.max(0, Math.min(s.end, b) - Math.max(s.start, a));
  return Math.round(ms / MIN);
}

/**
 * The night that ended on `day`: the longest stretch with no real phone use
 * between 9 PM the evening before and noon. Glances under two minutes are
 * ignored. Null if no stretch is at least three hours.
 */
export function estimateSleep(spans: Span[], day: DayKey): { bedAt: number; wakeAt: number; minutes: number } | null {
  const windowStart = startOfDay(day).getTime() - 3 * HOUR;
  const windowEnd = startOfDay(day).getTime() + 12 * HOUR;
  const use = spans
    .filter((s) => s.end - s.start >= GLANCE && s.end > windowStart && s.start < windowEnd)
    .sort((a, b) => a.start - b.start);
  let best: { bedAt: number; wakeAt: number } | null = null;
  let cursor = windowStart;
  for (const s of [...use, { start: windowEnd, end: windowEnd }]) {
    const gapStart = Math.max(cursor, windowStart);
    const gapEnd = Math.min(s.start, windowEnd);
    if (gapEnd - gapStart > (best ? best.wakeAt - best.bedAt : 0)) best = { bedAt: gapStart, wakeAt: gapEnd };
    cursor = Math.max(cursor, s.end);
  }
  if (!best || best.wakeAt - best.bedAt < MIN_SLEEP) return null;
  // A gap that starts at the window's edge means the phone was already idle at 9 PM:
  // the real bedtime is unknown, so don't claim one.
  if (best.bedAt === windowStart) return null;
  return { ...best, minutes: Math.round((best.wakeAt - best.bedAt) / MIN) };
}

/** Minutes spent in the given apps between `a` and `b`, from resume/pause events. */
export function appMinutes(events: UsageEvent[], apps: Set<string>, a: number, b: number): number {
  const open = new Map<string, number>();
  let ms = 0;
  for (const e of [...events].sort((x, y) => x.t - y.t)) {
    if (!e.pkg || !apps.has(e.pkg)) continue;
    if (e.kind === 'resume') open.set(e.pkg, e.t);
    if (e.kind === 'pause' && open.has(e.pkg)) {
      const start = open.get(e.pkg)!;
      ms += Math.max(0, Math.min(e.t, b) - Math.max(start, a));
      open.delete(e.pkg);
    }
  }
  return Math.round(ms / MIN);
}

export type HealthDay = { steps: number | null; sleepMinutes: number | null; bedAt: number | null; wakeAt: number | null; restingHeartRate: number | null };

/**
 * One day's signals from the phone's events plus whatever Health Connect has.
 * A watch's sleep wins over the phone estimate. `now` stops today from being
 * counted as a full day.
 */
export function phoneDay(day: DayKey, events: UsageEvent[], health: HealthDay | null, now: number): DaySignals {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = Math.min(startOfDay(addDays(day, 1)).getTime(), now);
  const spans = screenSpans(events, dayStart - 3 * HOUR, dayEnd);
  const estimate = estimateSleep(spans, day);
  const watchSleep = health?.sleepMinutes != null;
  const bedAt = watchSleep ? health!.bedAt : estimate?.bedAt ?? null;
  // "Late" phone use runs from midnight to falling asleep; with no sleep found, to 5 AM.
  const lateEnd = bedAt ?? dayStart + 5 * HOUR;

  return {
    day,
    sleepMinutes: watchSleep ? health!.sleepMinutes : estimate?.minutes ?? null,
    sleepSource: watchSleep ? 'watch' : estimate ? 'phone-estimate' : null,
    bedAt,
    wakeAt: watchSleep ? health!.wakeAt : estimate?.wakeAt ?? null,
    steps: health?.steps ?? null,
    restingHeartRate: health?.restingHeartRate ?? null,
    hrv: null,
    screenMinutes: minutesWithin(spans, dayStart, dayEnd),
    lateScreenMinutes: minutesWithin(spans, dayStart, Math.max(dayStart, lateEnd)),
    socialMinutes: appMinutes(events, SOCIAL_APPS, dayStart, dayEnd),
    unlocks: events.filter((e) => e.kind === 'unlock' && e.t >= dayStart && e.t < dayEnd).length,
    source: 'device',
  };
}
