// SYNTHETIC DATA. A made-up person ("Riya's friend", no real people) whose days
// follow equations we chose, written up as one evening entry a day. Used to
// prove the engine works: if the Self Lab recovers the numbers we planted, the
// maths is wired correctly. It says nothing about how real people work.
import { addDays } from '@/domain/dates';
import type { DayKey, DaySignals, Entry } from '@/domain/types';

import { clamp, rng, type Rng } from './maths';
import { INPUTS, STATES, type StateVar, type Task } from './types';

/** The planted equations: state_d = A * state_(d-1) + B * input_d + c + noise. */
export const PLANTED = {
  A: {
    mood: { mood: 0.3 },
    energy: { energy: 0.35 },
    stress: { stress: 0.4 },
    focus: { energy: 0.2, focus: 0.2 },
    motivation: { mood: 0.2, motivation: 0.3 },
  } as Record<StateVar, Partial<Record<StateVar, number>>>,
  B: {
    mood: { sleep: 0.3, workload: -0.35, exercise: 0.2, social: 0.5 },
    energy: { sleep: 0.55, workload: -0.45, exercise: 0.45 },
    stress: { workload: 0.8, exercise: -0.35, social: -0.3 },
    focus: { sleep: 0.35, workload: -0.3 },
    motivation: { sleep: 0.2, exercise: 0.35 },
  } as Record<StateVar, Partial<Record<(typeof INPUTS)[number], number>>>,
  noise: 0.35,
  /** How much better each task goes at each time (added to that day's focus). */
  window: {
    learning: { morning: 0.9, afternoon: 0, evening: -0.3, night: -0.9 },
    analytical: { morning: 0.5, afternoon: 0.4, evening: -0.2, night: -0.6 },
    creative: { morning: -0.4, afternoon: -0.1, evening: 0.3, night: 0.8 },
    routine: { morning: 0, afternoon: 0.2, evening: 0, night: -0.3 },
  },
};

type Win = 'morning' | 'afternoon' | 'evening' | 'night';
const WIN_WORDS: Record<Win, string[]> = {
  morning: ['in the morning', 'first thing in the morning', 'at 7am', 'at 9am', 'at 10:30am'],
  afternoon: ['in the afternoon', 'after lunch', 'at 2pm', 'at 4pm'],
  evening: ['in the evening', 'at 7pm', 'at 6pm'],
  night: ['late at night', 'at 11pm', 'at night'],
};
const FOCUS_WORDS: Record<number, string[]> = {
  2: ['was completely in the zone', 'was really focused'],
  1: ['felt focused', 'was productive'],
  0: ['focus was okay', 'focus was average'],
  [-1]: ['kept getting distracted', 'found it hard to focus'],
  [-2]: ["couldn't get anything done", 'had zero focus'],
};
const TASK_TEXT: Record<Exclude<Task, 'social'>, string[]> = {
  learning: ['Studied for the stats exam', 'Revised the networks lectures', 'Studied the ML notes'],
  analytical: ['Did some coding on the app', 'Worked through a maths problem set', 'Spent time debugging the backend'],
  creative: ['Worked on my sketches', 'Brainstormed the poster design', 'Played guitar and wrote a song'],
  routine: ['Cleared my emails', 'Did the chores and laundry', 'Sorted out admin'],
};
const SAY: Record<StateVar | 'workload' | 'exercise' | 'social' | 'late', Record<number, string[]>> = {
  mood: { 2: ['Honestly a great day.', 'Felt fulfilled today.'], 1: ['Good day overall.', 'A nice day.'], 0: ['An okay day.', 'An ordinary day.'], [-1]: ['Felt low by the end of it.', 'Bit of a bad day.'], [-2]: ['Terrible day, just want it over.', 'Felt miserable tonight.'] },
  energy: { 2: ['Full of energy all day.'], 1: ['Felt energetic.', 'Felt fresh and well-rested.'], 0: ['Energy was okay.', 'Energy was normal.'], [-1]: ['Felt tired most of the day.', 'A bit sluggish.'], [-2]: ['Completely drained.', 'Exhausted, honestly.'] },
  stress: { 2: ['Really stressed about the submissions.', 'Overwhelmed by everything.'], 1: ['A bit anxious all day.', 'Felt tense.'], 0: ['Stress was manageable.'], [-1]: ['Felt calm.', 'Pretty relaxed.'], [-2]: ['Totally relaxed.', 'So peaceful today.'] },
  focus: {},
  motivation: { 2: ['Super motivated for tomorrow.', 'Fired up about the project.'], 1: ['Felt motivated.'], 0: ['Motivation was so-so.'], [-1]: ["Couldn't be bothered with much.", 'Felt lazy.'], [-2]: ['Zero motivation.'] },
  workload: { 1: ['Heavy day, back-to-back meetings.', 'Deadlines everywhere.', 'Swamped with the handover.'], 0: ['Normal day at work.', 'Regular day, usual workload.'], [-1]: ['Light day at work.', 'Quiet day, not much on.', 'Took the day off.'] },
  exercise: { 1: ['Hit the gym after work.', 'Went for a run.', 'Played football with the college lot.'], 0: ['Skipped the gym again.', 'No workout today.'] },
  social: { 1: ['Dinner with Riya.', 'Hung out with Kabir for a bit.', 'Caught up with Meera over chai.'], 0: ["Didn't see anyone today."] },
  late: { 1: ['Was up late on my phone last night, scrolled till 2am.', 'Doomscrolling again last night.'] },
};
const TITLES = { good: ['A good one', 'Small wins', 'Felt like me'], mid: ['Another day', 'Tuesday energy', 'Just a day'], bad: ['Rough one', 'Long day', 'Heavy'] };

