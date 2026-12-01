// The Self Lab engine in one call. One pipeline, one versioned result that every
// screen reads:
//   entries -> observations (exact quotes) -> daily features + state vectors
//   -> modules (rhythm, energy, inertia, attention, persistence, recovery, momentum,
//      state model, equations, phase space, change points, hypotheses, graph)
//   -> brain, manual, time machine
// Planning (Design tomorrow), simulation and decisions run on demand from this result.
import type { DaySignals, Entry, Habit, HabitCheck } from '@/domain/types';

import { type Attention, attention } from './attention';
import { type Evolution, evolution } from './changepoint';
import { discoverEquations, type Equations } from './equations';
import { type EnergyModel, energyModel, TERM_LABEL } from './energy';
import { buildFeatures, stateCoverage } from './features';
import { buildGraph, type Graph } from './graph';
import { type Hypotheses, hypotheses } from './hypotheses';
import { type Inertia, inertia } from './inertia';
import { findLoops, type Loops, tokenLabel } from './loops';
import { hash, round } from './maths';
import { type Momentum, momentum } from './momentum';
import { type Persistence, persistence } from './persistence';
import { phaseSpace, type PhaseSpace } from './phase';
import { type RecoveryModel, recoveryModel } from './recovery';
import { rhythm, type TaskRhythm } from './rhythm';
import { simulate, typicalPlan } from './simulate';
import { fitStateModel, type ModelOptions, stateOf, type StateModel } from './stateModel';
import { type Correction, type DayFeatures, type Mention, STATE_LABEL, STATES, type StateVar, type Status, type TimedObservation } from './types';

/** Bump when the engine's maths changes, so saved versions are not compared across engines. */
export const ENGINE_VERSION = 'engine-2';

export type RegionId = 'cognition' | 'emotion' | 'rhythm';
export type Region = {
  id: RegionId;
  label: string;
  states: StateVar[];
  /** Latest reported value of each state (within the last 3 written days) and the model's estimate for tomorrow. */
  now: { state: StateVar; reported: number | null; reportedOn: string | null; tomorrow: { mean: number; low: number; high: number } | null }[];
  history: Record<string, { day: string; value: number }[]>;
  coverage: Partial<Record<StateVar, number>>;
  /** Supported links into this region (from any state or input), strongest first. */
  links: { from: string; to: StateVar; estimate: number; low: number; high: number; crossRegion: boolean }[];
  modules: { id: string; name: string; status: Status; summary: string }[];
  status: Status;
};

export type ModuleCard = { id: string; name: string; formula: string; status: Status; n: number; metric: string; route: string };
export type Statement = { id: string; text: string; evidence: string[]; status: Status; source: string };
export type Version = {
  cutoff: string;
  modelVersion: string;
  days: number;
  changes: { link: string; before: number; after: number; flipped: boolean }[];
  equations: string[];
  rhythmPeaks: Record<string, number | null>;
  hypotheses: Record<string, string>;
};

export type SelfLab = {
  version: string;
  /** True when every entry is from the synthetic demonstration journal. */
  demo: boolean;
  days: DayFeatures[];
  timed: TimedObservation[];
  mentions: Mention[];
  texts: Map<string, string>;
  model: StateModel;
  rhythm: TaskRhythm[];
  energy: EnergyModel;
  inertia: Inertia;
  attention: Attention;
  persistence: Persistence;
  recovery: RecoveryModel;
  momentum: Momentum;
  equations: Equations;
  phase: PhaseSpace;
  evolution: Evolution;
  hypotheses: Hypotheses;
  graph: Graph;
  loops: Loops;
  regions: Region[];
  registry: ModuleCard[];
  manual: Statement[];
  versions: Version[];
  /** Today's state vector (latest written day), for simulation and planning. */
  latest: (number | null)[];
  lastUpdate: string | null;
};

const LABEL: Record<string, string> = {
  sleep: 'sleep (hours)',
  workload: 'a heavy work day',
  exercise: 'exercise',
  social: 'seeing people',
  lateScreen: 'a late night on the phone',
  rest: 'a nap, walk or rest',
  ...Object.fromEntries(STATES.map((s) => [`prev.${s}`, `yesterday's ${STATE_LABEL[s].toLowerCase()}`])),
};
/** A clock hour (may run past 24) as "HH:00". */
export const clock = (h: number) => `${String(Math.round(h) % 24).padStart(2, '0')}:00`;
export const label = (k: string) => LABEL[k] ?? STATE_LABEL[k as StateVar] ?? k;

