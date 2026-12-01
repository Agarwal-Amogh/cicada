// Extraction: entry text -> observations, each with its exact quote and position.
// Ordinal anchors only: "exhausted" is -2 energy, never "31% energy". A sentence
// gives at most one value per variable, so repeating a word doesn't count twice.
// Times come only from words in the entry ("in the morning", "at 7am"), never
// from when the entry was saved.
import type { DaySignals, Entry } from '@/domain/types';

import type { Observation, Task, TimedObservation, Variable } from './types';

type Anchor = [value: number, pattern: RegExp];

/** First match wins, so the more specific phrases come first. */
const ANCHORS: Partial<Record<Variable, Anchor[]>> = {
  energy: [
    [0, /\b(energy was (okay|fine|normal|average)|normal energy)\b/i],
    [-2, /\b(exhausted|drained|wiped out|burnt out|completely dead)\b/i],
    [2, /\b(full of energy|so much energy|buzzing)\b/i],
    [-1, /\b(tired|sluggish|low energy|sleepy)\b/i],
    [1, /\b(energetic|energi[sz]ed|felt fresh|well[- ]rested)\b/i],
  ],
  stress: [
    [0, /\bstress was (manageable|fine|okay|normal)\b/i],
    [2, /\b(really stressed|overwhelmed|panick\w*|very anxious)\b/i],
    [-2, /\b(totally relaxed|completely at peace|so peaceful)\b/i],
    [1, /\b(stressed|anxious|tense|on edge|worried)\b/i],
    [-1, /\b(calm|relaxed|at ease)\b/i],
  ],
  mood: [
    [0, /\b(an? (okay|average|ordinary|fine) day)\b/i],
    [-2, /\b(terrible day|awful day|miserable|horrible day|hopeless)\b/i],
    [2, /\b(great day|amazing day|best day|really happy|so happy|fulfilled|wonderful day)\b/i],
    [-1, /\b(bad day|felt low|feeling low|felt down|sad|frustrated|annoyed|meh day)\b/i],
    [1, /\b(good day|happy|content|nice day|pleased)\b/i],
  ],
  focus: [
    [0, /\bfocus was (okay|average|fine|so-so)\b/i],
    [-2, /\b(couldn'?t get anything done|totally scattered|zero focus)\b/i],
    [2, /\b(in the zone|deep focus|flow state|super focused|really focused)\b/i],
    [-1, /\b(distracted|unfocused|couldn'?t focus|hard to focus|procrastinat\w*)\b/i],
    [1, /\b(focused|productive|concentrated|got a lot done)\b/i],
  ],
  motivation: [
    [0, /\bmotivation was (okay|average|so-so)\b/i],
    [-2, /\b(zero motivation|completely unmotivated)\b/i],
    [2, /\b(super motivated|fired up|really driven)\b/i],
    [-1, /\b(unmotivated|couldn'?t be bothered|no motivation|lazy)\b/i],
    [1, /\b(motivated|eager|keen to)\b/i],
  ],
  workload: [
    [1, /\b(heavy day|back[- ]to[- ]back|deadlines?|swamped|overloaded|crunch)\b/i],
    [-1, /\b(light day|easy day|quiet day|day off)\b/i],
    [0, /\b(normal day|usual workload|regular day)\b/i],
  ],
  exercise: [
    [0, /\b(skipped the gym|skipped my run|no workout|didn'?t work ?out|missed the gym)\b/i],
    [1, /\b(gym|went for a run|workout|worked out|played football|played cricket|yoga|swim(ming)?)\b/i],
  ],
  social: [
    [0, /\b(alone all day|didn'?t see anyone|stayed in by myself)\b/i],
    [1, /\b(met up|hung out|caught up with|dinner with|drinks with|called (mum|mom|dad)|with friends)\b/i],
  ],
  lateScreen: [
    [1, /\b(scroll\w* (on my phone )?(till|until) \d|doomscroll\w*|up late on my phone|reels till)/i],
    [0, /\b(put my phone away|no phone after)\b/i],
  ],
};

/** Variables where "not X" makes sense to flip; "not at the gym" is not a workout value. */
const NEGATABLE: Variable[] = ['energy', 'stress', 'mood', 'focus', 'motivation'];
const NEGATION = /\b(not|never|wasn'?t|isn'?t|didn'?t feel|don'?t feel|no longer|without)\s+(\w+\s+)?$/i;

const TASK_WORDS: [Task, RegExp][] = [
  ['learning', /\b(stud(y|ied|ying)|revis(ed|ion|ing)|lectures?|learn(ed|ing|t))\b/i],
  ['analytical', /\b(cod(ed|ing)|debugg\w*|maths?|problem sets?|analysis|spreadsheets?|programm\w*)\b/i],
  ['creative', /\b(wr(ote|iting) (a |my )?(story|poem|song|blog|script)|draw\w*|sketch\w*|design(ed|ing)|paint\w*|music|brainstorm\w*|guitar)\b/i],
  ['routine', /\b(emails?|chores|laundry|admin|errands|clean(ed|ing))\b/i],
  ['social', /\b(met up|hung out|caught up with|dinner with|drinks with)\b/i],
];

/** Stated time windows and their hours (start, end, centre). Exact times win over these. */
const WINDOWS: [RegExp, number][] = [
  [/\b(early morning|in the morning|this morning|morning)\b/i, 9],
  [/\b(after lunch|in the afternoon|this afternoon|afternoon)\b/i, 14.5],
  [/\b(in the evening|this evening|evening)\b/i, 19],
  [/\b(late at night|at night|tonight|midnight)\b/i, 23],
];
const CLOCK = /\b(?:at |around |from )?(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i;

/** Splits text into sentences, keeping each sentence's start offset. */
export function sentences(text: string): { text: string; start: number }[] {
  const out: { text: string; start: number }[] = [];
  const re = /[^.!?\n]+[.!?]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) if (m[0].trim()) out.push({ text: m[0], start: m.index });
  return out;
}

function find(sentence: string, variable: Variable) {
  for (const [value, pattern] of ANCHORS[variable] ?? []) {
    const m = pattern.exec(sentence);
    if (!m) continue;
    const before = sentence.slice(0, m.index);
    const negated = value !== 0 && NEGATABLE.includes(variable) && NEGATION.test(before);
    // Negating a good word gives the mild bad one ("not focused" -> -1, "not calm" -> stress 1);
    // negating a bad word gives neutral ("not tired" -> 0). Never a strong claim.
    const good = variable === 'stress' ? value < 0 : value > 0;
    const v = negated ? (good ? (variable === 'stress' ? 1 : -1) : 0) : value;
    return { value: v, index: m.index, length: m[0].length, negated };
  }
  return null;
}

export function clockHour(sentence: string): { hour: number; precision: 'hour' | 'window' } | null {
  const c = CLOCK.exec(sentence);
  if (c) {
    let h = Number(c[1]) % 12;
    if (c[3].toLowerCase() === 'pm') h += 12;
    return { hour: h + (c[2] ? Number(c[2]) / 60 : 0), precision: 'hour' };
  }
  for (const [re, centre] of WINDOWS) if (re.test(sentence)) return { hour: centre, precision: 'window' };
  return null;
}

/** Observations and timed task outcomes from one entry. Dreams, letters and deleted entries never count. */
export function extractEntry(e: Entry): { observations: Observation[]; timed: TimedObservation[] } {
  const observations: Observation[] = [];
  const timed: TimedObservation[] = [];
  if (e.deletedAt || (e.kind && e.kind !== 'journal' && e.kind !== 'decision')) return { observations, timed };
  for (const s of sentences(e.body)) {
    for (const variable of Object.keys(ANCHORS) as Variable[]) {
      const f = find(s.text, variable);
      if (!f) continue;
      observations.push({
        entryId: e.id,
        day: e.day,
        variable,
        value: f.value,
        quote: s.text.trim(),
        start: s.start + f.index,
        end: s.start + f.index + f.length,
        evidence: 'text',
        negated: f.negated,
      });
    }
    // A timed task needs all three in one sentence: a task, a stated time, and how it went.
    const task = TASK_WORDS.find(([, re]) => re.test(s.text))?.[0];
    const when = task ? clockHour(s.text) : null;
    const how = task ? find(s.text, task === 'social' ? 'mood' : 'focus') : null;
    if (task && when && how) timed.push({ entryId: e.id, day: e.day, task, hour: when.hour, precision: when.precision, outcome: how.value, quote: s.text.trim() });
  }
  return { observations, timed };
}

/** Sleep and late-night phone use from the phone's own data, when it has them. */
export function deviceObservations(days: DaySignals[]): Observation[] {
  const out: Observation[] = [];
  for (const d of days) {
    if (d.sleepMinutes != null) out.push({ entryId: '', day: d.day, variable: 'sleep', value: d.sleepMinutes / 60, quote: `${(d.sleepMinutes / 60).toFixed(1)} h of sleep (${d.sleepSource ?? 'device'})`, start: 0, end: 0, evidence: 'device', negated: false });
    // Same scale as the words: 1 means a late night on the phone (45+ minutes after midnight).
    if (d.lateScreenMinutes != null) out.push({ entryId: '', day: d.day, variable: 'lateScreen', value: d.lateScreenMinutes >= 45 ? 1 : 0, quote: `${d.lateScreenMinutes} min on the phone after midnight`, start: 0, end: 0, evidence: 'device', negated: false });
  }
  return out;
}
