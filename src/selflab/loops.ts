// M10 + M14, Break the loop: things that tend to follow each other, scored by
// support, confidence and lift, and the cycles they form. Each link also gets
// its counterexamples and a check against a busy-day explanation. A loop here
// is a hypothesis about your journal, never proof of a cause.
import { addDays } from '@/domain/dates';

import { round } from './maths';
import type { DayFeatures, Meta, Variable } from './types';

/**
 * Things a day can contain, and their order inside one day: the night before
 * (phone, then sleep), then the day's work, how it felt, what you did after, and
 * the mood the evening entry sums up. Same-day links only run forward in this order.
 * `bad` marks the vicious-circle side; loops never mix the two sides.
 */
export const TOKENS = {
  late_night: { label: 'late night on the phone', phase: 0, bad: true, variable: 'lateScreen', test: (v: number) => v >= 0.5 },
  short_sleep: { label: 'under 6.5 h of sleep', phase: 1, bad: true, variable: 'sleep', test: (v: number) => v < 6.5 },
  heavy_day: { label: 'a heavy work day', phase: 2, bad: true, variable: 'workload', test: (v: number) => v >= 1 },
  drained: { label: 'feeling drained', phase: 3, bad: true, variable: 'energy', test: (v: number) => v <= -1 },
  stressed: { label: 'stressed', phase: 3, bad: true, variable: 'stress', test: (v: number) => v >= 1 },
  skipped_gym: { label: 'skipped exercise', phase: 4, bad: true, variable: 'exercise', test: (v: number) => v === 0 },
  gym: { label: 'exercised', phase: 4, bad: false, variable: 'exercise', test: (v: number) => v === 1 },
  low_mood: { label: 'a low mood', phase: 5, bad: true, variable: 'mood', test: (v: number) => v <= -1 },
  good_mood: { label: 'a good mood', phase: 5, bad: false, variable: 'mood', test: (v: number) => v >= 1 },
} as const satisfies Record<string, { label: string; phase: number; bad: boolean; variable: Variable; test: (v: number) => boolean }>;
export type Token = keyof typeof TOKENS;
const NAMES = Object.keys(TOKENS) as Token[];
/** Things you can choose to change; the rest are outcomes. */
const ACTIONABLE: Token[] = ['late_night', 'skipped_gym', 'short_sleep', 'gym'];

export type Link = {
  from: Token;
  to: Token;
  /** "same day" when the order inside the day is known; "next day" otherwise. */
  when: 'same day' | 'next day';
  support: number;
  confidence: number;
  lift: number;
  /** Days where it happened, and days where `from` happened but `to` did not. */
  days: string[];
  counterexamples: string[];
  /** Holds on busy and quiet days alike? If not, busy days may explain both. */
  holdsAcrossWorkload: boolean | null;
};

export type Loop = { tokens: Token[]; links: Link[]; strength: number; suggestion: string; check: string };
export type Loops = Meta & { links: Link[]; loops: Loop[]; moodTransitions: { states: string[]; matrix: number[][]; counts: number[][] } };

const has = (d: DayFeatures | undefined, t: Token) => {
  const v = d?.values[TOKENS[t].variable];
  return v === undefined ? null : TOKENS[t].test(v);
};

const MIN_SUPPORT = 3;
const MIN_LIFT = 1.2;

function link(days: DayFeatures[], byDay: Map<string, DayFeatures>, from: Token, to: Token, when: Link['when'], within?: (d: DayFeatures) => boolean): Link | null {
  let a = 0;
  let both = 0;
  let bSeen = 0;
  let bTrue = 0;
  const hit: string[] = [];
  const miss: string[] = [];
  for (const d of days) {
    if (within && !within(d)) continue;
    const later = when === 'same day' ? d : byDay.get(addDays(d.day, 1));
    const b = has(later, to);
    if (b === null) continue;
    bSeen++;
    if (b) bTrue++;
    if (has(d, from) !== true) continue;
    a++;
    if (b) {
      both++;
      hit.push(d.day);
    } else miss.push(d.day);
  }
  if (!a || !bSeen || !bTrue) return null;
  const confidence = both / a;
  return { from, to, when, support: both, confidence: round(confidence), lift: round(confidence / (bTrue / bSeen)), days: hit, counterexamples: miss, holdsAcrossWorkload: null };
}

const SUGGEST: Record<string, string> = {
  late_night: 'For one week, put the phone on charge outside the bedroom on evenings that felt low.',
  skipped_gym: 'On drained days, swap the full workout for a 15-minute walk instead of skipping it.',
  short_sleep: 'For one week, set a fixed lights-out time on work nights.',
  gym: 'This one helps: protect the exercise slot on busy days rather than dropping it first.',
};

