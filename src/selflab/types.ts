// Self Lab: a personal model of what the journal reports (not of the brain).
// Everything here is plain maths run on the phone; the journal never leaves it.
import type { DayKey } from '@/domain/types';

/** States the model tracks day to day, each on the -2..2 ordinal scale. */
export const STATES = ['mood', 'energy', 'stress', 'focus', 'motivation'] as const;
export type StateVar = (typeof STATES)[number];

/** Inputs: things that happened to the day (sleep in hours, late screen in hours, the rest 0/1 or -1..1). */
export const INPUTS = ['sleep', 'workload', 'exercise', 'social', 'lateScreen'] as const;
export type InputVar = (typeof INPUTS)[number];

export type Variable = StateVar | InputVar;

export const TASKS = ['learning', 'analytical', 'creative', 'routine', 'social'] as const;
export type Task = (typeof TASKS)[number];

/** One piece of evidence pulled from an entry, with the exact words behind it. */
export type Observation = {
  entryId: string;
  day: DayKey;
  variable: Variable;
  value: number;
  quote: string;
  start: number;
  end: number;
  /** "text" came from the words; "device" from the phone's sleep or screen data. */
  evidence: 'text' | 'device';
  /** True when a "not" or "never" in front flipped the meaning. */
  negated: boolean;
};

/** A task done at a stated time, with how it went (-2..2). Only these feed the time-of-day windows. */
export type TimedObservation = {
  entryId: string;
  day: DayKey;
  task: Task;
  /** Clock hour 0..24 (centre of the stated window when no exact time was given). */
  hour: number;
  precision: 'hour' | 'window';
  outcome: number;
  quote: string;
};

/** A day as numbers. Missing means nobody said: it is never filled with zero. */
export type DayFeatures = {
  day: DayKey;
  values: Partial<Record<Variable, number>>;
  /** Variables reported both ways on one day (e.g. "calm" and "stressed"). */
  conflicts: Variable[];
  /** Variable -> the observations behind it. */
  evidence: Partial<Record<Variable, Observation[]>>;
  entryIds: string[];
};

/** How far to trust a result. */
export type Status = 'insufficient_data' | 'exploratory' | 'validated';

/** What every Self Lab result carries besides its answer. */
export type Meta = {
  status: Status;
  /** Days (or observations) the result rests on. */
  n: number;
  modelVersion: string;
  limitations: string[];
};
