// Module 16, inverse personal modelling: "Design tomorrow".
// Forward: conditions -> estimated outcomes (the state model). Inverse: the outcomes
// and tasks you want -> feasible days. Two solvers:
//  1. Schedule search: every placement of your tasks (split into blocks no longer
//     than your focus span) around fixed commitments, deadlines and a no-work-after
//     time, scored on rhythm fit (Module 1), switching cost (Module 3), rest and a
//     free evening, with energy-capacity (Module 2) and recovery (Module 6) checks.
//     Three plans come back: focus-first, balanced, recovery-first.
//  2. Condition search: for target states tomorrow (e.g. energy >= 0.5), search the
//     inputs you control (sleep, workload, exercise, people, rest) and report the
//     combinations most likely to get there, from Monte Carlo runs of the model.
// Never trades away sleep (7 h minimum) or your stated rest for productivity.
import type { EnergyModel } from './energy';
import type { Inertia } from './inertia';
import { round } from './maths';
import type { RecoveryModel } from './recovery';
import { suitabilityAt, type TaskRhythm, windowOf } from './rhythm';
import { type DayPlan, simulate, type Simulation, typicalPlan } from './simulate';
import type { StateModel } from './stateModel';
import { type InputVar, STATES, type StateVar, type Task } from './types';

export type PlanTask = { name: string; kind: Task; hours: number; /** Must be finished by this hour. */ deadline?: number };
export type Fixed = { label: string; start: number; end: number };
export type DesignRequest = {
  wake: number;
  bed: number;
  tasks: PlanTask[];
  fixed?: Fixed[];
  exercise?: boolean;
  social?: boolean;
  /** No task blocks at or after this hour. */
  noWorkAfter?: number;
};
export type BlockKind = Task | 'rest' | 'exercise';
export type Block = { name: string; kind: BlockKind; start: number; end: number };
export type PlanStyle = 'focus' | 'balanced' | 'recovery';
export type Candidate = {
  style: PlanStyle;
  blocks: Block[];
  fit: number;
  switches: number;
  longestBreak: number;
  freeEvening: number;
  reasons: string[];
  /** Which modules shaped this plan. */
  modules: string[];
  forecast: Simulation | null;
};
export type Design = {
  mode: 'learned' | 'constraints-only';
  feasible: boolean;
  problems: string[];
  warnings: string[];
  candidates: Candidate[];
  limitations: string[];
};
export type Modules = { rhythm: TaskRhythm[]; model: StateModel | null; inertia?: Inertia; energy?: EnergyModel; recovery?: RecoveryModel; today?: (number | null)[] };

const MIN_SLEEP = 7;
const LIMIT = 40_000;
const hh = (h: number) => `${String(Math.floor(h % 24)).padStart(2, '0')}:00`;
const WEIGHTS: Record<PlanStyle, { fit: number; switch: number; rest: number; evening: number }> = {
  focus: { fit: 1, switch: 0.6, rest: 0.05, evening: 0.02 },
  balanced: { fit: 0.6, switch: 0.4, rest: 0.25, evening: 0.15 },
  recovery: { fit: 0.3, switch: 0.3, rest: 0.4, evening: 0.35 },
};

