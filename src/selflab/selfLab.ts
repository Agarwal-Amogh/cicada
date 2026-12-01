// The Self Lab in one call: entries + phone data in, every view's numbers out.
// Pipeline: entries -> observations (with quotes) -> daily features -> fitted
// models -> results that each carry status, sample size, version and limits.
import type { DaySignals, Entry } from '@/domain/types';

import { buildFeatures, coverage } from './features';
import { findLoops, type Loops, tokenLabel } from './loops';
import { round } from './maths';
import { rhythm, type TaskRhythm } from './rhythm';
import { fitStateModel, type ModelOptions, stateOf, type StateModel } from './stateModel';
import type { DayFeatures, Observation, Status, TimedObservation, Variable } from './types';

export type Subsystem = {
  id: 'cognition' | 'emotion' | 'rhythm';
  label: string;
  variables: Variable[];
  /** Share of written days on which each variable was mentioned. */
  coverage: Partial<Record<Variable, number>>;
  /** Supported links into this subsystem, strongest first. */
  links: { from: string; to: Variable; estimate: number; low: number; high: number }[];
  /** A few real sentences behind it. */
  passages: Observation[];
  status: Status;
};

export type Statement = { id: string; text: string; evidence: string[]; status: Status; source: string };

export type Version = { cutoff: string; modelVersion: string; days: number; changes: { link: string; before: number; after: number; flipped: boolean }[] };

export type SelfLab = {
  days: DayFeatures[];
  timed: TimedObservation[];
  model: StateModel;
  rhythm: TaskRhythm[];
  loops: Loops;
  brain: Subsystem[];
  manual: Statement[];
  versions: Version[];
  /** Today's state vector, for simulation and planning. */
  latest: (number | null)[];
  lastUpdate: string | null;
};

const LABEL: Record<string, string> = {
  sleep: 'sleep (hours)',
  workload: 'a heavy work day',
  exercise: 'exercise',
  social: 'seeing people',
  lateScreen: 'a late night on the phone',
  'prev.mood': "yesterday's mood",
  'prev.energy': "yesterday's energy",
  'prev.stress': "yesterday's stress",
  'prev.focus': "yesterday's focus",
  'prev.motivation': "yesterday's motivation",
};
export const label = (k: string) => LABEL[k] ?? k;

const SUBSYSTEMS: { id: Subsystem['id']; label: string; variables: Variable[] }[] = [
  { id: 'cognition', label: 'Cognition', variables: ['focus', 'motivation'] },
  { id: 'emotion', label: 'Emotion', variables: ['mood', 'stress'] },
  { id: 'rhythm', label: 'Rhythm', variables: ['energy', 'sleep', 'lateScreen'] },
];

function brain(days: DayFeatures[], model: StateModel, rh: TaskRhythm[]): Subsystem[] {
  const cov = coverage(days);
  return SUBSYSTEMS.map((s) => {
    const links = model.coefficients
      .filter((c) => c.supported && s.variables.includes(c.target))
      .sort((a, b) => Math.abs(b.estimate) - Math.abs(a.estimate))
      .map((c) => ({ from: c.predictor, to: c.target, estimate: c.estimate, low: c.low, high: c.high }));
    const passages = days.flatMap((d) => s.variables.flatMap((v) => (d.evidence[v] ?? []).filter((o) => o.evidence === 'text'))).slice(-6).reverse();
    const status: Status =
      s.id === 'rhythm' && rh.some((r) => r.status === 'validated') ? 'validated' : links.length ? model.status : s.variables.some((v) => (cov[v] ?? 0) > 0) ? 'exploratory' : 'insufficient_data';
    return { ...s, coverage: Object.fromEntries(s.variables.map((v) => [v, round(cov[v] ?? 0)])), links, passages, status };
  });
}

/** Plain sentences, each tied to the entries behind it. The UI may let the user edit or hide them. */
function manual(model: StateModel, rh: TaskRhythm[], loops: Loops, days: DayFeatures[]): Statement[] {
  const out: Statement[] = [];
  const inputs = model.coefficients.filter((c) => c.supported && !c.predictor.startsWith('prev.')).sort((a, b) => Math.abs(b.estimate) - Math.abs(a.estimate));
  for (const c of inputs.slice(0, 4)) {
    const dir = c.estimate > 0 ? 'higher' : 'lower';
    const unit = c.predictor === 'sleep' ? 'each extra hour of sleep' : label(c.predictor);
    const ev = days.filter((d) => d.values[c.predictor as Variable] !== undefined && d.values[c.target] !== undefined).flatMap((d) => d.entryIds).slice(-5);
    out.push({ id: `coef:${c.target}:${c.predictor}`, text: `On days with ${unit}, your ${c.target} tends to be ${dir} (about ${Math.abs(c.estimate)} on a -2 to 2 scale).`, evidence: ev, status: model.status, source: 'state model' });
  }
  for (const r of rh.filter((x) => x.best)) {
    out.push({ id: `rhythm:${r.task}`, text: `Your ${r.task} work has gone best in the ${r.best} (${r.windows.find((w) => w.window === r.best)!.n} entries).`, evidence: r.evidence.map((o) => o.entryId).slice(-5), status: r.status, source: 'navigator' });
  }
  const loop = loops.loops[0];
  if (loop) out.push({ id: `loop:${loop.tokens.join('>')}`, text: `A pattern that repeats: ${loop.tokens.map(tokenLabel).join(' -> ')} -> back again.`, evidence: [...new Set(loop.links.flatMap((l) => l.days))].slice(-5).flatMap((d) => days.find((x) => x.day === d)?.entryIds ?? []), status: loops.status, source: 'loops' });
  return out;
}

/** M13-lite, the time machine: refit at earlier cutoffs and list which links moved or flipped. */
function versions(days: DayFeatures[], model: StateModel, opts: ModelOptions): Version[] {
  const cuts = [30, 45].filter((n) => n < days.length);
  const fits = [...cuts.map((n) => fitStateModel(days.slice(0, n), { ...opts, evaluate: false })), model];
  return fits.map((m, i) => {
    const prev = fits[i - 1];
    const changes = prev
      ? m.coefficients
          .filter((c) => !c.predictor.startsWith('prev.'))
          .flatMap((c) => {
            const p = prev.coefficients.find((x) => x.target === c.target && x.predictor === c.predictor);
            if (!p || Math.abs(c.estimate - p.estimate) < 0.15) return [];
            return [{ link: `${label(c.predictor)} -> ${c.target}`, before: p.estimate, after: c.estimate, flipped: Math.sign(c.estimate) !== Math.sign(p.estimate) && p.supported }];
          })
      : [];
    return { cutoff: m.trainedThrough ?? '', modelVersion: m.modelVersion, days: i < cuts.length ? cuts[i] : days.length, changes };
  });
}

export function selfLab(entries: Entry[], signals: DaySignals[] = [], opts: ModelOptions = {}): SelfLab {
  const { days, timed } = buildFeatures(entries, signals);
  const model = fitStateModel(days, opts);
  const rh = rhythm(timed);
  const loops = findLoops(days);
  return {
    days,
    timed,
    model,
    rhythm: rh,
    loops,
    brain: brain(days, model, rh),
    manual: manual(model, rh, loops, days),
    versions: days.length >= 30 ? versions(days, model, opts) : [],
    latest: stateOf(days[days.length - 1]),
    lastUpdate: days.length ? days[days.length - 1].day : null,
  };
}