const level = (x: number) => clamp(Math.round(x), -2, 2);
const say = (r: Rng, key: keyof typeof SAY, x: number) => r.pick(SAY[key][x] ?? SAY[key][0] ?? ['']);

export type Synthetic = { entries: Entry[]; signals: DaySignals[]; truth: { day: DayKey; state: Record<StateVar, number>; input: Record<string, number> }[] };

/**
 * Generates `days` evening entries ending on `end`. With `shiftFrom`, days from
 * that index on follow a changed rule (exercise stops lifting mood and starts
 * adding stress), for showing how the model revises itself.
 */
export function generate({ end, days = 60, seed = 7, shiftFrom }: { end: DayKey; days?: number; seed?: number; shiftFrom?: number }): Synthetic {
  const r = rng(seed);
  const entries: Entry[] = [];
  const signals: DaySignals[] = [];
  const truth: Synthetic['truth'] = [];
  let prev: Record<StateVar, number> = { mood: 0.3, energy: 0, stress: 0, focus: 0, motivation: 0.2 };
  let lateNight = 0;
  for (let i = 0; i < days; i++) {
    const day = addDays(end, i - days + 1);
    // Weekends follow a fixed calendar, not today's date, so the demo journal is
    // the same 60 days whenever it is loaded (only the dates move).
    const dow = new Date(`${addDays('2026-12-02', i - days + 1)}T12:00:00`).getDay();
    const weekend = dow === 0 || dow === 6;
    const shifted = shiftFrom !== undefined && i >= shiftFrom;
    // Inputs. Late nights follow low mood and stress (that is the loop), and cost sleep.
    const sleep = clamp(7.2 + (weekend ? 0.5 : 0) - 1.5 * lateNight + 0.6 * r.normal(), 4, 9.5);
    const u = r.next();
    // Days 18 to 30 are an exam-and-deadline stretch: mostly heavy days, which is where the spiral starts.
    const crunch = i >= 18 && i <= 30;
    const workload = weekend ? (u < (crunch ? 0.2 : 0.6) ? -1 : crunch ? 1 : 0) : u < (crunch ? 0.8 : 0.35) ? 1 : u < 0.55 ? -1 : 0;
    const exercise = r.next() < clamp(0.55 + 0.4 * prev.energy, 0.1, 0.9) ? 1 : 0;
    const social = r.next() < (weekend ? 0.7 : 0.35) ? 1 : 0;
    const input = { sleep, workload, exercise, social, lateScreen: lateNight };
    const B = shifted ? { ...PLANTED.B, mood: { ...PLANTED.B.mood, exercise: -0.3 }, stress: { ...PLANTED.B.stress, exercise: 0.3 } } : PLANTED.B;
    const state = {} as Record<StateVar, number>;
    for (const s of STATES) {
      let x = s === 'mood' ? -0.3 : s === 'motivation' ? 0.1 : 0;
      for (const [k, a] of Object.entries(PLANTED.A[s])) x += a! * prev[k as StateVar];
      for (const [k, b] of Object.entries(B[s])) x += b! * (k === 'sleep' ? sleep - 7 : input[k as keyof typeof input]);
      state[s] = clamp(x + PLANTED.noise * r.normal(), -2.4, 2.4);
    }
    truth.push({ day, state: { ...state }, input });

    // The entry: a few sentences, each said only some of the time (most days leave things out).
    const parts: string[] = [];
    if (lateNight && r.next() < 0.6) parts.push(say(r, 'late', 1));
    if (r.next() < 0.9) parts.push(say(r, 'workload', workload));
    const blocks = 1 + (r.next() < 0.5 ? 1 : 0);
    for (let b = 0; b < blocks; b++) {
      const task = r.pick(['learning', 'analytical', 'creative', 'routine'] as const);
      const win = r.pick(['morning', 'afternoon', 'evening', 'night'] as const);
      const outcome = level(state.focus + PLANTED.window[task][win] + 0.3 * r.normal());
      parts.push(`${r.pick(TASK_TEXT[task])} ${r.pick(WIN_WORDS[win])} and ${r.pick(FOCUS_WORDS[outcome])}.`);
    }
    if (exercise ? r.next() < 0.85 : r.next() < 0.5) parts.push(say(r, 'exercise', exercise));
    if (social ? r.next() < 0.85 : r.next() < 0.25) parts.push(say(r, 'social', social));
    if (r.next() < 0.85) parts.push(say(r, 'energy', level(state.energy)));
    if (r.next() < 0.8) parts.push(say(r, 'stress', level(state.stress)));
    if (r.next() < 0.6) parts.push(say(r, 'motivation', level(state.motivation)));
    if (r.next() < 0.9) parts.push(say(r, 'mood', level(state.mood)));
    const m = level(state.mood);
    const hour = 21 + r.int(3);
    entries.push({
      id: `syn-${day}`,
      createdAt: new Date(`${day}T${hour}:${String(r.int(60)).padStart(2, '0')}:00`).getTime(),
      day,
      title: r.pick(m >= 1 ? TITLES.good : m <= -1 ? TITLES.bad : TITLES.mid),
      body: parts.join(' '),
      mood: m + 3,
      source: 'user',
    });
    signals.push({
      day,
      sleepMinutes: Math.round(sleep * 60),
      sleepSource: 'phone-estimate',
      bedAt: null,
      wakeAt: null,
      steps: exercise ? 8000 + r.int(4000) : 2500 + r.int(3000),
      restingHeartRate: null,
      hrv: null,
      screenMinutes: null,
      lateScreenMinutes: lateNight ? 60 + r.int(90) : r.int(20),
      socialMinutes: null,
      unlocks: null,
      source: 'device',
    });
    // Tonight's phone use shows up on tomorrow's row (sleep belongs to the day you wake).
    lateNight = r.next() < clamp(0.08 + 0.45 * (state.mood < -0.5 ? 1 : 0) + 0.25 * (state.energy < -0.5 ? 1 : 0) + 0.2 * (state.stress > 0.5 ? 1 : 0), 0, 0.85) ? 1 : 0;
    prev = state;
  }
  return { entries, signals, truth };
}
