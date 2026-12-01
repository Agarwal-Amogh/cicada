// M16 inverse, "Design tomorrow": place the tasks you want into tomorrow's free
// hours so they land in the windows where that kind of task has gone well for
// you, while keeping rest and a free evening. Returns a few balanced options
// (Pareto-efficient), each with its reasons. If your timing evidence is thin it
// says so and plans only around your constraints.
import { round } from './maths';
import { type TaskRhythm, windowOf } from './rhythm';
import { simulate, type Simulation } from './simulate';
import type { StateModel } from './stateModel';
import type { Task } from './types';

export type PlanTask = { name: string; kind: Task; hours: number };
export type Fixed = { label: string; start: number; end: number };
export type DesignRequest = {
  /** Clock hours, e.g. wake 7, bed 23. */
  wake: number;
  bed: number;
  tasks: PlanTask[];
  fixed?: Fixed[];
  exercise?: boolean;
  social?: boolean;
};
export type Block = { name: string; kind: Task; start: number; end: number };
export type Candidate = {
  blocks: Block[];
  /** How well tasks sit in your good windows (0 when timing evidence is thin). */
  fit: number;
  /** Longest stretch with nothing scheduled, in hours. */
  longestBreak: number;
  /** Hours free at the end of the day before bed. */
  freeEvening: number;
  reasons: string[];
};
export type Design = {
  mode: 'learned' | 'constraints-only';
  feasible: boolean;
  problems: string[];
  candidates: Candidate[];
  /** Expected next-day energy and mood from the state model, when it is fitted. */
  forecast: Simulation | null;
  limitations: string[];
};

const MIN_SLEEP = 7;
const LIMIT = 50_000;
const fmt = (h: number) => `${String(Math.floor(h % 24)).padStart(2, '0')}:00`;