export function design(req: DesignRequest, m: Modules): Design {
  const problems: string[] = [];
  const warnings: string[] = [];
  const fixed = req.fixed ?? [];
  const sleep = 24 - (req.bed - req.wake);
  if (sleep < MIN_SLEEP) problems.push(`That leaves ${sleep} h for sleep. Plans are only made with at least ${MIN_SLEEP} h.`);
  const busy = new Set<number>();
  for (const f of fixed) for (let h = f.start; h < f.end; h++) busy.add(h);
  const lastWork = Math.min(req.bed, req.noWorkAfter ?? req.bed);
  const blockLen = Math.max(1, Math.round(m.inertia?.blockHours ?? 2));
  const switchCost = m.inertia?.switchingCost && m.inertia.switchingCost.high < 0 ? -m.inertia.switchingCost.estimate : 0;

  // Recovery need: if today ended run down or drained, every plan gets a rest block.
  const today = m.today ?? [];
  const low = (s: StateVar) => (today[STATES.indexOf(s)] ?? 0) <= -1;
  const needRest = low('recovery') || low('energy');
  const chunks: { name: string; kind: BlockKind; hours: number; deadline?: number; part: number }[] = [];
  for (const t of req.tasks) {
    let left = t.hours;
    let part = 1;
    while (left > 0) {
      const h = Math.min(blockLen, left);
      chunks.push({ name: t.hours > blockLen ? `${t.name} (${part})` : t.name, kind: t.kind, hours: h, deadline: t.deadline, part: part++ });
      left -= h;
    }
  }
  if (req.exercise) chunks.push({ name: 'Exercise', kind: 'exercise', hours: 1, part: 1 });
  const restChunk = { name: 'Rest or a walk', kind: 'rest' as const, hours: 1, part: 1 };

  const free = Array.from({ length: req.bed - req.wake }, (_, k) => req.wake + k).filter((h) => !busy.has(h));
  const need = chunks.reduce((a, c) => a + c.hours, 0) + (needRest ? 1 : 0);
  if (need > free.length) problems.push(`The plan needs ${need} h but only ${free.length} h are free between ${hh(req.wake)} and ${hh(req.bed)}.`);
  const workHours = req.tasks.reduce((a, t) => a + t.hours, 0);
  if (m.energy?.capacityHours !== null && m.energy?.capacityHours !== undefined && workHours > m.energy.capacityHours)
    warnings.push(`${workHours} h of focused work is more than the ~${m.energy.capacityHours} h your entries suggest you can do before ending the day drained.`);

  const byTask = new Map(m.rhythm.map((r) => [r.task, r]));
  const learned = req.tasks.some((t) => {
    const r = byTask.get(t.kind);
    return r && r.status !== 'insufficient_data' && r.chosen !== 'none';
  });

  const solve = (style: PlanStyle, withRest: boolean): Candidate | null => {
    const items = [...chunks, ...(withRest ? [restChunk] : [])].sort((a, b) => b.hours - a.hours);
    const w = WEIGHTS[style];
    let best: { blocks: Block[]; score: number; fit: number; switches: number; brk: number; eve: number } | null = null;
    let tried = 0;
    const place = (i: number, taken: Set<number>, blocks: Block[]) => {
      if (tried >= LIMIT) return;
      if (i === items.length) {
        tried++;
        const sorted = [...blocks].sort((a, b) => a.start - b.start);
        const used = new Set([...busy, ...sorted.filter((b) => b.kind !== 'rest').flatMap((b) => Array.from({ length: b.end - b.start }, (_, k) => b.start + k))]);
        let g = 0;
        let brk = 0;
        for (let h = req.wake; h < req.bed; h++) {
          g = used.has(h) ? 0 : g + 1;
          brk = Math.max(brk, g);
        }
        const lastBusy = Math.max(req.wake, ...[...used].map((h) => h + 1));
        const eve = req.bed - lastBusy;
        const fit = sorted.reduce((a, b) => a + (b.kind === 'rest' || b.kind === 'exercise' ? 0 : Array.from({ length: b.end - b.start }, (_, k) => suitabilityAt(byTask.get(b.kind as Task), b.start + k)).reduce((x, y) => x + y, 0)), 0);
        let switches = 0;
        for (let k = 1; k < sorted.length; k++) if (sorted[k].start === sorted[k - 1].end && sorted[k].kind !== sorted[k - 1].kind && sorted[k].kind !== 'rest' && sorted[k - 1].kind !== 'rest') switches++;
        // Back-to-back chunks of the same task undo the split, so they count as a long block.
        let longRuns = 0;
        for (let k = 1; k < sorted.length; k++) if (sorted[k].start === sorted[k - 1].end && sorted[k].kind === sorted[k - 1].kind) longRuns++;
        const score = w.fit * fit - w.switch * switches * Math.max(switchCost, 0.1) + w.rest * brk + w.evening * eve - 0.3 * longRuns;
        if (!best || score > best.score) best = { blocks: sorted, score, fit, switches, brk, eve };
        return;
      }
      const c = items[i];
      const latest = c.kind === 'rest' || c.kind === 'exercise' ? req.bed : Math.min(lastWork, c.deadline ?? req.bed);
      // Try the most promising hours first, so the search budget is spent where good plans are.
      const starts: number[] = [];
      for (let s = req.wake; s + c.hours <= latest; s++) starts.push(s);
      const promise = (s: number) =>
        c.kind === 'rest' ? -Math.abs(s - (req.wake + req.bed) / 2) : c.kind === 'exercise' ? s : style === 'recovery' ? -s + 0.5 * suitabilityAt(byTask.get(c.kind), s) : suitabilityAt(byTask.get(c.kind), s);
      starts.sort((a, b) => promise(b) - promise(a));
      for (const s of starts) {
        let ok = true;
        for (let h = s; h < s + c.hours; h++) if (busy.has(h) || taken.has(h)) ok = false;
        if (!ok) continue;
        const next = new Set(taken);
        for (let h = s; h < s + c.hours; h++) next.add(h);
        place(i + 1, next, [...blocks, { name: c.name, kind: c.kind, start: s, end: s + c.hours }]);
      }
    };
    place(0, new Set(), []);
    if (!best) return null;
    const b = best as { blocks: Block[]; fit: number; switches: number; brk: number; eve: number };
    // Number a split task's parts in the order they happen.
    const seen = new Map<string, number>();
    b.blocks = b.blocks.map((blk) => {
      const base = blk.name.replace(/ \(\d+\)$/, '');
      if (base === blk.name) return blk;
      const k = (seen.get(base) ?? 0) + 1;
      seen.set(base, k);
      return { ...blk, name: `${base} (${k})` };
    });
    const reasons: string[] = [];
    const modules = new Set<string>(['Constraints']);
    for (const blk of b.blocks) {
      if (blk.kind === 'rest') {
        reasons.push(`${blk.name} at ${hh(blk.start)}: your entries show you ended today run down or drained, and rest days were followed by better recovery.`);
        modules.add('Recovery (M6)');
        continue;
      }
      if (blk.kind === 'exercise') continue;
      const r = byTask.get(blk.kind);
      const s = suitabilityAt(r, blk.start);
      if (r && r.status !== 'insufficient_data' && r.chosen !== 'none') {
        modules.add('Rhythm (M1)');
        const where = r.peak ? ` (your ${blk.kind} curve peaks around ${hh(r.peak.hour)})` : '';
        reasons.push(`${blk.name} at ${hh(blk.start)}: ${s >= 0 ? 'a good' : 'a weaker'} time for ${blk.kind} in your entries${where}.`);
      } else reasons.push(`${blk.name} at ${hh(blk.start)}: placed by your constraints (not enough timed entries about ${blk.kind}).`);
    }
    if (chunks.some((c) => c.part > 1)) {
      modules.add('Inertia (M3)');
      reasons.push(`Long tasks are split into ${blockLen} h blocks because your focus tends to hold for about ${m.inertia?.medianSpan ?? 2} h.`);
    }
    if (switchCost) modules.add('Inertia (M3)');
    if (b.switches) reasons.push(`${b.switches} back-to-back switch${b.switches > 1 ? 'es' : ''} between different kinds of work${switchCost ? `, which cost you about ${round(switchCost)} in past entries` : ''}.`);
    if (m.energy?.capacityHours) modules.add('Energy (M2)');
    reasons.push(`${b.brk} h longest break, ${b.eve} h free before bed.`);
    // Forecast tomorrow's states with this day's sleep, load and activities.
    let forecast: Simulation | null = null;
    if (m.model && m.model.status !== 'insufficient_data') {
      modules.add('State model (M9)');
      const plan: DayPlan = { ...typicalPlan(m.model), sleep, workload: workHours >= 6 ? 1 : workHours <= 2 ? -1 : 0, exercise: req.exercise ? 1 : 0, social: req.social ? 1 : 0, rest: withRest ? 1 : 0, lateScreen: 0 };
      forecast = simulate(m.model, today, [plan]);
    }
    return { style, blocks: b.blocks, fit: round(b.fit), switches: b.switches, longestBreak: b.brk, freeEvening: b.eve, reasons, modules: [...modules], forecast };
  };

  const candidates: Candidate[] = [];
  if (!problems.length) {
    for (const style of ['focus', 'balanced', 'recovery'] as const) {
      const c = solve(style, needRest || style === 'recovery');
      if (c) candidates.push(c);
    }
    if (!candidates.length) problems.push('No arrangement fits all the tasks around your commitments, deadlines and no-work time.');
  }
  return {
    mode: learned ? 'learned' : 'constraints-only',
    feasible: !problems.length && candidates.length > 0,
    problems,
    warnings,
    candidates,
    limitations: [
      learned ? 'Times come from your past entries: tendencies, not guarantees.' : 'Not enough timed entries yet: these plans only respect your constraints.',
      'A plan cannot promise how you will feel; the forecast is a range.',
      `Sleep under ${MIN_SLEEP} h is never planned.`,
    ],
  };
}

