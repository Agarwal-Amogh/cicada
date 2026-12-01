import type { DaysAnswer, MindMap, TomorrowAnswer, TomorrowAsk, WhatIfAnswer, WhatIfState } from './types';

// Sample data for the Mind map, taken from the Self Lab test build (vault
// Decision 0020). It stands in until the real model is connected: replace
// `SAMPLE_MIND_MAP`, `sampleTomorrow` and `sampleDays` with the model's output.

export const SAMPLE_MIND_MAP: MindMap = {
  days: 60,
  updated: '2026-12-01',
  systems: [
    {
      id: 'emotion',
      name: 'Emotion',
      blurb: 'Mood and stress, as you wrote them.',
      covers: 'mood, stress',
      weight: 1,
      mentions: [
        { label: 'Mood', share: 0.95 },
        { label: 'Stress', share: 0.83 },
      ],
      links: [
        { cause: 'A heavy work day', outcome: 'more stress', effect: 0.72, low: 0.6, high: 0.83 },
        { cause: 'A heavy work day', outcome: 'lower mood', effect: -0.3, low: -0.39, high: -0.18 },
        { cause: 'Each extra hour of sleep', outcome: 'better mood', effect: 0.29, low: 0.19, high: 0.38 },
        { cause: 'Yesterday’s stress', outcome: 'more stress', effect: 0.26, low: 0.11, high: 0.41 },
        { cause: 'Yesterday’s energy', outcome: 'less stress', effect: -0.15, low: -0.3, high: -0.02 },
      ],
      words: [
        { text: 'Stress was manageable.', day: '2026-12-01', mood: 0 },
        { text: 'A nice day.', day: '2026-11-28', mood: 1 },
        { text: 'Pretty relaxed.', day: '2026-11-28', mood: 1 },
        { text: 'An okay day.', day: '2026-11-29', mood: 0 },
      ],
    },
    {
      id: 'cognition',
      name: 'Cognition',
      blurb: 'Focus and motivation, from how your work went.',
      covers: 'focus, drive',
      weight: 0.85,
      mentions: [
        { label: 'Focus', share: 1 },
        { label: 'Motivation', share: 0.68 },
      ],
      links: [
        { cause: 'A heavy work day', outcome: 'less focus', effect: -0.37, low: -0.48, high: -0.23 },
        { cause: 'Yesterday’s energy', outcome: 'more focus', effect: 0.35, low: 0.22, high: 0.45 },
        { cause: 'Each extra hour of sleep', outcome: 'more focus', effect: 0.32, low: 0.24, high: 0.43 },
        { cause: 'Each extra hour of sleep', outcome: 'more motivation', effect: 0.29, low: 0.19, high: 0.37 },
        { cause: 'Yesterday’s motivation', outcome: 'less focus', effect: -0.35, low: -0.52, high: -0.16 },
      ],
      words: [
        { text: 'Felt motivated.', day: '2026-12-01', mood: 1 },
        { text: 'Spent time debugging the backend first thing in the morning and focus was okay.', day: '2026-12-01', mood: 0 },
        { text: 'Studied the ML notes at night and found it hard to focus.', day: '2026-11-30', mood: -1 },
      ],
    },
    {
      id: 'rhythm',
      name: 'Rhythm',
      blurb: 'Energy, sleep and late nights: the body side of your days.',
      covers: 'energy, sleep',
      weight: 0.8,
      mentions: [
        { label: 'Sleep', share: 1 },
        { label: 'A late night on the phone', share: 1 },
        { label: 'Energy', share: 0.92 },
      ],
      links: [
        { cause: 'Exercise', outcome: 'more energy', effect: 0.58, low: 0.34, high: 0.72 },
        { cause: 'Each extra hour of sleep', outcome: 'more energy', effect: 0.55, low: 0.44, high: 0.65 },
        { cause: 'A heavy work day', outcome: 'less energy', effect: -0.41, low: -0.54, high: -0.28 },
        { cause: 'Yesterday’s motivation', outcome: 'more energy', effect: 0.27, low: 0.04, high: 0.44 },
        { cause: 'Yesterday’s energy', outcome: 'more energy', effect: 0.22, low: 0.12, high: 0.33 },
      ],
      words: [
        { text: 'Felt fresh and well-rested.', day: '2026-11-29', mood: 1 },
        { text: 'Felt energetic.', day: '2026-11-28', mood: 1 },
        { text: 'A bit sluggish.', day: '2026-11-27', mood: -1 },
        { text: 'Exhausted, honestly.', day: '2026-11-26', mood: -2 },
      ],
    },
  ],
  ties: [
    { a: 'emotion', b: 'rhythm', strength: 0.9 },
    { a: 'cognition', b: 'rhythm', strength: 0.7 },
    { a: 'emotion', b: 'cognition', strength: 0.3 },
  ],
  manual: [
    { id: 'm1', topic: 'Energy', text: 'On days you exercise, your energy tends to be higher.', entryIds: [] },
    { id: 'm2', topic: 'Energy', text: 'Each extra hour of sleep lifts your energy the next day.', entryIds: [] },
    { id: 'm3', topic: 'Energy', text: 'A heavy work day tends to leave you with less energy.', entryIds: [] },
    { id: 'm4', topic: 'Stress', text: 'On a heavy work day, your stress tends to be higher. This is your strongest link.', entryIds: [] },
    { id: 'm5', topic: 'When you work best', text: 'Your learning work has gone best in the morning.', entryIds: [] },
    {
      id: 'm6',
      topic: 'Loops',
      text: 'A pattern that repeats: a late night on the phone, then under 6.5 h of sleep, then a low mood, and back.',
      entryIds: [],
      early: true,
    },
  ],
  loop: {
    nodes: ['Late night on the phone', 'Under 6.5 h of sleep', 'A low mood'],
    early: true,
    steps: [
      { from: 'A late night on the phone', to: 'under 6.5 h of sleep', when: 'same day', followed: 10, times: 11, lift: 3.64 },
      { from: 'Under 6.5 h of sleep', to: 'a low mood', when: 'same day', followed: 7, times: 15, lift: 2.22 },
      { from: 'A low mood', to: 'a late night on the phone', when: 'next day', followed: 8, times: 12, lift: 3.58 },
    ],
    change: {
      text: 'For one week, charge your phone outside the bedroom on evenings that felt low.',
      check: 'Just keep writing as usual. Cicada will check whether short sleep still follows late nights.',
    },
    nextDay: [
      [0.53, 0.4, 0.07],
      [0.15, 0.61, 0.24],
      [0.13, 0.53, 0.33],
    ],
    pairs: 54,
    otherReadings: [
      'A busy stretch can cause several of these at once.',
      'A bad day can change how the next entry reads.',
      'Many links were tested, so a few will look strong by chance.',
    ],
  },
  versions: [
    { day: '2026-11-01', days: 30, note: 'The first version. Later ones are compared with this.' },
    { day: '2026-11-16', days: 45, note: 'Nothing moved much.' },
    { day: '2026-12-01', days: 60, note: 'One link changed.' },
  ],
  moved: {
    title: 'Late nights hurt your focus less.',
    was: -0.36,
    now: -0.19,
    low: 'less focus',
    high: 'more focus',
    text: 'A late night on the phone still lowers next-day focus, about half as much as a month ago.',
  },
  fit: {
    equation: 'today = c + A·yesterday + B·inputs',
    about:
      'Five states (mood, energy, stress, focus, motivation) and five inputs (sleep, workload, exercise, people, late phone use). Ranges come from 200 refits on resampled days, and the refits agree closely.',
    tests: [
      { state: 'Mood', model: 0.41, average: 0.5, yesterday: 0.47, days: 43 },
      { state: 'Energy', model: 0.45, average: 0.88, yesterday: 0.76, days: 41 },
      { state: 'Stress', model: 0.5, average: 0.83, yesterday: 0.56, days: 36 },
      { state: 'Focus', model: 0.54, average: 0.77, yesterday: 0.73, days: 46 },
      { state: 'Motivation', model: 0.41, average: 0.61, yesterday: 0.59, days: 27 },
    ],
    cannot:
      'It describes what your journal reports, not what your brain does. Links are associations: one thing going with another is not proof that it causes it.',
  },
};