/** `today` is today's state vector (mood, energy, stress, focus, motivation; null where unknown). */
export function design(req: DesignRequest, rhythm: TaskRhythm[], model: StateModel | null, today: (number | null)[] = []): Design {
  const problems: string[] = [];
  const fixed = req.fixed ?? [];
  const sleep = 24 - (req.bed - req.wake);
  if (sleep < MIN_SLEEP) problems.push(`That leaves ${sleep} h for sleep. Plans are only made with at least ${MIN_SLEEP} h.`);
  const busy = new Set<number>();
  for (const f of fixed) for (let h = f.start; h < f.end; h++) busy.add(h);
  const free = [];
  for (let h = req.wake; h < req.bed; h++) if (!busy.has(h)) free.push(h);
  const need = req.tasks.reduce((a, t) => a + t.hours, 0);
  if (need > free.length) problems.push(`The tasks need ${need} h but only ${free.length} h are free between ${fmt(req.wake)} and ${fmt(req.bed)}.`);
  let gap = 0;
  let longest = 0;
  for (let h = req.wake; h < req.bed; h++) {
    gap = busy.has(h) ? 0 : gap + 1;
    longest = Math.max(longest, gap);
  }
  for (const t of req.tasks) if (t.hours > longest) problems.push(`"${t.name}" needs ${t.hours} h in one go, but the longest free stretch is ${longest} h.`);

  const byTask = new Map(rhythm.map((r) => [r.task, r]));
  const learned = req.tasks.some((t) => byTask.get(t.kind)?.status !== 'insufficient_data' && byTask.get(t.kind));
  const score = (kind: Task, hour: number) => {
    const r = byTask.get(kind);
    return !r || r.status === 'insufficient_data' ? 0 : r.suitability[windowOf(hour + 0.5)];
  };

  // Every way to place the tasks as unbroken blocks, longest task first.
  const order = [...req.tasks].sort((a, b) => b.hours - a.hours);
  const all: Block[][] = [];
  const place = (i: number, taken: Set<number>, blocks: Block[]) => {
    if (all.length >= LIMIT) return;
    if (i === order.length) return void all.push(blocks);
    const t = order[i];
    for (let s = req.wake; s + t.hours <= req.bed; s++) {
      let okk = true;
      for (let h = s; h < s + t.hours; h++) if (busy.has(h) || taken.has(h)) okk = false;
      if (!okk) continue;
      const next = new Set(taken);
      for (let h = s; h < s + t.hours; h++) next.add(h);
      place(i + 1, next, [...blocks, { name: t.name, kind: t.kind, start: s, end: s + t.hours }]);
    }
  };
  if (!problems.length) place(0, new Set(), []);
  if (!problems.length && !all.length) problems.push('No arrangement fits all the tasks around the fixed commitments.');

  const scored: Candidate[] = all.map((blocks) => {
    const used = new Set([...busy, ...blocks.flatMap((b) => Array.from({ length: b.end - b.start }, (_, k) => b.start + k))]);
    let g = 0;
    let lg = 0;
    for (let h = req.wake; h < req.bed; h++) {
      g = used.has(h) ? 0 : g + 1;
      lg = Math.max(lg, g);
    }
    const last = Math.max(req.wake, ...[...used].filter((h) => h < req.bed).map((h) => h + 1));
    const fit = round(blocks.reduce((a, b) => a + Array.from({ length: b.end - b.start }, (_, k) => score(b.kind, b.start + k)).reduce((x, y) => x + y, 0), 0));
    return { blocks: [...blocks].sort((a, b) => a.start - b.start), fit, longestBreak: lg, freeEvening: req.bed - last, reasons: [] };
  });

  // Keep only options no other option beats on all three at once, then pick a varied few.
  const front = scored.filter((c) => !scored.some((d) => d !== c && d.fit >= c.fit && d.longestBreak >= c.longestBreak && d.freeEvening >= c.freeEvening && (d.fit > c.fit || d.longestBreak > c.longestBreak || d.freeEvening > c.freeEvening)));
  const pick: Candidate[] = [];
  const add = (c: Candidate | undefined) => c && !pick.some((p) => JSON.stringify(p.blocks) === JSON.stringify(c.blocks)) && pick.push(c);
  add([...front].sort((a, b) => b.fit - a.fit || b.freeEvening - a.freeEvening)[0]);
  add([...front].sort((a, b) => b.longestBreak - a.longestBreak || b.fit - a.fit)[0]);
  add([...front].sort((a, b) => b.freeEvening - a.freeEvening || b.fit - a.fit)[0]);

  for (const c of pick) {
    for (const b of c.blocks) {
      const r = byTask.get(b.kind);
      const w = windowOf(b.start + 0.5);
      const stat = r?.windows.find((x) => x.window === w);
      if (r && r.status !== 'insufficient_data' && stat?.n) c.reasons.push(`${b.name} at ${fmt(b.start)}: your ${b.kind} in the ${w} has gone ${r.suitability[w] >= 0 ? 'better' : 'worse'} than usual (${stat.n} entries).`);
      else c.reasons.push(`${b.name} at ${fmt(b.start)}: placed by your constraints only (not enough timed entries about ${b.kind}).`);
    }
    c.reasons.push(`${c.longestBreak} h longest break, ${c.freeEvening} h free before bed.`);
  }

  // What the state model expects for tomorrow given the plan (a heavy day if 6+ hours of tasks).
  let forecast: Simulation | null = null;
  if (model && model.status !== 'insufficient_data' && !problems.length) {
    const workload = need >= 6 ? 1 : need <= 2 ? -1 : 0;
    forecast = simulate(model, today, [{ sleep, workload, exercise: req.exercise ? 1 : 0, social: req.social ? 1 : 0, lateScreen: 0 }]);
  }
  return {
    mode: learned ? 'learned' : 'constraints-only',
    feasible: !problems.length,
    problems,
    candidates: pick,
    forecast,
    limitations: [
      learned ? 'Windows come from your past entries; they are tendencies, not guarantees.' : 'Not enough timed entries yet: this plan only respects your constraints.',
      'A plan cannot promise how you will feel.',
    ],
  };
}