export function findLoops(days: DayFeatures[], modelVersion = 'm10'): Loops {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const links: Link[] = [];
  for (const from of NAMES)
    for (const to of NAMES) {
      if (TOKENS[from].variable === TOKENS[to].variable) continue;
      if (to === 'heavy_day') continue; // workload comes from outside; nothing in a journal "leads to" it
      const kinds: Link['when'][] = TOKENS[from].phase < TOKENS[to].phase ? ['same day', 'next day'] : ['next day'];
      for (const when of kinds) {
        const l = link(days, byDay, from, to, when);
        if (!l || l.support < MIN_SUPPORT || l.lift < MIN_LIFT) continue;
        // Competing explanation: does the link survive within busy days and within quieter days?
        if (from !== 'heavy_day') {
          const busy = link(days, byDay, from, to, when, (d) => has(d, 'heavy_day') === true);
          const quiet = link(days, byDay, from, to, when, (d) => has(d, 'heavy_day') === false);
          l.holdsAcrossWorkload = busy && quiet ? busy.lift >= 1 && quiet.lift >= 1 : null;
        }
        links.push(l);
      }
    }
  // Keep the stronger of same-day / next-day for each pair, so cycles aren't double counted.
  const best = new Map<string, Link>();
  for (const l of links) {
    const k = `${l.from}>${l.to}`;
    if (!best.has(k) || best.get(k)!.lift * best.get(k)!.support < l.lift * l.support) best.set(k, l);
  }
  const edges = [...best.values()];
  const out = new Map<Token, Link[]>();
  for (const e of edges) out.set(e.from, [...(out.get(e.from) ?? []), e]);

  // Cycles of length 2..5 that pass through something you can change.
  const loops: Loop[] = [];
  const seen = new Set<string>();
  const walk = (path: Link[], start: Token) => {
    const at = path.length ? path[path.length - 1].to : start;
    for (const e of out.get(at) ?? []) {
      if (TOKENS[e.to].bad !== TOKENS[start].bad) continue; // vicious and virtuous circles stay apart
      if (e.to === start && path.length + 1 >= 2) {
        const cyc = [...path, e];
        const tokens = cyc.map((l) => l.from);
        const key = [...tokens].sort().join(',');
        const lever = tokens.find((t) => ACTIONABLE.includes(t));
        if (seen.has(key) || !lever) continue;
        seen.add(key);
        const strength = round(cyc.reduce((a, l) => a * l.confidence, 1) ** (1 / cyc.length));
        loops.push({
          tokens,
          links: cyc,
          strength,
          suggestion: SUGGEST[lever],
          check: `Cicada will keep reading your normal entries and show whether "${TOKENS[cyc[0].to].label}" still follows "${TOKENS[cyc[0].from].label}". No extra logging.`,
        });
      } else if (path.length < 4 && e.to !== start && !path.some((l) => l.from === e.to)) walk([...path, e], start);
    }
  };
  for (const t of NAMES) walk([], t);
  loops.sort((a, b) => b.strength - a.strength);

  // Mood from one written day to the next, smoothed: P = (N + 1) / (row total + 3).
  const cat = (v: number | undefined) => (v === undefined ? null : v <= -0.5 ? 0 : v >= 0.5 ? 2 : 1);
  const counts = [0, 1, 2].map(() => [0, 0, 0]);
  for (const d of days) {
    const i = cat(d.values.mood);
    const j = cat(byDay.get(addDays(d.day, 1))?.values.mood);
    if (i !== null && j !== null) counts[i][j]++;
  }
  const matrix = counts.map((row) => row.map((c) => round((c + 1) / (row.reduce((a, b) => a + b, 0) + 3), 3)));
  const pairs = counts.flat().reduce((a, b) => a + b, 0);

  return {
    links: edges.sort((a, b) => b.lift * b.support - a.lift * a.support),
    loops: loops.slice(0, 3),
    moodTransitions: { states: ['low', 'okay', 'good'], matrix, counts },
    status: pairs < 14 ? 'insufficient_data' : 'exploratory',
    n: days.length,
    modelVersion,
    limitations: [
      'Built from what you wrote: it shows what tends to follow what, not what causes what.',
      'Many links are tested at once, so a few will look strong by chance. Counterexamples are shown for each.',
    ],
  };
}

export const tokenLabel = (t: Token) => TOKENS[t].label;
