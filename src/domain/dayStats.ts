import type { DaySignals } from './types';

/** A person's usual day: the average of each signal over the days that have it. Null where none do. */
export type Usual = { sleepMinutes: number | null; steps: number | null; screenMinutes: number | null; restingHeartRate: number | null };

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

/** The usual value of each signal, to set one day against (Decision 0013: "each against your usual"). */
export function usualSignals(days: DaySignals[]): Usual {
  return {
    sleepMinutes: avg(days.map((d) => d.sleepMinutes)),
    steps: avg(days.map((d) => d.steps)),
    screenMinutes: avg(days.map((d) => d.screenMinutes)),
    restingHeartRate: avg(days.map((d) => d.restingHeartRate)),
  };
}

/** "5 h 40 m" */
export function hoursMinutes(minutes: number): string {
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`;
}

/** "5h 40m", for tight spaces like the reader's chip. */
export function hoursMinutesShort(minutes: number): string {
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** Whether a value is notably off the usual (over 15% away). */
export function offUsual(value: number, usual: number | null): boolean {
  return usual !== null && usual > 0 && Math.abs(value - usual) / usual > 0.15;
}
