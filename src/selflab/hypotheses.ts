// Module 12, personal hypothesis discovery. Every "condition -> outcome" pair is
// tested (same day and next day), then each surviving one is attacked:
//  - Welch's t-test, then Benjamini-Hochberg across all tests (q = 0.10)
//  - a Bayesian estimate with a sceptical prior N(0, 0.5^2) on the difference
//  - confounders: refit outcome ~ condition + Z for every other recorded factor;
//    if the effect shrinks by half, Z is listed as an alternative explanation
//  - stability: the sign must hold in the earlier and later halves of the journal
// Coffee that goes with weekends and longer sleep is the textbook case: it looks
// helpful until sleep is accounted for. Observational journals cannot prove causes;
// "supported" means "holds up so far", nothing more.
import { addDays } from '@/domain/dates';

import { mean, ridge, round, sd } from './maths';
import { type DayFeatures, type Meta, STATE_LABEL, type StateVar, type Status } from './types';

type Cond = { key: string; label: string; test: (d: DayFeatures) => boolean | undefined; same?: string };
export const CONDITIONS: Cond[] = [
  { key: 'coffee', label: 'coffee', test: (d) => (d.values.coffee === undefined ? undefined : d.values.coffee === 1) },
  { key: 'exercise', label: 'exercise', test: (d) => (d.values.exercise === undefined ? undefined : d.values.exercise === 1) },
  { key: 'social', label: 'seeing people', test: (d) => (d.values.social === undefined ? undefined : d.values.social === 1) },
  { key: 'rest', label: 'a nap, walk or rest', test: (d) => (d.values.rest === undefined ? undefined : d.values.rest === 1) },
  { key: 'lateNight', label: 'a late night on the phone', test: (d) => (d.values.lateScreen === undefined ? undefined : d.values.lateScreen >= 0.5) },
  { key: 'shortSleep', label: 'under 6.5 h of sleep', same: 'sleepHours', test: (d) => (d.values.sleep === undefined ? undefined : d.values.sleep < 6.5) },
  { key: 'heavyDay', label: 'a heavy work day', same: 'workloadLevel', test: (d) => (d.values.workload === undefined ? undefined : d.values.workload >= 1) },
  { key: 'switching', label: 'switching between tasks', test: (d) => (d.values.switching === undefined ? undefined : d.values.switching === 1) },
  { key: 'weekend', label: 'a weekend', test: (d) => [0, 6].includes(new Date(`${d.day}T12:00:00`).getDay()) },
];
const OUTCOMES: StateVar[] = ['cognition', 'emotion', 'energy', 'recovery', 'motivation'];
/** Continuous factors also tried as confounders. */
const COVARIATES: { key: string; label: string; get: (d: DayFeatures) => number | undefined }[] = [
  { key: 'sleepHours', label: 'hours of sleep', get: (d) => d.values.sleep },
  { key: 'workloadLevel', label: 'workload', get: (d) => d.values.workload },
];

export type HypothesisStatus = 'supported' | 'tentative' | 'explained' | 'contradicted';
export type Hypothesis = {
  id: string;
  condition: string;
  outcome: StateVar;
  lag: 0 | 1;
  text: string;
  diff: number;
  nWith: number;
  nWithout: number;
  p: number;
  q: number;
  posterior: { mean: number; sd: number; pPositive: number };
  alternatives: { factor: string; shrink: number }[];
  earlier: number | null;
  later: number | null;
  status: HypothesisStatus;
  supporting: string[];
  contradicting: string[];
};
export type Hypotheses = Meta & { hypotheses: Hypothesis[]; tested: number };

// Student t CDF via the regularized incomplete beta function (continued fraction).
function betacf(a: number, b: number, x: number) {
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d);
  let h = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d;
    c = 1 + aa / c;
    d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d);
    h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d;
    c = 1 + aa / c;
    d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d);
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-12) break;
  }
  return h;
}
function lgamma(x: number): number {
  const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let s = 1.000000000190015;
  for (const c of g) s += c / ++y;
  return -t + Math.log((2.5066282746310005 * s) / x);
}
function ibeta(a: number, b: number, x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
}
/** Two-sided p-value of a t statistic with df degrees of freedom. */
export const tPValue = (t: number, df: number) => ibeta(df / 2, 0.5, df / (df + t * t));

