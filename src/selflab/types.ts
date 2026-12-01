// Self Lab: a personal model of what the journal reports (not of the brain).
// Everything here is plain maths run on the phone; the journal never leaves it.
import type { DayKey } from '@/domain/types';

/**
 * The personal state vector X(t) = [C, E, R, G, M, Q], each on a -2..2 scale.
 * cognition: reported focus. emotion: mood, with stress counted against it.
 * rhythm: how close last night's sleep was to your recent usual.
 * energy: reported mental energy. motivation. recovery: feeling rested or run down.
 */
export const STATES = ['cognition', 'emotion', 'rhythm', 'energy', 'motivation', 'recovery'] as const;
export type StateVar = (typeof STATES)[number];
export const STATE_LABEL: Record<StateVar, string> = {
  cognition: 'Cognition',
  emotion: 'Emotion',
  rhythm: 'Rhythm',
  energy: 'Energy',
  motivation: 'Motivation',
  recovery: 'Recovery',
};

/** U(t): things that happened to the day (sleep and late phone in hours or 0/1; the rest 0/1 or -1..1). */
export const INPUTS = ['sleep', 'workload', 'exercise', 'social', 'lateScreen', 'rest'] as const;
export type InputVar = (typeof INPUTS)[number];

/** What the words measure directly. States are built from these. */
export const MEASURES = ['mood', 'stress', 'focus', 'energy', 'motivation', 'recovery'] as const;
export type Measure = (typeof MEASURES)[number];

/** Extra things counted for single modules (not in the state model). */
/** startDelay 1 = hard to start, 0 = started easily. sustained = hours kept going (still going at the end).
 *  disengaged = hours until focus was lost. */
export const EXTRAS = ['coffee', 'progress', 'obstacle', 'startDelay', 'interrupted', 'switching', 'sustained', 'disengaged'] as const;
export type Extra = (typeof EXTRAS)[number];

export type Variable = Measure | InputVar | Extra;

export const TASKS = ['learning', 'analytical', 'creative', 'routine', 'social'] as const;
export type Task = (typeof TASKS)[number];
/** Rhythm curves: one per task, plus reported energy through the day. */
export type Curve = Task | 'energy';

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

/** Something done or felt at a stated time, with how it went (-2..2). Only these feed the time-of-day curves. */
export type TimedObservation = {
  entryId: string;
  day: DayKey;
  task: Curve;
  /** Clock hour 0..24 (centre of the stated window when no exact time was given). */
  hour: number;
  precision: 'hour' | 'window';
  outcome: number;
  /** Stated duration in hours ("for 2 hours"), when given. */
  hours: number | null;
  quote: string;
};

/** A named thing the entry is about: a goal you work on or a concern you carry. */
export type Mention = {
  entryId: string;
  day: DayKey;
  kind: 'goal' | 'concern';
  name: string;
  /** Goals: 1 progress, -1 obstacle, 0 just mentioned. Concerns: intensity 0.5..2. */
  value: number;
  quote: string;
};

/** A day as numbers. Missing means nobody said: it is never filled with zero. */
export type DayFeatures = {
  day: DayKey;
  values: Partial<Record<Variable, number>>;
  /** The state vector for this day; missing where nothing measured it. */
  state: Partial<Record<StateVar, number>>;
  /** Variables reported both ways on one day (e.g. "calm" and "stressed"). */
  conflicts: Variable[];
  /** Variable -> the observations behind it. */
  evidence: Partial<Record<Variable, Observation[]>>;
  /** Activities, goals and concerns mentioned, for attention and the graph. */
  topics: string[];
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

/** A user's correction to what was extracted. Applied before any fitting, so it reaches every module. */
export type Correction =
  | { kind: 'drop'; entryId: string; variable: Variable }
  | { kind: 'rename'; from: string; to: string }
  | { kind: 'ignore'; name: string };
