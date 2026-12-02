// SYNTHETIC DATA. A made-up person (no real people) whose days follow equations
// we chose, written up as one evening entry a day. It proves the engine is wired
// correctly: if the Self Lab recovers the numbers planted here, the maths works.
// It says nothing about how real people work.
import { addDays } from '@/domain/dates';
import type { DayKey, DaySignals, Entry } from '@/domain/types';

import { clamp, rng, type Rng } from './maths';
import type { InputVar, StateVar, Task } from './types';

type Inputs = Record<InputVar, number>;

/** Every equation planted in the synthetic person. */
export const PLANTED = {
  /** x_d = c + A x_(d-1) + B u_d + noise (sleep enters as hours - 7). Rhythm is derived from sleep, not planted. */
  A: {
    cognition: { cognition: 0.2, energy: 0.25 },
    emotion: { emotion: 0.3, energy: 0.2 },
    energy: { energy: 0.3, recovery: 0.2 },
    motivation: { motivation: 0.4 },
    recovery: { recovery: 0.35 },
  } as Partial<Record<StateVar, Partial<Record<StateVar, number>>>>,
  B: {
    cognition: { sleep: 0.3, workload: -0.3 },
    emotion: { sleep: 0.25, workload: -0.35, exercise: 0.25, social: 0.4 },
    energy: { sleep: 0.5, workload: -0.45, exercise: 0.3, rest: 0.25 },
    motivation: { exercise: 0.25 },
    recovery: { rest: 0.5, social: 0.25, workload: -0.4, sleep: 0.2 },
  } as Partial<Record<StateVar, Partial<Record<InputVar, number>>>>,
  noise: 0.35,
  /** Motivation momentum: M_d += 0.45 * progress_(d-1) - 0.4 * obstacle_(d-1). */
  momentum: { progress: 0.45, obstacle: -0.4 },
  /** Time-of-day curves (added to the day's cognition for each task; energy curve added to energy). */
  curves: {
    learning: { peak: 9.5, amp: 0.9, amp2: 0 },
    analytical: { peak: 11, amp: 0.6, amp2: 0.3 },
    creative: { peak: 22, amp: 0.8, amp2: 0 },
    routine: { peak: 14, amp: 0.3, amp2: 0 },
    energy: { peak: 10, amp: 0.7, amp2: 0.4 },
  } as Record<Exclude<Task, 'social'> | 'energy', { peak: number; amp: number; amp2: number }>,
  /** Focus spans: hours until focus is lost (exponential), and hours to get going. */
  inertia: { meanSustained: 1.5, switchingCost: -0.4, hardStartCost: -0.3 },
  /** Each hour of focused work beyond 3 costs this much energy (the energy budget). */
  taskHourCost: -0.12,
  /** The internship concern fades with this rate per day (half-life ln2/0.3 = 2.3 days). */
  concernDecay: 0.3,
};

export const curveAt = (c: { peak: number; amp: number; amp2: number }, h: number) =>
  c.amp * Math.cos((2 * Math.PI * (h - c.peak)) / 24) + c.amp2 * Math.cos((4 * Math.PI * (h - c.peak)) / 24);

const level = (x: number) => clamp(Math.round(x), -2, 2);
const say = (r: Rng, table: Record<number, string[]>, x: number) => r.pick(table[x] ?? table[0] ?? ['']);
const ampm = (h: number) => (h === 12 ? '12pm' : h > 12 ? `${h - 12}pm` : `${h}am`);
const win = (h: number) => (h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : h < 21 ? 'in the evening' : 'late at night');