const h = (hours: number) => hours * 60;

/** Stands in for the planner. Ignores most of the ask; returns the test build's two plans. */
export function sampleTomorrow(ask: TomorrowAsk): TomorrowAnswer {
  const fixed = ask.fixed.map((f) => ({ task: 'fixed' as const, label: f.label, from: f.from, to: f.to }));
  return {
    plans: [
      {
        badge: 'Best for your rhythm',
        fit: 'best',
        blocks: [{ task: 'study', label: 'Study', from: h(7), to: h(8) }, ...fixed, { task: 'creative', label: 'Creative', from: h(21), to: h(22) }],
        longestBreak: h(8),
        freeEvening: h(1),
        reasons: [
          { text: 'Study at 07:00: your learning has gone better in the morning (10 entries).', up: true },
          { text: 'Creative at 21:00: your creative work has gone better at night (4 entries).', up: true },
        ],
      },
      {
        badge: 'Most rest',
        fit: 'good',
        blocks: [{ task: 'study', label: 'Study', from: h(7), to: h(8) }, { task: 'creative', label: 'Creative', from: h(8), to: h(9) }, ...fixed],
        longestBreak: h(10),
        freeEvening: h(10),
        reasons: [
          { text: 'Study at 07:00, as in the first plan.', up: true },
          { text: 'Creative at 08:00: morning creative work has gone worse (4 entries).', up: false },
        ],
      },
    ],
    outlook: [
      { state: 'energy', mid: 1.44, low: 0.82, high: 2 },
      { state: 'mood', mid: 0.54, low: -0.01, high: 1.11 },
      { state: 'stress', mid: -0.97, low: -1.82, high: -0.2 },
    ],
    note: 'From 400 runs of your model with this day’s sleep and workload. A range, not a promise.',
  };
}

