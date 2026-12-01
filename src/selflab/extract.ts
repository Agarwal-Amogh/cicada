// Extraction: entry text -> observations, each with its exact quote and position.
// Ordinal anchors only: "exhausted" is -2 energy, never "31% energy". A sentence
// gives at most one value per variable, so repeating a word doesn't count twice.
// Times come only from words in the entry ("in the morning", "at 7am"), never
// from when the entry was saved. Durations only from stated numbers.
import type { DaySignals, Entry } from '@/domain/types';

import type { Curve, Mention, Observation, Task, TimedObservation, Variable } from './types';

type Anchor = [value: number, pattern: RegExp];

/** First match wins, so the more specific phrases come first. */
const ANCHORS: Partial<Record<Variable, Anchor[]>> = {
  energy: [
    [0, /\b(energy was (okay|fine|normal|average)|normal energy)\b/i],
    [-2, /\b(exhausted|drained|wiped out|completely dead|crashed)\b/i],
    [2, /\b(full of energy|so much energy|buzzing|really alert|wide awake)\b/i],
    [-1, /\b(tired|sluggish|low energy|sleepy|drowsy)\b/i],
    [1, /\b(energetic|energi[sz]ed|felt fresh|alert)\b/i],
  ],
  stress: [
    [0, /\bstress was (manageable|fine|okay|normal)\b/i],
    [2, /\b(really stressed|overwhelmed|panick\w*|very anxious)\b/i],
    [-2, /\b(totally relaxed|completely at peace|so peaceful)\b/i],
    [1, /\b(stressed|anxious|tense|on edge)\b/i],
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
  recovery: [
    [0, /\b(somewhat rested|half rested)\b/i],
    [-2, /\b(burnt out|burned out|running on empty|completely depleted)\b/i],
    [2, /\b(fully recharged|completely rested|totally refreshed)\b/i],
    [-1, /\b(run down|worn out|depleted|haven'?t recovered)\b/i],
    [1, /\b(recharged|well[- ]rested|rested|refreshed|recovered|bounced back)\b/i],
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
  rest: [
    [0, /\b(no break|didn'?t rest|no time to rest|worked through lunch)\b/i],
    [1, /\b(took a nap|napped|went for a walk|meditat\w*|took it easy|lazy morning|rest day|read a novel)\b/i],
  ],
  coffee: [
    [0, /\b(no coffee|skipped coffee)\b/i],
    [1, /\b(coffee|espresso|latte|cold brew)\b/i],
  ],
  startDelay: [
    [1, /\b(took (ages|forever|a while|an hour) to (get )?start\w*|hard to get started|couldn'?t get started|kept putting it off)\b/i],
    [0, /\b(got started (straight away|right away|immediately)|dived (right )?in|jumped straight in)\b/i],
  ],
  interrupted: [[1, /\b(kept getting interrupted|interruptions?|kept checking my phone)\b/i]],
  switching: [[1, /\b(switch\w* between|jump\w* between|bounc\w* between|kept switching)\b/i]],
};

/** Variables where "not X" makes sense to flip; "not at the gym" is not a workout value. */
const NEGATABLE: Variable[] = ['energy', 'stress', 'mood', 'focus', 'motivation', 'recovery'];
const NEGATION = /\b(not|never|wasn'?t|isn'?t|didn'?t feel|don'?t feel|no longer|without)\s+(\w+\s+)?$/i;

const TASK_WORDS: [Task, RegExp][] = [
  ['learning', /\b(stud(y|ied|ying)|revis(ed|ion|ing)|lectures?|learn(ed|ing|t))\b/i],
  ['analytical', /\b(cod(ed|ing)|debugg\w*|maths?|problem sets?|analysis|spreadsheets?|programm\w*)\b/i],
  ['creative', /\b(wr(ote|iting) (a |my )?(story|poem|song|blog|script)|draw\w*|sketch\w*|design(ed|ing)|paint\w*|music|brainstorm\w*|guitar)\b/i],
  ['routine', /\b(emails?|chores|laundry|admin|errands|clean(ed|ing))\b/i],
  ['social', /\b(met up|hung out|caught up with|dinner with|drinks with)\b/i],
];

/** Stated time windows and their centre hour. Exact times win over these. */
const WINDOWS: [RegExp, number][] = [
  [/\b(early morning|in the morning|this morning|morning)\b/i, 9],
  [/\b(after lunch|in the afternoon|this afternoon|afternoon)\b/i, 14.5],
  [/\b(in the evening|this evening|evening)\b/i, 19],
  [/\b(late at night|at night|tonight|midnight)\b/i, 23],
];
const CLOCK = /\b(?:at |around |from )?(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i;
const DURATION = /\bfor (\d+(?:\.\d+)?|an?|half an?|one|two|three|four) (hours?|hrs?|minutes?|mins?)\b/i;
const LOST = /\blost (focus|steam|interest) after (\d+(?:\.\d+)?|an?|half an?|one|two|three) (hours?|hrs?|minutes?|mins?)\b/i;
const STRAIGHT = /\b(straight|without a break|in one go|non-?stop)\b/i;

const GOAL_PROGRESS = /\b(?:made (?:good |some |real )?progress on|finished|shipped|completed|got through) (?:the |my )?([a-z][a-z ]{1,24}?)(?=[.,!;]| and\b| today\b|$)/i;
const GOAL_BLOCKED = /\b(?:stuck on|blocked on|struggled with|no progress on|hit a wall (?:with|on)) (?:the |my )?([a-z][a-z ]{1,24}?)(?=[.,!;]| and\b| because\b| today\b|$)/i;
const GOAL_WORKED = /\bworked on (?:the |my )([a-z][a-z ]{1,24}?)(?=[.,!;]| and\b| for\b| in\b| at\b| today\b|$)/i;
const CONCERN = /\b((?:still |really |so |very |a little |a bit |slightly )*)(gutted|upset|worried|hurt|annoyed|anxious|sad|bothered) (?:about|by|over) (?:the |my |that )?([a-z][a-z ]{1,30}?)(?=[.,!;]| and\b| but\b|$)/i;
const RESOLVED = /\b(?:over|at peace with|let go of|moved on from|made peace with) (?:the |my |that )?([a-z][a-z ]{1,30}?)(?=[.,!;]| and\b| now\b|$)/i;

const WORD_NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, 'half a': 0.5, 'half an': 0.5 };
const toHours = (n: string, unit: string) => {
  const v = WORD_NUM[n.toLowerCase()] ?? Number(n);
  return /^min/i.test(unit) ? v / 60 : v;
};
const tidy = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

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

export type EntryExtract = { observations: Observation[]; timed: TimedObservation[]; mentions: Mention[]; topics: string[] };

/** Observations, timed outcomes, goals and concerns from one entry. Dreams, letters and deleted entries never count. */
export function extractEntry(e: Entry): EntryExtract {
  const out: EntryExtract = { observations: [], timed: [], mentions: [], topics: [] };
  if (e.deletedAt || (e.kind && e.kind !== 'journal' && e.kind !== 'decision')) return out;
  const obs = (variable: Variable, value: number, s: { text: string; start: number }, index: number, length: number, negated = false) =>
    out.observations.push({ entryId: e.id, day: e.day, variable, value, quote: s.text.trim(), start: s.start + index, end: s.start + index + length, evidence: 'text', negated });
  for (const s of sentences(e.body)) {
    const found: Partial<Record<Variable, ReturnType<typeof find>>> = {};
    for (const variable of Object.keys(ANCHORS) as Variable[]) {
      const f = find(s.text, variable);
      if (!f) continue;
      found[variable] = f;
      obs(variable, f.value, s, f.index, f.length, f.negated);
    }
    // Focus spans: "worked for 2 hours straight" (still going) and "lost focus after 40 minutes" (stopped).
    const lost = LOST.exec(s.text);
    const dur = DURATION.exec(s.text);
    if (lost) obs('disengaged', toHours(lost[2], lost[3]), s, lost.index, lost[0].length);
    else if (dur && STRAIGHT.test(s.text)) obs('sustained', toHours(dur[1], dur[2]), s, dur.index, dur[0].length);

    // A timed outcome needs a task (or an energy word), a stated time, and how it went, in one sentence.
    const task = TASK_WORDS.find(([, re]) => re.test(s.text))?.[0];
    const when = clockHour(s.text);
    if (when) {
      const how = task ? (task === 'social' ? found.mood : found.focus) : null;
      if (task) out.topics.push(task);
      if (task && how) out.timed.push({ entryId: e.id, day: e.day, task, hour: when.hour, precision: when.precision, outcome: how.value, hours: dur ? toHours(dur[1], dur[2]) : null, quote: s.text.trim() });
      if (!task && found.energy) out.timed.push({ entryId: e.id, day: e.day, task: 'energy' as Curve, hour: when.hour, precision: when.precision, outcome: found.energy.value, hours: null, quote: s.text.trim() });
    } else if (task) out.topics.push(task);

    // Goals: progress, obstacles or plain mentions. Concerns: how strongly they're still felt.
    const mention = (kind: Mention['kind'], name: string, value: number) => {
      const n = tidy(name);
      if (n.length < 3) return;
      out.mentions.push({ entryId: e.id, day: e.day, kind, name: n, value, quote: s.text.trim() });
      out.topics.push(`${kind}:${n}`);
    };
    const p = GOAL_PROGRESS.exec(s.text);
    const b = GOAL_BLOCKED.exec(s.text);
    const w = GOAL_WORKED.exec(s.text);
    if (p) mention('goal', p[1], 1);
    if (b) mention('goal', b[1], -1);
    if (!p && !b && w) mention('goal', w[1], 0);
    if (p) obs('progress', 1, s, p.index, p[0].length);
    if (b) obs('obstacle', 1, s, b.index, b[0].length);
    const c = CONCERN.exec(s.text);
    if (c) {
      const mods = c[1].toLowerCase();
      const intensity = /really|so |very/.test(mods) ? 2 : /little|bit|slightly/.test(mods) ? 0.5 : 1;
      mention('concern', c[3], intensity);
    }
    const r = RESOLVED.exec(s.text);
    if (r) mention('concern', r[1], 0);
  }
  if (out.observations.some((o) => o.variable === 'exercise' && o.value === 1)) out.topics.push('exercise');
  if (out.observations.some((o) => o.variable === 'social' && o.value === 1)) out.topics.push('social');
  out.topics = [...new Set(out.topics)];
  return out;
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