/** windowOf re-exported for screens that label blocks. */
export { windowOf };

export type Target = { state: StateVar; atLeast: number };
export type ConditionSet = { plan: DayPlan; probability: number; change: number; forecast: Record<StateVar, number> };

/**
 * The inverse problem on conditions: which inputs you control make tomorrow's
 * targets most likely? Grid over sleep, workload, exercise, people and rest (within
 * what the journal has seen), 150 model runs each; returns options that no other
 * option beats on both probability and how much it changes from your usual.
 */
export function conditionsFor(model: StateModel, today: (number | null)[], targets: Target[], seed = 9): { options: ConditionSet[]; limitations: string[] } {
  if (model.status === 'insufficient_data' || !targets.length) return { options: [], limitations: ['The model is not fitted yet.'] };
  const usual = typicalPlan(model);
  const range = model.inputRange;
  const sleeps = [6.5, 7, 7.5, 8, 8.5, 9].filter((s) => !range.sleep || (s >= range.sleep[0] && s <= range.sleep[1]));
  const options: ConditionSet[] = [];
  for (const sleep of sleeps)
    for (const workload of [-1, 0, 1])
      for (const exercise of [0, 1])
        for (const social of [0, 1])
          for (const rest of [0, 1]) {
            const plan: DayPlan = { sleep, workload, exercise, social, rest, lateScreen: 0 };
            const sim = simulate(model, today, [plan], { sims: 150, seed, keepPaths: 150 });
            if (!sim.ok) continue;
            const met = sim.paths.filter((p) => targets.every((t) => p[t.state][0] >= t.atLeast)).length / sim.paths.length;
            const change = (['sleep', 'workload', 'exercise', 'social', 'rest'] as InputVar[]).reduce((a, k) => a + Math.abs((plan[k] ?? 0) - (usual[k] ?? 0)), 0);
            options.push({ plan, probability: round(met), change: round(change), forecast: Object.fromEntries(STATES.map((s) => [s, sim.days[0][s].mean])) as Record<StateVar, number> });
          }
  const front = options.filter((o) => !options.some((p) => p !== o && p.probability >= o.probability && p.change <= o.change && (p.probability > o.probability || p.change < o.change)));
  front.sort((a, b) => b.probability - a.probability);
  return {
    options: front.slice(0, 5),
    limitations: [
      'Probabilities come from 150 runs of your fitted model per option, with its uncertainty; they are estimates, not odds you can bank on.',
      'Only conditions your journal has seen are searched.',
    ],
  };
}