/** Stands in for the search. Returns the test build's answer for "calm and energetic". */
export function sampleDays(query: string): DaysAnswer {
  void query;
  return {
    understood: ['calm · low stress', 'energetic · high energy'],
    matches: 14,
    unclear: 14,
    shared: [
      { label: 'A light day', these: 10, of: 13, usually: 0.24 },
      { label: '7.5 h of sleep or more', these: 9, of: 14, usually: 0.33 },
      { label: 'Exercised', these: 11, of: 11, usually: 0.77 },
    ],
    days: [
      { day: '2026-10-09', lines: ['Totally relaxed.', 'Full of energy all day.'] },
      { day: '2026-11-07', lines: ['So peaceful today.', 'Full of energy all day.'] },
      { day: '2026-10-07', lines: ['So peaceful today.', 'Felt energetic.'] },
      { day: '2026-11-14', lines: ['Totally relaxed.', 'Full of energy all day.'] },
    ],
  };
}

export const ASK_IDEAS = ['When was I calm and energetic?', 'Stressed but still productive', 'Happy days with friends'];

/**
 * Stands in for running the model forward. Uses the sample model's sleep links
 * (per hour of sleep), fading over three days.
 */
export function sampleWhatIf(sleep: number): WhatIfAnswer {
  const usualSleep = 7;
  const fade = [1, 0.4, 0.15];
  const states: { state: WhatIfState; base: number; perHour: number }[] = [
    { state: 'energy', base: 0.3, perHour: 0.55 },
    { state: 'mood', base: 0.2, perHour: 0.29 },
    { state: 'focus', base: 0.2, perHour: 0.32 },
    { state: 'stress', base: 0.1, perHour: -0.12 },
  ];
  const clamp = (v: number) => Math.max(-2, Math.min(2, v));
  const three = (f: (day: number) => number) => [f(0), f(1), f(2)] as [number, number, number];
  return {
    usualSleep,
    paths: states.map(({ state, base, perHour }) => {
      const changed = three((d) => clamp(base + perHour * (sleep - usualSleep) * fade[d]));
      return {
        state,
        usual: three(() => base),
        changed,
        low: three((d) => clamp(changed[d] - 0.45 - 0.1 * d)),
        high: three((d) => clamp(changed[d] + 0.45 + 0.1 * d)),
      };
    }),
    note: 'Only sleep changes here; everything else is held as usual. A range, not a promise.',
  };
}