function welch(a: number[], b: number[]) {
  const va = sd(a) ** 2 / a.length;
  const vb = sd(b) ** 2 / b.length;
  const se = Math.sqrt(va + vb) || 1e-9;
  const t = (mean(a) - mean(b)) / se;
  const df = (va + vb) ** 2 / ((va ** 2) / (a.length - 1) + (vb ** 2) / (b.length - 1) || 1);
  return { diff: mean(a) - mean(b), se, p: tPValue(t, Math.max(1, df)) };
}

function test(days: DayFeatures[], cond: Cond, outcome: StateVar, lag: 0 | 1) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const rows = days.flatMap((d) => {
    const c = cond.test(d);
    const o = lag ? byDay.get(addDays(d.day, 1))?.state[outcome] : d.state[outcome];
    return c === undefined || o === undefined ? [] : [{ d, c, o }];
  });
  const w = rows.filter((r) => r.c);
  const wo = rows.filter((r) => !r.c);
  if (w.length < 5 || wo.length < 5) return null;
  return { rows, w, wo, ...welch(w.map((r) => r.o), wo.map((r) => r.o)) };
}

export function hypotheses(days: DayFeatures[], modelVersion = 'm12'): Hypotheses {
  type T = NonNullable<ReturnType<typeof test>> & { cond: Cond; outcome: StateVar; lag: 0 | 1 };
  const all: T[] = [];
  for (const cond of CONDITIONS)
    for (const outcome of OUTCOMES)
      for (const lag of [0, 1] as const) {
        const t = test(days, cond, outcome, lag);
        if (t) all.push({ ...t, cond, outcome, lag });
      }
  // Benjamini-Hochberg q-values.
  const order = [...all].sort((a, b) => a.p - b.p);
  const qs = new Map<T, number>();
  let prevQ = 1;
  for (let i = order.length - 1; i >= 0; i--) {
    prevQ = Math.min(prevQ, (order[i].p * order.length) / (i + 1));
    qs.set(order[i], prevQ);
  }
  const out: Hypothesis[] = [];
  for (const t of all) {
    const q = qs.get(t)!;
    // Normal-normal posterior: prior N(0, 0.5^2), likelihood N(diff, se^2).
    const pv = 1 / (1 / 0.25 + 1 / t.se ** 2);
    const pm = pv * (t.diff / t.se ** 2);
    const z = pm / Math.sqrt(pv);
    const pPositive = 0.5 * (1 + erf(z / Math.SQRT2));
    const strongDir = Math.max(pPositive, 1 - pPositive);
    if (q > 0.1 && strongDir < 0.9) continue;

    // Confounders: does the effect shrink by half once another factor is in the model?
    const alternatives: Hypothesis['alternatives'] = [];
    const base = ridge(t.rows.map((r) => [r.c ? 1 : 0]), t.rows.map((r) => r.o), 1e-6)[1];
    const others = [
      ...CONDITIONS.filter((c) => c.key !== t.cond.key).map((c) => ({ label: c.label, get: (d: DayFeatures) => (c.test(d) === undefined ? undefined : c.test(d) ? 1 : 0) })),
      ...COVARIATES.filter((c) => c.key !== t.cond.same).map((c) => ({ label: c.label, get: c.get })),
    ];
    for (const z of others) {
      const rs = t.rows.filter((r) => z.get(r.d) !== undefined);
      if (rs.length < 12) continue;
      const zs = rs.map((r) => z.get(r.d)!);
      if (sd(zs) === 0) continue;
      const b = ridge(rs.map((r, i) => [r.c ? 1 : 0, zs[i]]), rs.map((r) => r.o), 1e-6);
      const b0 = ridge(rs.map((r) => [r.c ? 1 : 0]), rs.map((r) => r.o), 1e-6)[1];
      const shrink = b0 !== 0 ? 1 - b[1] / b0 : 0;
      if (shrink >= 0.5 && Math.sign(b[2]) !== 0) alternatives.push({ factor: z.label, shrink: round(shrink) });
    }
    alternatives.sort((a, b) => b.shrink - a.shrink);
    void base;
    // Earlier vs later half of the journal.
    const half = days[Math.floor(days.length / 2)]?.day ?? '';
    const part = (early: boolean) => {
      const rs = t.rows.filter((r) => (early ? r.d.day < half : r.d.day >= half));
      const a = rs.filter((r) => r.c).map((r) => r.o);
      const b = rs.filter((r) => !r.c).map((r) => r.o);
      return a.length >= 3 && b.length >= 3 ? round(mean(a) - mean(b)) : null;
    };
    const earlier = part(true);
    const later = part(false);
    const flipped = earlier !== null && later !== null && Math.sign(earlier) !== Math.sign(later) && Math.abs(earlier) >= 0.25 && Math.abs(later) >= 0.25;
    const status: HypothesisStatus = flipped ? 'contradicted' : alternatives.length ? 'explained' : q <= 0.1 ? 'supported' : 'tentative';
    const dir = t.diff > 0 ? 'higher' : 'lower';
    const sign = Math.sign(t.diff);
    const what = STATE_LABEL[t.outcome].toLowerCase();
    const text = t.lag
      ? `The day after ${t.cond.label}, your ${what} tended to be ${dir} (by ${Math.abs(round(t.diff))}).`
      : `On days with ${t.cond.label}, your ${what} tended to be ${dir} (by ${Math.abs(round(t.diff))}).`;
    out.push({
      id: `${t.cond.key}>${t.outcome}>${t.lag}`,
      condition: t.cond.key,
      outcome: t.outcome,
      lag: t.lag,
      text,
      diff: round(t.diff),
      nWith: t.w.length,
      nWithout: t.wo.length,
      p: round(t.p, 4),
      q: round(q, 4),
      posterior: { mean: round(pm), sd: round(Math.sqrt(pv)), pPositive: round(pPositive, 3) },
      alternatives,
      earlier,
      later,
      status,
      supporting: t.w.filter((r) => Math.sign(r.o - mean(t.wo.map((x) => x.o))) === sign).map((r) => r.d.day),
      contradicting: t.w.filter((r) => Math.sign(r.o - mean(t.wo.map((x) => x.o))) === -sign).map((r) => r.d.day),
    });
  }
  const rank: Record<HypothesisStatus, number> = { supported: 0, contradicted: 1, explained: 2, tentative: 3 };
  out.sort((a, b) => rank[a.status] - rank[b.status] || a.q - b.q);
  const status: Status = all.length < 5 ? 'insufficient_data' : 'exploratory';
  return {
    hypotheses: out,
    tested: all.length,
    status,
    n: days.length,
    modelVersion,
    limitations: [
      `${all.length} pairs were tested; Benjamini-Hochberg correction keeps the share of false leads near 10%.`,
      'Supported means it held up against chance, other recorded factors and time. It is still not proof of a cause.',
      'Only factors you write about can be checked as alternative explanations.',
    ],
  };
}

/** Error function (Abramowitz-Stegun 7.1.26). */
function erf(x: number) {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

/** A personal experiment: compare days after `start` with the condition against those without. */
export function experimentResult(days: DayFeatures[], hypothesisId: string, start: string) {
  const [condKey, outcome, lagText] = hypothesisId.split('>');
  const cond = CONDITIONS.find((c) => c.key === condKey);
  if (!cond) return null;
  const after = days.filter((d) => d.day >= start);
  const t = test(after, cond, outcome as StateVar, Number(lagText) as 0 | 1);
  const before = test(days.filter((d) => d.day < start), cond, outcome as StateVar, Number(lagText) as 0 | 1);
  return {
    daysSince: after.length,
    after: t ? { diff: round(t.diff), nWith: t.w.length, nWithout: t.wo.length, p: round(t.p, 4) } : null,
    before: before ? { diff: round(before.diff), nWith: before.w.length, nWithout: before.wo.length } : null,
    verdict: !t ? 'Not enough days yet (5+ with and 5+ without since the start).' : before && Math.sign(t.diff) === Math.sign(before.diff) ? 'Holding: the pattern continued after you started paying attention.' : 'Weakened: since the start, the pattern has not held.',
  };
}
