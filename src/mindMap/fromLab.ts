// The adapter from the Self Lab engine (`src/selflab`) to the shapes the Mind map
// screens read (`types.ts`). Pure functions, so they run in tests without React.
// The engine is not changed; only its output is reworded here.
//
// Rules from the handover (vault Decision 0020):
//  - scores stay on the -2..2 tag scale; no decimals or ranges in any text;
//  - a link's outcome is worded with its direction ("more stress");
//  - the only badge is `early`, for a pattern still forming.
import type { DayKey } from '@/domain/types';
import {
  type Candidate,
  conditionsFor,
  design,
  type DesignRequest,
  label,
  type PlanStyle,
  type RegionId,
  search,
  type SelfLab,
  simulate,
  STATE_LABEL,
  type StateVar,
  type Task,
  tokenLabel,
  typicalPlan,
  type Variable,
  type Version as LabVersion,
} from '@/selflab';

import type {
  DaysAnswer,
  Fit,
  Link,
  Loop,
  ManualLine,
  MindMap,
  Moved,
  Outlook,
  Plan,
  PlanBlock,
  Priority,
  Quote,
  System,
  SystemId,
  TaskId,
  Tie,
  TomorrowAnswer,
  TomorrowAsk,
  Version,
  WhatIfAnswer,
  WhatIfPath,
  WhatIfState,
} from './types';

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
/** "1.08" hours as "1 h 5 min", to the nearest 5 minutes. */
const hm = (h: number) => {
  const m = Math.round((h * 60) / 5) * 5;
  return m % 60 ? (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`) : `${m / 60} h`;
};
/**
 * No decimals in the engine's sentences: drops scores on the -2..2 scale
 * ("(about 0.55 on a -2 to 2 scale)", "(+0.4 the same day)"), writes hours as
 * "1 h 5 min" and rounds anything else.
 */
export const plain = (s: string) =>
  s
    .replace(/\s*\([^)]*-?\d+\.\d+[^)]*\)/g, '')
    .replace(/, which cost you about -?\d+(\.\d+)? in past entries/g, '')
    .replace(/(\d+\.\d+) ?(hours|hour|h)\b/g, (_, n: string) => hm(Number(n)))
    .replace(/\d+\.\d+/g, (n) => String(Math.round(Number(n))))
    .replace(/\s+\./g, '.')
    .trim();

// ── The three systems ────────────────────────────────────────────────────────

const SYSTEM_TEXT: Record<SystemId, { name: string; blurb: string; covers: string; parts: { label: string; variable: Variable }[] }> = {
  emotion: {
    name: 'Emotion',
    blurb: 'Mood and stress, as you wrote them.',
    covers: 'mood, stress',
    parts: [
      { label: 'Mood', variable: 'mood' },
      { label: 'Stress', variable: 'stress' },
    ],
  },
  cognition: {
    name: 'Cognition',
    blurb: 'Focus and motivation, from how your work went.',
    covers: 'focus, drive',
    parts: [
      { label: 'Focus', variable: 'focus' },
      { label: 'Motivation', variable: 'motivation' },
    ],
  },
  rhythm: {
    name: 'Rhythm',
    blurb: 'Energy, sleep and rest: the body side of your days.',
    covers: 'energy, sleep',
    parts: [
      { label: 'Sleep', variable: 'sleep' },
      { label: 'Energy', variable: 'energy' },
      { label: 'Feeling rested', variable: 'recovery' },
      { label: 'A late night on the phone', variable: 'lateScreen' },
    ],
  },
};

/** The engine's state names in everyday words. */
const STATE_WORD: Record<StateVar, string> = {
  cognition: 'focus',
  emotion: 'mood',
  motivation: 'motivation',
  energy: 'energy',
  recovery: 'how rested you feel',
  rhythm: 'sleep rhythm',
};
/** "your cognition" → "your focus", and so on, in the engine's sentences. */
const everyday = (s: string) =>
  (Object.keys(STATE_WORD) as StateVar[]).reduce((t, k) => t.replace(new RegExp(`\\byour ${k}\\b`, 'g'), k === 'recovery' ? STATE_WORD[k] : `your ${STATE_WORD[k]}`), s);

/** What moves a state, as a person would say it. */
export function causeWords(predictor: string): string {
  if (predictor === 'sleep') return 'Each extra hour of sleep';
  if (predictor.startsWith('prev.')) return `Yesterday’s ${STATE_WORD[predictor.slice(5) as StateVar]}`;
  return cap(label(predictor));
}

const OUTCOME: Record<StateVar, [up: string, down: string]> = {
  emotion: ['better mood', 'lower mood'],
  cognition: ['more focus', 'less focus'],
  motivation: ['more motivation', 'less motivation'],
  energy: ['more energy', 'less energy'],
  recovery: ['feeling more rested', 'feeling more run down'],
  rhythm: ['steadier sleep', 'less regular sleep'],
};
/** The outcome worded with its direction. */
export const outcomeWords = (target: StateVar, effect: number) => OUTCOME[target][effect >= 0 ? 0 : 1];

function systems(lab: SelfLab): System[] {
  const n = Math.max(1, lab.days.length);
  const raw = lab.regions.map((r) => {
    const t = SYSTEM_TEXT[r.id];
    const mentions = t.parts.map((p) => ({ label: p.label, share: round(lab.days.filter((d) => d.values[p.variable] !== undefined).length / n) }));
    const links: Link[] = r.links.slice(0, 5).map((l) => ({ cause: causeWords(l.from), outcome: outcomeWords(l.to, l.estimate), effect: l.estimate, low: l.low, high: l.high }));
    const words = quotes(lab, t.parts.map((p) => p.variable));
    const weight = mentions.reduce((a, m) => a + m.share, 0) / Math.max(1, mentions.length);
    return { id: r.id as SystemId, name: t.name, blurb: t.blurb, covers: t.covers, mentions, links, words, weight };
  });
  const top = Math.max(0.01, ...raw.map((s) => s.weight));
  return raw.map((s) => ({ ...s, weight: round(Math.max(0.3, s.weight / top)) }));
}

/** The latest sentences behind a system, one per day, newest first. */
function quotes(lab: SelfLab, variables: Variable[], max = 4): Quote[] {
  const out: Quote[] = [];
  const seen = new Set<string>();
  for (const d of [...lab.days].reverse()) {
    for (const v of variables) {
      const o = d.evidence[v]?.find((x) => x.evidence === 'text' && x.quote.trim().length > 6);
      if (!o || seen.has(o.quote)) continue;
      seen.add(o.quote);
      out.push({ text: o.quote.trim(), day: d.day, mood: d.values.mood ?? null, entryId: o.entryId });
      break;
    }
    if (out.length >= max) break;
  }
  return out;
}

function ties(lab: SelfLab): Tie[] {
  const pairs: [SystemId, SystemId][] = [
    ['emotion', 'rhythm'],
    ['cognition', 'rhythm'],
    ['emotion', 'cognition'],
  ];
  const region = (s: string): RegionId | null => {
    const v = s.replace('prev.', '');
    return v === 'emotion' ? 'emotion' : v === 'cognition' || v === 'motivation' ? 'cognition' : v === 'energy' || v === 'recovery' || v === 'rhythm' ? 'rhythm' : null;
  };
  const sum = pairs.map(([a, b]) =>
    lab.model.coefficients
      .filter((c) => c.supported)
      .filter((c) => {
        const from = region(c.predictor);
        const to = region(c.target);
        return (from === a && to === b) || (from === b && to === a);
      })
      .reduce((s, c) => s + Math.abs(c.estimate), 0),
  );
  const top = Math.max(...sum);
  return pairs.map(([a, b], i) => ({ a, b, strength: top > 0 ? round(Math.max(0.15, sum[i] / top)) : 0.15 }));
}

// ── Manual, loop, versions, fit ─────────────────────────────────────────────

const TOPIC: Record<string, string> = {
  Rhythm: 'When you work best',
  Inertia: 'Focus',
  Energy: 'Energy',
  Persistence: 'Feelings',
  Hypotheses: 'What goes with how you feel',
  Loops: 'Loops',
};

function manual(lab: SelfLab): ManualLine[] {
  return lab.manual.map((s) => {
    const target = s.id.startsWith('coef:') ? (s.id.split(':')[1] as StateVar) : null;
    const topic = target ? cap(target === 'recovery' ? 'rest' : STATE_WORD[target]) : (TOPIC[s.source] ?? s.source);
    return {
      id: s.id,
      topic,
      text: everyday(plain(s.text)),
      entryIds: s.evidence,
      early: s.source === 'Loops' || (s.status === 'exploratory' && s.source !== 'State model') ? true : undefined,
    };
  });
}

function loop(lab: SelfLab): Loop | null {
  const l = lab.loops.loops.find((x) => x.tokens.length === 3);
  if (!l) return null;
  const nodes = l.tokens.map((t) => cap(tokenLabel(t))) as [string, string, string];
  const mt = lab.loops.moodTransitions;
  return {
    nodes,
    steps: l.links.map((k) => ({
      from: cap(tokenLabel(k.from)),
      to: tokenLabel(k.to),
      when: k.when,
      followed: k.support,
      times: k.confidence > 0 ? Math.round(k.support / k.confidence) : k.support,
      lift: k.lift,
    })),
    early: true,
    change: { text: l.suggestion, check: 'Just keep writing as usual. Cicada will check whether the loop still holds.' },
    nextDay: mt.matrix,
    pairs: mt.counts.flat().reduce((a, b) => a + b, 0),
    otherReadings: [
      ...(l.links.some((k) => k.holdsAcrossWorkload === false) ? ['A busy stretch can cause several of these at once.'] : []),
      'A bad day can change how the next entry reads.',
      'Many links were tested, so a few will look strong by chance.',
    ],
  };
}

/** The time machine's versions, and the link that moved most between the last two. */
export function versionsOf(v: LabVersion[]): { versions: Version[]; moved: Moved | null } {
  const versions = v.map((x, i) => ({
    day: x.cutoff as DayKey,
    days: x.days,
    note:
      i === 0
        ? 'The first version. Later ones are compared with this.'
        : x.changes.length === 0
          ? 'Nothing moved much.'
          : x.changes.some((c) => c.flipped)
            ? `${x.changes.length} link${x.changes.length > 1 ? 's' : ''} changed, one turned the other way.`
            : `${x.changes.length === 1 ? 'One link' : `${x.changes.length} links`} changed.`,
  }));
  const last = v[v.length - 1];
  const big = last?.changes.slice().sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before))[0];
  if (!big) return { versions, moved: null };
  const [cause, state] = big.link.split(' → ');
  const target = (Object.keys(STATE_LABEL) as StateVar[]).find((s) => STATE_LABEL[s].toLowerCase() === state) ?? 'emotion';
  const [up, down] = OUTCOME[target];
  const weaker = Math.abs(big.after) < Math.abs(big.before);
  const ratio = Math.abs(big.before) > 0 ? Math.abs(big.after) / Math.abs(big.before) : 2;
  const howMuch = big.flipped ? 'and now goes the other way' : ratio < 0.65 ? 'about half as much as before' : ratio > 1.5 ? 'more than before' : weaker ? 'a little less than before' : 'a little more than before';
  return {
    versions,
    moved: {
      title: `${cap(cause)} matters ${weaker ? 'less' : 'more'} for ${target === 'recovery' ? STATE_WORD[target] : `your ${STATE_WORD[target]}`}.`,
      was: big.before,
      now: big.after,
      low: down,
      high: up,
      text: `${cap(cause)} now goes with ${big.after >= 0 ? up : down}, ${howMuch}.`,
    },
  };
}

function fit(lab: SelfLab): Fit {
  const name = (s: StateVar) => (s === 'recovery' ? 'rest' : STATE_WORD[s]);
  const states = lab.model.evaluation.map((e) => name(e.target));
  return {
    equation: 'today = c + A·yesterday + B·inputs',
    about: `${states.length} states (${states.join(', ')}) and six inputs (sleep, workload, exercise, people, late phone use, rest). Ranges come from refitting on resampled days. Each day was predicted only from the days before it.`,
    tests: lab.model.evaluation.map((e) => ({ state: cap(name(e.target)), model: e.maeModel, average: e.maeMean, yesterday: e.maePersistence, days: e.n })),
    cannot: 'It describes what your journal reports, not what your brain does. Links are associations: one thing going with another is not proof that it causes it.',
  };
}

/** The whole Mind map from one fitted lab. `versions` come from `timeMachine`, run separately. */
export function toMindMap(lab: SelfLab, history: LabVersion[] = []): MindMap {
  const { versions, moved } = versionsOf(history);
  return {
    systems: systems(lab),
    ties: ties(lab),
    days: lab.days.length,
    updated: (lab.lastUpdate ?? '') as DayKey,
    manual: manual(lab),
    loop: loop(lab),
    versions,
    moved,
    fit: fit(lab),
  };
}

// ── Design tomorrow ─────────────────────────────────────────────────────────

const KIND: Partial<Record<TaskId, Task>> = { study: 'learning', deep: 'analytical', creative: 'creative', admin: 'routine', people: 'social' };
const TASK_OF: Record<string, TaskId> = { learning: 'study', analytical: 'deep', creative: 'creative', routine: 'admin', social: 'people', exercise: 'exercise' };
const NAME: Record<TaskId, string> = { study: 'Study', deep: 'Deep work', creative: 'Creative', admin: 'Admin', people: 'People', exercise: 'Exercise' };
const STYLE: Record<Priority, PlanStyle> = { rhythm: 'focus', rest: 'recovery', evening: 'balanced' };
const BADGE: Record<PlanStyle, string> = { focus: 'Best for your rhythm', balanced: 'Free evening', recovery: 'Most rest' };

export function toRequest(ask: TomorrowAsk): DesignRequest {
  const wake = Math.ceil(ask.wake / 60);
  let bed = Math.floor(ask.bed / 60);
  if (bed <= wake) bed += 24;
  return {
    wake,
    bed,
    tasks: ask.tasks.flatMap((t) => {
      const kind = KIND[t.id];
      if (!kind || (t.id === 'people' && t.hours === null)) return [];
      return [{ name: NAME[t.id], kind, hours: Math.max(1, Math.round(t.hours ?? 1)) }];
    }),
    fixed: ask.fixed.map((f) => ({ label: f.label, start: Math.floor(f.from / 60), end: Math.ceil(f.to / 60) })),
    exercise: ask.tasks.some((t) => t.id === 'exercise'),
    social: ask.tasks.some((t) => t.id === 'people'),
  };
}

function toPlan(c: Candidate, best: number, worst: number, ask: TomorrowAsk): Plan {
  const blocks: PlanBlock[] = c.blocks.map((b) =>
    b.kind === 'rest' ? { task: 'fixed', label: 'Rest', from: b.start * 60, to: b.end * 60 } : { task: TASK_OF[b.kind] ?? 'deep', label: b.name, from: b.start * 60, to: b.end * 60 },
  );
  for (const f of ask.fixed) if (!blocks.some((b) => b.task === 'fixed' && b.label === f.label)) blocks.push({ task: 'fixed', label: f.label, from: f.from, to: f.to });
  blocks.sort((a, b) => a.from - b.from);
  const spread = best - worst;
  return {
    badge: BADGE[c.style],
    fit: c.fit >= best - 1e-6 ? 'best' : spread > 0 && c.fit >= worst + spread / 2 ? 'good' : 'fair',
    blocks,
    longestBreak: Math.round(c.longestBreak * 60),
    freeEvening: Math.round(c.freeEvening * 60),
    reasons: c.reasons.map((r) => ({ text: plain(r), up: !/weaker|switch|more than|run down/.test(r) })),
  };
}

const OUTLOOK: { state: Outlook['state']; from: StateVar }[] = [
  { state: 'energy', from: 'energy' },
  { state: 'mood', from: 'emotion' },
];

export function tomorrowFrom(lab: SelfLab, ask: TomorrowAsk): TomorrowAnswer {
  const d = design(toRequest(ask), { rhythm: lab.rhythm, model: lab.model, inertia: lab.inertia, energy: lab.energy, recovery: lab.recovery, today: lab.latest });
  if (!d.feasible || !d.candidates.length) return { plans: [], outlook: [], note: d.problems.join(' ') || 'No plan fits all of that. Try fewer hours or a later bedtime.' };
  const want = STYLE[ask.priority];
  const ordered = [...d.candidates].sort((a, b) => (a.style === want ? -1 : b.style === want ? 1 : b.fit - a.fit));
  const fits = d.candidates.map((c) => c.fit);
  const plans = ordered.map((c) => toPlan(c, Math.max(...fits), Math.min(...fits), ask));
  const forecast = ordered[0].forecast?.ok ? ordered[0].forecast : lab.model.status !== 'insufficient_data' ? simulate(lab.model, lab.latest, [typicalPlan(lab.model)]) : null;
  const outlook: Outlook[] = forecast?.ok ? OUTLOOK.map((o) => ({ state: o.state, mid: forecast.days[0][o.from].mean, low: forecast.days[0][o.from].low, high: forecast.days[0][o.from].high })) : [];
  const note = [
    outlook.length ? 'From 400 runs of your model with this plan. A range, not a promise.' : 'Not enough days yet to forecast how tomorrow will feel.',
    ...d.warnings.map(plain),
  ].join(' ');
  return { plans, outlook, note };
}

/** Which mixes of sleep, workload, exercise, people and rest make a good tomorrow most likely. */
export function conditionsFrom(lab: SelfLab, targets: { state: StateVar; atLeast: number }[]) {
  return conditionsFor(lab.model, lab.latest, targets);
}

// ── Ask your days ───────────────────────────────────────────────────────────

const VAR_WORDS: Partial<Record<Variable, [high: string, low: string]>> = {
  mood: ['good mood', 'low mood'],
  stress: ['high stress', 'low stress'],
  focus: ['high focus', 'low focus'],
  energy: ['high energy', 'low energy'],
  motivation: ['motivated', 'unmotivated'],
  recovery: ['rested', 'run down'],
  sleep: ['long sleep', 'short sleep'],
};

export function daysFrom(lab: SelfLab, query: string): DaysAnswer {
  const r = search(lab.days, query, lab.texts);
  const understood =
    r.by === 'words'
      ? ['matched on the words you used']
      : r.conditions.map((c) => {
          const [hi, lo] = VAR_WORDS[c.variable] ?? [c.variable, `not ${c.variable}`];
          const not = c.negated ? 'not ' : '';
          return `${not}${c.words.toLowerCase()} · ${not}${c.op === 'gte' ? hi : lo}`;
        });
  const firstLine = (day: string) => {
    const t = (lab.texts.get(day) ?? '').trim();
    const s = t.split(/(?<=[.!?])\s+/)[0];
    return s ? [s] : [];
  };
  return {
    understood,
    matches: r.matches.length,
    unclear: r.unknown,
    shared: r.common.slice(0, 4).map((c) => ({ label: cap(plain(c.label).replace(/\+ sleep$/, ' or more of sleep').replace(/^under (.+) sleep$/, 'under $1 of sleep')), these: c.inMatches, of: c.matches, usually: c.days ? round(c.overall / c.days) : 0 })),
    days: [...r.matches]
      .sort((a, b) => b.score - a.score || (a.day < b.day ? 1 : -1))
      .slice(0, 6)
      .map((m) => {
        const lines = [...new Set(m.passages.map((p) => p.quote.trim()))].slice(0, 2);
        return { day: m.day as DayKey, lines: lines.length ? lines : firstLine(m.day), entryId: m.entryIds[0] };
      }),
  };
}

// ── What if ─────────────────────────────────────────────────────────────────

const WHATIF: { state: WhatIfState; from: StateVar }[] = [
  { state: 'energy', from: 'energy' },
  { state: 'mood', from: 'emotion' },
  { state: 'focus', from: 'cognition' },
];

export function whatIfFrom(lab: SelfLab, sleep: number): WhatIfAnswer {
  const usual = typicalPlan(lab.model);
  const usualSleep = Math.round((usual.sleep ?? 7) * 2) / 2;
  if (lab.model.status === 'insufficient_data') return { usualSleep, paths: [], note: 'Not enough days yet to run your model forward. Keep writing.' };
  const range = lab.model.inputRange.sleep;
  const s = range ? Math.min(range[1], Math.max(range[0], sleep)) : sleep;
  const base = simulate(lab.model, lab.latest, [usual, usual, usual], { seed: 5 });
  const alt = simulate(lab.model, lab.latest, [{ ...usual, sleep: s }, usual, usual], { seed: 5 });
  if (!base.ok || !alt.ok) return { usualSleep, paths: [], note: [...base.refused, ...alt.refused].join(' ') || 'The model could not run this.' };
  const three = (f: (i: number) => number) => [0, 1, 2].map((i) => round(f(i))) as [number, number, number];
  const paths: WhatIfPath[] = WHATIF.filter((w) => lab.model.fits[w.from]).map((w) => ({
    state: w.state,
    usual: three((i) => base.days[i][w.from].mean),
    changed: three((i) => alt.days[i][w.from].mean),
    low: three((i) => alt.days[i][w.from].low),
    high: three((i) => alt.days[i][w.from].high),
  }));
  const clipped = s !== sleep ? ' Your journal has no nights that long or short, so it was run at the nearest it has seen.' : '';
  const novel = alt.warnings.length ? ' This night is unlike any in your journal, so read it loosely.' : '';
  return { usualSleep, paths, note: `Only sleep changes here; everything else is held as usual. A range, not a promise.${clipped}${novel}` };
}
