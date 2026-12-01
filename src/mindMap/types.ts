import type { DayKey } from '@/domain/types';

// What the Mind map screens show (vault Decision 0020). The screens read only
// these shapes, through `useMindMap` and the two questions in `mindMap.ts`, so
// the real model can replace the sample data without touching a screen.
// All scores are on the tag scale, -2..2. Screens turn them into words.

export type SystemId = 'emotion' | 'cognition' | 'rhythm';

/** One link the model found: "A heavy work day → more stress". */
export type Link = {
  /** What moves it, as a person would say it. */
  cause: string;
  /** What happens, already worded with its direction ("more stress", "lower mood"). */
  outcome: string;
  /** The effect on the -2..2 scale. Never shown as a number. */
  effect: number;
  /** The likely range of the effect. Drawn as a faint band. */
  low: number;
  high: number;
};

/** A line from an entry, shown under "In your words". */
export type Quote = { text: string; day: DayKey; mood: number | null; entryId?: string };

export type System = {
  id: SystemId;
  name: string;
  /** The one line under the page title. */
  blurb: string;
  /** What it covers, for the map ("mood, stress"). */
  covers: string;
  /** Share of days you wrote about each part, 0..1. */
  mentions: { label: string; share: number }[];
  links: Link[];
  words: Quote[];
  /** How much you write about it, 0..1. Sizes its circle on the map. */
  weight: number;
};

/** How strongly two systems are tied, 0..1. Thickens the line between them. */
export type Tie = { a: SystemId; b: SystemId; strength: number };

export type ManualLine = {
  id: string;
  topic: string;
  text: string;
  /** Entries behind the line. */
  entryIds: string[];
  /** A pattern that is still forming. */
  early?: boolean;
};

export type LoopStep = {
  from: string;
  to: string;
  /** "same day" or "next day" */
  when: string;
  followed: number;
  times: number;
  /** How many times more often than usual. */
  lift: number;
};

export type Loop = {
  /** The three things, in order round the loop. */
  nodes: [string, string, string];
  steps: LoopStep[];
  early: boolean;
  change: { text: string; check: string };
  /** Mood the next day: rows today low/okay/good, columns tomorrow, as shares 0..1. */
  nextDay: number[][];
  pairs: number;
  otherReadings: string[];
};

export type Version = { day: DayKey; days: number; note: string };

export type Moved = { title: string; was: number; now: number; low: string; high: string; text: string };

export type Fit = {
  equation: string;
  about: string;
  /** Average miss on days the model hadn't seen: the model and two simple guesses. */
  tests: { state: string; model: number; average: number; yesterday: number; days: number }[];
  cannot: string;
};

export type MindMap = {
  systems: System[];
  ties: Tie[];
  /** Days of writing the model was fitted on. */
  days: number;
  updated: DayKey;
  manual: ManualLine[];
  /** Null until the journal has a loop of three things that keep following each other. */
  loop: Loop | null;
  versions: Version[];
  moved: Moved | null;
  fit: Fit;
};

// Design tomorrow

export type TaskId = 'study' | 'creative' | 'exercise' | 'deep' | 'admin' | 'people';
export type Priority = 'rhythm' | 'rest' | 'evening';

export type TomorrowAsk = {
  tasks: { id: TaskId; hours: number | null }[];
  /** Minutes after midnight. */
  wake: number;
  bed: number;
  fixed: { label: string; from: number; to: number }[];
  priority: Priority;
};

export type PlanBlock = { task: TaskId | 'fixed'; label: string; from: number; to: number };

export type Plan = {
  badge: string;
  /** "best" or "good" fit for your rhythm, in words. */
  fit: 'best' | 'good' | 'fair';
  blocks: PlanBlock[];
  longestBreak: number;
  freeEvening: number;
  /** Reasons from your own entries. `up` false marks one that went worse. */
  reasons: { text: string; up: boolean }[];
};

export type Outlook = { state: 'energy' | 'mood' | 'stress'; mid: number; low: number; high: number };

export type TomorrowAnswer = { plans: Plan[]; outlook: Outlook[]; note: string };

// Ask your days

export type DaysAnswer = {
  understood: string[];
  matches: number;
  unclear: number;
  shared: { label: string; these: number; of: number; usually: number }[];
  days: { day: DayKey; lines: string[]; entryId?: string }[];
};

// What if

export type WhatIfState = 'energy' | 'mood' | 'stress' | 'focus';

/** One state over the next three days: as usual, and with the change. */
export type WhatIfPath = {
  state: WhatIfState;
  usual: [number, number, number];
  changed: [number, number, number];
  low: [number, number, number];
  high: [number, number, number];
};

export type WhatIfAnswer = { usualSleep: number; paths: WhatIfPath[]; note: string };