const REGION_OF: Record<StateVar, RegionId> = { cognition: 'cognition', motivation: 'cognition', emotion: 'emotion', rhythm: 'rhythm', energy: 'rhythm', recovery: 'rhythm' };
export const regionOf = (k: string): RegionId | null => {
  const s = k.replace('prev.', '') as StateVar;
  return REGION_OF[s] ?? null;
};

/**
 * The time machine: the pipeline refitted at earlier cutoffs (30 and 45 written
 * days, then now), with what changed between versions: links, accepted equations,
 * rhythm peaks and hypothesis verdicts. Run on demand, since it refits several times.
 */
export function timeMachine(lab: Pick<SelfLab, 'days' | 'timed' | 'model'>, opts: ModelOptions = {}): Version[] {
  const { days, timed, model } = lab;
  if (days.length < 30) return [];
  const cuts = [30, 45].filter((n) => n < days.length);
  const snap = (ds: DayFeatures[], m: StateModel): Omit<Version, 'changes'> => {
    const cutoff = ds[ds.length - 1].day;
    const tm = timed.filter((t) => t.day <= cutoff);
    return {
      cutoff,
      modelVersion: m.modelVersion,
      days: ds.length,
      equations: discoverEquations(ds).equations.filter((e) => e.accepted).map((e) => e.text),
      rhythmPeaks: Object.fromEntries(rhythm(tm).map((r) => [r.task, r.peak ? round(r.peak.hour, 1) : null])),
      hypotheses: Object.fromEntries(hypotheses(ds).hypotheses.map((h) => [h.id, h.status])),
    };
  };
  const models = [...cuts.map((n) => fitStateModel(days.slice(0, n), { ...opts, evaluate: false, boots: 60 })), model];
  return models.map((m, i) => {
    const ds = i < cuts.length ? days.slice(0, cuts[i]) : days;
    const prev = models[i - 1];
    const changes = prev
      ? m.coefficients.filter((c) => !c.predictor.startsWith('prev.')).flatMap((c) => {
          const p = prev.coefficients.find((x) => x.target === c.target && x.predictor === c.predictor);
          if (!p || Math.abs(c.estimate - p.estimate) < 0.15) return [];
          return [{ link: `${label(c.predictor)} → ${STATE_LABEL[c.target].toLowerCase()}`, before: p.estimate, after: c.estimate, flipped: Math.sign(c.estimate) !== Math.sign(p.estimate) && p.supported }];
        })
      : [];
    return { ...snap(ds, m), changes };
  });
}

export type SelfLabInput ={ signals?: DaySignals[]; habits?: { habits: Habit[]; checks: HabitCheck[] }; corrections?: Correction[]; opts?: ModelOptions; versions?: boolean };