const FOCUS: Record<number, string[]> = {
  2: ['was completely in the zone', 'was really focused'],
  1: ['felt focused', 'was productive'],
  0: ['focus was okay', 'focus was average'],
  [-1]: ['kept getting distracted', 'found it hard to focus'],
  [-2]: ["couldn't get anything done", 'had zero focus'],
};
const TASK_TEXT: Record<Exclude<Task, 'social'>, string[]> = {
  learning: ['Studied for the stats exam', 'Revised the networks lectures', 'Studied the ML notes'],
  analytical: ['Did some coding on the app', 'Worked through a maths problem set', 'Spent time debugging the backend'],
  creative: ['Drew some sketches', 'Brainstormed the poster design', 'Played guitar and wrote a song'],
  routine: ['Cleared my emails', 'Did the chores and laundry', 'Sorted out admin'],
};
const SAY: Record<string, Record<number, string[]>> = {
  mood: { 2: ['Honestly a great day.', 'Felt fulfilled today.'], 1: ['Good day overall.', 'A nice day.'], 0: ['An okay day.', 'An ordinary day.'], [-1]: ['Felt low by the end of it.', 'Bit of a bad day.'], [-2]: ['Terrible day, just want it over.', 'Felt miserable tonight.'] },
  energy: { 2: ['Full of energy all day.'], 1: ['Felt energetic.'], 0: ['Energy was okay.', 'Energy was normal.'], [-1]: ['Felt tired most of the day.', 'A bit sluggish overall.'], [-2]: ['Completely drained.', 'Exhausted, honestly.'] },
  stress: { 2: ['Really stressed about the submissions.', 'Overwhelmed by everything.'], 1: ['A bit anxious all day.', 'Felt tense.'], 0: ['Stress was manageable.'], [-1]: ['Felt calm.', 'Pretty relaxed.'], [-2]: ['Totally relaxed.', 'So peaceful today.'] },
  motivation: { 2: ['Super motivated for tomorrow.', 'Fired up about the project.'], 1: ['Felt motivated.'], 0: ['Motivation was so-so.'], [-1]: ["Couldn't be bothered with much.", 'Felt lazy.'], [-2]: ['Zero motivation.'] },
  recovery: { 2: ['Feel fully recharged.'], 1: ['Felt rested.', 'Feel refreshed.'], 0: ['Somewhat rested.'], [-1]: ['Feeling run down.', 'Worn out.'], [-2]: ['Running on empty.', 'Properly burnt out.'] },
  workload: { 1: ['Heavy day, back-to-back meetings.', 'Deadlines everywhere.', 'Swamped with the handover.'], 0: ['Normal day at work.', 'Regular day, usual workload.'], [-1]: ['Light day at work.', 'Quiet day, not much on.'] },
  exercise: { 1: ['Hit the gym after work.', 'Went for a run.', 'Played football with the college lot.'], 0: ['Skipped the gym again.', 'No workout today.'] },
  social: {
    1: ['Dinner with Riya.', 'Hung out with Kabir for a bit.', 'Caught up with Meera over chai.'],
    0: ["Didn't see anyone today."],
  },
  rest: { 1: ['Took a nap after lunch.', 'Went for a walk to clear my head.', 'Meditated for a bit.'], 0: ['Worked through lunch, no break.'] },
  late: { 1: ['Was up late on my phone last night, scrolled till 2am.', 'Doomscrolling again last night.'] },
  energyAt: { 2: ['Was really alert'], 1: ['Felt alert'], 0: ['Energy was okay'], [-1]: ['Felt sluggish'], [-2]: ['Completely crashed'] },
};
const TITLES = { good: ['A good one', 'Small wins', 'Felt like me'], mid: ['Another day', 'Just a day', 'Middle of the week'], bad: ['Rough one', 'Long day', 'Heavy'] };

export type Synthetic = {
  entries: Entry[];
  signals: DaySignals[];
  truth: { day: DayKey; state: Record<StateVar, number>; input: Inputs }[];
};

/** The latest Tuesday on or before `day`: the demo journal always ends on one, so every load is identical. */
export function demoEnd(day: DayKey): DayKey {
  let d = day;
  while (new Date(`${d}T12:00:00`).getDay() !== 2) d = addDays(d, -1);
  return d;
}

/**
 * Generates `days` evening entries ending on `end`. With `shiftFrom`, days from
 * that index on follow a changed rule (exercise stops lifting emotion), for
 * showing how hypotheses and the model revise themselves.
 */