export function selfLab(entries: Entry[], input: SelfLabInput | DaySignals[] = {}, legacyOpts?: ModelOptions): SelfLab {
  const inp: SelfLabInput = Array.isArray(input) ? { signals: input, opts: legacyOpts } : input;
  const { days, timed, mentions } = buildFeatures(entries, inp.signals ?? [], inp.corrections ?? []);
  const texts = new Map<string, string>();
  for (const e of entries) if (!e.deletedAt && (!e.kind || e.kind === 'journal')) texts.set(e.day, `${texts.get(e.day) ?? ''} ${e.title ?? ''} ${e.body}`);
  const model = fitStateModel(days, inp.opts);
  const rh = rhythm(timed);
  const en = energyModel(days, timed);
  const ine = inertia(days, timed);
  const att = attention(days, timed);
  const per = persistence(mentions, days);
  const rec = recoveryModel(days);
  const mom = momentum(days, mentions, inp.habits);
  const eqs = discoverEquations(days);
  const ph = phaseSpace(days);
  const evo = evolution(days);
  const hyp = hypotheses(days);
  const kindOfDay = new Map(ph.points.filter((p) => p.kind !== null).map((p) => [p.day, ph.kinds[p.kind!].name]));
  const graph = buildGraph(days, entries as (Entry & { tags?: { people: string[] } | null })[], kindOfDay);
  const loops = findLoops(days);
  const latest = stateOf(days[days.length - 1]);
  const lastUpdate = days.length ? days[days.length - 1].day : null;

  // Tomorrow's estimate for each state, with usual inputs.
  const tomorrow = model.status !== 'insufficient_data' ? simulate(model, latest, [typicalPlan(model)], { sims: 300 }) : null;
  const cov = stateCoverage(days);
  const supported = model.coefficients.filter((c) => c.supported);
  const regionModules: Record<RegionId, Region['modules']> = {
    cognition: [
      ...rh.filter((r) => r.task !== 'energy').map((r) => ({ id: `rhythm:${r.task}`, name: `Rhythm of ${r.task} work`, status: r.status, summary: r.peak ? `best around ${Math.round(r.peak.hour)}:00` : 'no clear window yet' })),
      { id: 'inertia', name: 'Getting started and staying on task', status: ine.status, summary: ine.medianSpan ? `focus holds ~${ine.medianSpan} h` : 'not enough stated spans' },
      { id: 'attention', name: 'Attention diversity', status: att.status, summary: `${att.days.length} days measured` },
      { id: 'momentum', name: 'Motivation momentum', status: mom.status, summary: mom.alpha !== null ? `persistence ${mom.alpha}, progress +${mom.beta}` : 'not enough days' },
    ],
    emotion: [
      { id: 'persistence', name: 'How feelings persist', status: per.status, summary: `${per.concerns.length} recurring concerns` },
      { id: 'hypotheses', name: 'What goes with how you feel', status: hyp.status, summary: `${hyp.hypotheses.filter((h) => h.outcome === 'emotion').length} findings about emotion` },
      { id: 'recovery', name: 'Bouncing back', status: rec.status, summary: rec.states.find((s) => s.state === 'emotion')?.halfLifeDays ? `dips halve in ~${rec.states.find((s) => s.state === 'emotion')!.halfLifeDays} days` : 'no clear recovery rate yet' },
    ],
    rhythm: [
      { id: 'rhythm:energy', name: 'Energy through the day', status: rh.find((r) => r.task === 'energy')!.status, summary: rh.find((r) => r.task === 'energy')!.peak ? `peaks around ${Math.round(rh.find((r) => r.task === 'energy')!.peak!.hour)}:00` : 'not enough timed reports' },
      { id: 'energy', name: 'Energy budget', status: en.status, summary: en.capacityHours ? `~${en.capacityHours} h of focused work per day` : 'no clear capacity yet' },
      { id: 'recovery', name: 'Recovery', status: rec.status, summary: `${rec.states.reduce((a, s) => a + s.episodes.length, 0)} dips followed` },
    ],
  };
  const regions: Region[] = (['cognition', 'emotion', 'rhythm'] as RegionId[]).map((id) => {
    const states = STATES.filter((s) => REGION_OF[s] === id);
    const links = supported
      .filter((c) => REGION_OF[c.target] === id)
      .sort((a, b) => Math.abs(b.estimate) - Math.abs(a.estimate))
      .map((c) => ({ from: c.predictor, to: c.target, estimate: c.estimate, low: c.low, high: c.high, crossRegion: !!regionOf(c.predictor) && regionOf(c.predictor) !== id }));
    const now = states.map((s) => {
      const recent = [...days].reverse().slice(0, 3).find((d) => d.state[s] !== undefined);
      return { state: s, reported: recent ? round(recent.state[s]!) : null, reportedOn: recent?.day ?? null, tomorrow: tomorrow?.ok ? tomorrow.days[0][s] : null };
    });
    const history = Object.fromEntries(states.map((s) => [s, days.filter((d) => d.state[s] !== undefined).map((d) => ({ day: d.day, value: round(d.state[s]!) }))]));
    const status: Status = links.length ? model.status : states.some((s) => (cov[s] ?? 0) > 0) ? 'exploratory' : 'insufficient_data';
    return { id, label: id[0].toUpperCase() + id.slice(1), states, now, history, coverage: Object.fromEntries(states.map((s) => [s, round(cov[s] ?? 0)])), links, modules: regionModules[id], status };
  });

  const learning = rh.find((r) => r.task === 'learning');
  const acceptedEq = eqs.equations.filter((e) => e.accepted);
  const registry: ModuleCard[] = [
    { id: 'M1', name: 'Rhythm curves', formula: 'F(t) = M + A₁cos(ωt − φ₁) + A₂cos(2ωt − φ₂)', status: learning?.status ?? 'insufficient_data', n: timed.length, metric: learning?.chosen ? `learning: ${learning.chosen} chosen (LOO error ${learning.comparison[learning.chosen]} vs ${learning.comparison.none} ignoring time)` : '-', route: '/self-lab/navigator' },
    { id: 'M2', name: 'Energy budget', formula: 'G(t+1) = G(t) − D(t) + Q(t)', status: en.status, n: en.n, metric: en.maeBudget !== null ? `held-out error ${en.maeBudget} vs ${en.maePersistence} (same as yesterday)` : '-', route: '/self-lab/area/rhythm' },
    { id: 'M3', name: 'Cognitive inertia', formula: 'dF/dt = kₐ(1 − F) − k_d F', status: ine.status, n: ine.n, metric: ine.kd ? `k_d = ${ine.kd}/h [${ine.kdInterval?.join(', ')}]` : '-', route: '/self-lab/area/cognition' },
    { id: 'M4', name: 'Attention diversity', formula: 'H = −Σ pᵢ log₂ pᵢ', status: att.status, n: att.n, metric: `${att.distribution.length} categories`, route: '/self-lab/area/cognition' },
    { id: 'M5', name: 'Emotional persistence', formula: 'I(t) = I₀ e^(−λt),  T½ = ln2/λ', status: per.status, n: per.n, metric: per.concerns.find((c) => c.halfLifeDays) ? `half-life ${per.concerns.find((c) => c.halfLifeDays)!.halfLifeDays} days (${per.concerns.find((c) => c.halfLifeDays)!.name})` : '-', route: '/self-lab/area/emotion' },
    { id: 'M6', name: 'Recovery dynamics', formula: 'dX/dt = −k(X − X_base) + U(t)', status: rec.status, n: rec.n, metric: rec.states.filter((s) => s.k).map((s) => `${s.state} k=${s.k}`).join(', ') || '-', route: '/self-lab/area/rhythm' },
    { id: 'M7', name: 'Motivation momentum', formula: 'M(t+1) = αM(t) + βP(t) − γB(t)', status: mom.status, n: mom.n, metric: mom.alpha !== null ? `α=${mom.alpha} β=${mom.beta} γ=${mom.gamma}` : '-', route: '/self-lab/area/cognition' },
    { id: 'M8', name: 'Equation discovery', formula: 'min  MSE(held-out) + λ·complexity', status: eqs.status, n: eqs.n, metric: `${acceptedEq.length} of ${eqs.equations.length} accepted`, route: '/self-lab/maths' },
    { id: 'M9', name: 'Coupled state model', formula: 'X(t+1) = A·X(t) + B·U(t) + ε', status: model.status, n: model.n, metric: `${model.evaluation.filter((e) => e.beatsBaselines).length} of ${model.evaluation.length} states beat 3 baselines`, route: '/self-lab/model' },
    { id: 'M10', name: 'Phase space', formula: 'PCA + k-means (silhouette)', status: ph.status, n: ph.n, metric: ph.kinds.length ? `${ph.kinds.length} kinds of day, silhouette ${ph.silhouette}` : 'no clear kinds yet', route: '/self-lab/universe' },
    { id: 'M11', name: 'State transitions', formula: 'Pᵢⱼ = (Nᵢⱼ + ½) / (Σⱼ Nᵢⱼ + ½K)', status: ph.transitions ? ph.status : 'insufficient_data', n: ph.transitions ? ph.transitions.counts.flat().reduce((a, b) => a + b, 0) : 0, metric: ph.transitions ? `${ph.transitions.gapsSkipped} gaps skipped` : '-', route: '/self-lab/universe' },
    { id: 'M12', name: 'Knowledge graph', formula: 'lift = P(B|A) / P(B)', status: graph.status, n: graph.n, metric: `${graph.nodes.length} nodes, ${graph.edges.length} links`, route: '/self-lab/connections' },
    { id: 'M13', name: 'Hypotheses', formula: 'Welch t + BH(q=0.1) + confounders + N(0, 0.5²) prior', status: hyp.status, n: hyp.tested, metric: `${hyp.hypotheses.filter((h) => h.status === 'supported').length} supported, ${hyp.hypotheses.filter((h) => h.status === 'explained').length} explained away`, route: '/self-lab/maths' },
    { id: 'M14', name: 'Change points', formula: 'min Σ cost(segment) + β·segments', status: evo.status, n: evo.n, metric: `${evo.changeDays.length} change${evo.changeDays.length === 1 ? '' : 's'} found`, route: '/self-lab/versions' },
    { id: 'M15', name: 'Simulation', formula: 'Monte Carlo over bootstrap coefficients', status: model.status, n: model.n, metric: '400 runs per scenario', route: '/self-lab/simulate' },
    { id: 'M16', name: 'Inverse planning', formula: 'max fit − switching + rest  s.t. constraints', status: model.status === 'insufficient_data' ? 'insufficient_data' : 'exploratory', n: timed.length, metric: 'focus, balanced and recovery plans', route: '/self-lab/design' },
  ];

  // The personal manual: plain sentences from every module that has something solid.
  const manual: Statement[] = [];
  const evDays = (pred: (d: DayFeatures) => boolean) => days.filter(pred).flatMap((d) => d.entryIds).slice(-5);
  for (const c of supported.filter((x) => !x.predictor.startsWith('prev.')).sort((a, b) => Math.abs(b.estimate) - Math.abs(a.estimate)).slice(0, 4)) {
    const unit = c.predictor === 'sleep' ? 'each extra hour of sleep' : label(c.predictor);
    manual.push({ id: `coef:${c.target}:${c.predictor}`, text: `With ${unit}, your ${STATE_LABEL[c.target].toLowerCase()} tends to be ${c.estimate > 0 ? 'higher' : 'lower'} (about ${Math.abs(c.estimate)} on a -2 to 2 scale).`, evidence: evDays((d) => d.values[c.predictor as 'sleep'] !== undefined && d.state[c.target] !== undefined), status: model.status, source: 'State model' });
  }
  for (const r of rh.filter((x) => x.peak && x.status === 'validated'))
    manual.push({ id: `rhythm:${r.task}`, text: r.task === 'energy' ? `Your energy tends to peak around ${clock(r.peak!.hour)} and dip around ${clock(r.trough?.hour ?? 0)}.` : `Your ${r.task} work has gone best around ${clock(r.peak!.from)}–${clock(r.peak!.to)}.`, evidence: r.evidence.map((o) => o.entryId).slice(-5), status: r.status, source: 'Rhythm' });
  if (ine.medianSpan) manual.push({ id: 'inertia:span', text: `Your focus usually holds for about ${ine.medianSpan < 1 ? `${Math.round(ine.medianSpan * 60)} minutes` : `${ine.medianSpan} hours`} before it slips.`, evidence: evDays((d) => d.values.disengaged !== undefined || d.values.sustained !== undefined), status: ine.status, source: 'Inertia' });
  if (en.capacityHours) manual.push({ id: 'energy:capacity', text: `About ${en.capacityHours} hours of focused work is what an average day of yours can take before you end it drained.`, evidence: evDays((d) => d.values.workload !== undefined && d.state.energy !== undefined), status: en.status, source: 'Energy' });
  for (const e of en.restorative.filter((x) => x.supported).slice(0, 2)) manual.push({ id: `energy:${e.term}`, text: `${TERM_LABEL[e.term][0].toUpperCase()}${TERM_LABEL[e.term].slice(1)} tends to restore your energy (+${e.estimate} the same day).`, evidence: evDays((d) => (e.term === 'sleep' ? (d.values.sleep ?? 0) >= 7.5 : (d.values as Record<string, number | undefined>)[e.term] === 1)), status: en.status, source: 'Energy' });
  for (const c of per.concerns.filter((x) => x.kind === 'fading').slice(0, 1)) manual.push({ id: `concern:${c.name}`, text: `How you felt about ${c.name} faded with a half-life of about ${c.halfLifeDays} days.`, evidence: c.mentions.map((m) => m.entryId), status: per.status, source: 'Persistence' });
  for (const h of hyp.hypotheses.filter((x) => x.status === 'supported').slice(0, 3)) manual.push({ id: `hyp:${h.id}`, text: h.text, evidence: evDays((d) => h.supporting.includes(d.day)), status: 'validated', source: 'Hypotheses' });
  const loop = loops.loops[0];
  if (loop) manual.push({ id: `loop:${loop.tokens.join('>')}`, text: `A pattern that repeats: ${loop.tokens.map(tokenLabel).join(' → ')} → back again.`, evidence: [...new Set(loop.links.flatMap((l) => l.days))].slice(-5).flatMap((d) => days.find((x) => x.day === d)?.entryIds ?? []), status: loops.status, source: 'Loops' });

  const versions = inp.versions ? timeMachine({ days, timed, model }) : [];
  const version = `${ENGINE_VERSION}-${hash(JSON.stringify([days.length, lastUpdate, model.modelVersion, inp.corrections ?? []]))}`;
  const demo = entries.length > 0 && entries.every((e) => e.id.startsWith('syn-'));
  return { version, demo, days, timed, mentions, texts, model, rhythm: rh, energy: en, inertia: ine, attention: att, persistence: per, recovery: rec, momentum: mom, equations: eqs, phase: ph, evolution: evo, hypotheses: hyp, graph, loops, regions, registry, manual, versions, latest, lastUpdate };
}