export function generate({ end, days = 60, seed = 7, shiftFrom, crunch: withCrunch = true }: { end: DayKey; days?: number; seed?: number; shiftFrom?: number; crunch?: boolean }): Synthetic {
  const r = rng(seed);
  const entries: Entry[] = [];
  const signals: DaySignals[] = [];
  const truth: Synthetic['truth'] = [];
  let prev: Record<StateVar, number> = { cognition: 0, emotion: 0.2, rhythm: 0, energy: 0, motivation: 0.2, recovery: 0 };
  let lateNight = 0;
  let progressY = 0;
  let obstacleY = 0;
  const pairsLeft = [
    { after: 20, text: 'Dinner with Riya and Kabir.' },
    { after: 45, text: 'Studied with Kabir and Meera at the library.' },
  ];
  for (let i = 0; i < days; i++) {
    const day = addDays(end, i - days + 1);
    // Real weekdays. The demo loader always ends on a Tuesday, so every load is the same 60 days.
    const dow = new Date(`${day}T12:00:00`).getDay();
    const weekend = dow === 0 || dow === 6;
    const shifted = shiftFrom !== undefined && i >= shiftFrom;
    // Days 18 to 32 are an exam-and-deadline stretch: mostly heavy days and less sleep.
    const crunch = withCrunch && i >= 18 && i <= 32;
    // Days 45 to 53 are a shorter rough patch inside the last four weeks: heavy days and
    // late nights on the phone. Short sleep and low days follow from the planted equations,
    // so the four-week Patterns page has something real to find.
    const rough = withCrunch && i >= 45 && i <= 53;
    const u = r.next();
    const input: Inputs = {
      sleep: clamp(7.1 + (weekend ? 1.0 : 0) - (crunch ? 0.5 : 0) - 1.5 * lateNight + 0.5 * r.normal(), 4, 9.5),
      workload: weekend ? (u < (crunch || rough ? 0.15 : 0.6) ? -1 : (crunch || rough) && u < 0.75 ? 1 : 0) : u < (crunch || rough ? 0.9 : 0.35) ? 1 : u < 0.55 ? -1 : 0,
      exercise: r.next() < clamp(0.55 + 0.4 * prev.energy, 0.1, 0.9) ? 1 : 0,
      social: r.next() < (weekend ? 0.7 : 0.35) ? 1 : 0,
      lateScreen: lateNight,
      // Run-down days usually get a rest; in the late rough patch you push through instead.
      rest: r.next() < clamp((weekend ? 0.5 : 0.2) + (prev.recovery < -0.5 && !rough ? 0.3 : 0), 0, 0.9) ? 1 : 0,
    };
    // Coffee goes with weekends (and so with longer sleep) but does nothing itself.
    const coffee = r.next() < (weekend ? 0.9 : 0.08) ? 1 : 0;
    // The day's work blocks are drawn first: their total length drains energy.
    const nBlocks = 1 + (r.next() < 0.5 ? 1 : 0) + (r.next() < 0.25 ? 1 : 0);
    const blocks = Array.from({ length: nBlocks }, () => ({ task: r.pick(['learning', 'analytical', 'creative', 'routine'] as const), hour: 7 + r.int(17), hours: 1 + r.int(3) }));
    const taskHours = blocks.reduce((a, b) => a + b.hours, 0);
    const B = shifted ? { ...PLANTED.B, emotion: { ...PLANTED.B.emotion, exercise: -0.3 } } : PLANTED.B;
    const state = { ...prev } as Record<StateVar, number>;
    for (const s of ['cognition', 'emotion', 'energy', 'motivation', 'recovery'] as const) {
      let x = s === 'emotion' ? -0.1 : 0;
      for (const [k, a] of Object.entries(PLANTED.A[s] ?? {})) x += a! * prev[k as StateVar];
      for (const [k, b] of Object.entries(B[s] ?? {})) x += b! * (k === 'sleep' ? input.sleep - 7 : input[k as InputVar]);
      if (s === 'motivation') x += PLANTED.momentum.progress * progressY + PLANTED.momentum.obstacle * obstacleY;
      if (s === 'energy') x += PLANTED.taskHourCost * (taskHours - 3);
      state[s] = clamp(x + PLANTED.noise * r.normal(), -2.4, 2.4);
    }
    state.rhythm = 0;
    truth.push({ day, state: { ...state }, input: { ...input } });

    const parts: string[] = [];
    if (lateNight && r.next() < 0.6) parts.push(say(r, SAY.late, 1));
    if (r.next() < 0.9) parts.push(say(r, SAY.workload, input.workload));
    if (coffee && r.next() < 0.8) parts.push(r.pick(['Had a coffee first thing.', 'Two coffees today.', 'Grabbed a latte on the way.']));
    else if (!coffee && r.next() < 0.5) parts.push('No coffee today.');

    // Work blocks: a task at a stated time, for a stated length, and how it went.
    const switching = nBlocks >= 3 && r.next() < 0.7;
    for (const { task, hour, hours } of blocks) {
      const hardStart = r.next() < 0.25 + (state.energy < -0.5 ? 0.35 : 0);
      const outcome = level(state.cognition + curveAt(PLANTED.curves[task], hour) + (switching ? PLANTED.inertia.switchingCost : 0) + (hardStart ? PLANTED.inertia.hardStartCost : 0) + 0.3 * r.normal());
      const when =r.next() < 0.5 ? `at ${ampm(hour)}` : win(hour);
      parts.push(`${r.pick(TASK_TEXT[task])} for ${hours === 1 ? 'an hour' : `${hours} hours`} ${when} and ${r.pick(FOCUS[outcome])}.`);
      if (r.next() < 0.45) parts.push(hardStart ? 'Took ages to get started on it.' : 'Got started straight away.');
      if (r.next() < 0.4) {
        // Hours until focus goes: exponential with the planted mean, cut off at the block's length.
        const span = -Math.log(Math.max(r.next(), 1e-6)) * PLANTED.inertia.meanSustained;
        parts.push(span < hours ? `Lost focus after ${Math.max(10, Math.round((span * 60) / 10) * 10)} minutes.` : `Kept going for ${hours === 1 ? 'an hour' : `${hours} hours`} straight.`);
      }
    }
    if (switching) parts.push('Kept switching between the app and emails.');
    if (r.next() < 0.55) {
      const h = r.pick([8, 10, 11, 13, 15, 16, 18, 20, 22]);
      parts.push(`${say(r, SAY.energyAt, level(state.energy + curveAt(PLANTED.curves.energy, h) + 0.25 * r.normal()))} ${r.next() < 0.5 ? `at ${ampm(h)}` : win(h)}.`);
    }
    if (input.exercise ? r.next() < 0.85 : r.next() < 0.5) parts.push(say(r, SAY.exercise, input.exercise));
    if (input.social ? r.next() < 0.85 : r.next() < 0.25) {
      const line = say(r, SAY.social, input.social);
      // Two get-togethers with two friends at once (the first social day after day 20, and after day 45),
      // so the People flowers' threads cross twice. Same random draws either way, so nothing else moves.
      const pair = input.social && pairsLeft.length && i >= pairsLeft[0].after ? pairsLeft.shift()!.text : null;
      parts.push(pair ?? line);
    }
    if (input.rest ? r.next() < 0.85 : r.next() < 0.2) parts.push(say(r, SAY.rest, input.rest));

    // Goals: progress and obstacles drive tomorrow's motivation (momentum).
    const goal = i < 45 ? r.pick(['thesis', 'app']) : 'thesis';
    const g = r.next();
    progressY = g < 0.3 + (state.cognition > 0 ? 0.25 : 0) ? 1 : 0;
    obstacleY = !progressY && g < 0.75 && r.next() < 0.3 + (state.cognition < 0 ? 0.25 : 0) ? 1 : 0;
    if (progressY) parts.push(`Made good progress on the ${goal}.`);
    else if (obstacleY) parts.push(`Got stuck on the ${goal} because of a nasty bug.`);
    else if (r.next() < 0.3) parts.push(`Worked on the ${goal} for a bit.`);

    // Concerns: the internship rejection fades; money worries keep coming back.
    if (i >= 12 && i <= 24) {
      const t = i - 12;
      const intensity = 2 * Math.exp(-PLANTED.concernDecay * t);
      if ([0, 1, 2, 4, 6, 9].includes(t)) parts.push(intensity >= 1.5 ? 'Still really gutted about the internship.' : intensity >= 0.75 ? 'Still upset about the internship.' : 'A bit bothered about the internship.');
      if (t === 12) parts.push('Finally made peace with the internship.');
    }
    if (i % 9 === 4) parts.push('Worried about money, again.');

    if (r.next() < 0.85) parts.push(say(r, SAY.energy, level(state.energy)));
    if (r.next() < 0.75) parts.push(say(r, SAY.stress, level(-0.6 * state.emotion + 0.6 * input.workload + 0.3 * r.normal())));
    if (r.next() < 0.6) parts.push(say(r, SAY.motivation, level(state.motivation)));
    if (r.next() < 0.6) parts.push(say(r, SAY.recovery, level(state.recovery)));
    if (r.next() < 0.9) parts.push(say(r, SAY.mood, level(state.emotion + 0.25 * r.normal())));
    const m = level(state.emotion);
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
      sleepMinutes: Math.round(input.sleep * 60),
      sleepSource: 'phone-estimate',
      bedAt: null,
      wakeAt: null,
      steps: input.exercise ? 8000 + r.int(4000) : 2500 + r.int(3000),
      restingHeartRate: null,
      hrv: null,
      screenMinutes: null,
      lateScreenMinutes: lateNight ? 60 + r.int(90) : r.int(20),
      socialMinutes: null,
      unlocks: null,
      source: 'device',
    });
    // Tonight's phone use shows up on tomorrow's row (sleep belongs to the day you wake).
    lateNight = r.next() < clamp(0.08 + (rough ? 0.6 : 0) + 0.45 * (state.emotion < -0.5 ? 1 : 0) + 0.25 * (state.energy < -0.5 ? 1 : 0), 0, 0.85) ? 1 : 0;
    prev = state;
  }
  return { entries, signals, truth };
}
