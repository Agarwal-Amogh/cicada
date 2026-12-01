// Modules 9 and 10: behavioural phase space and state transitions.
// Each written day becomes a standardised vector (the six states plus workload,
// sleep, exercise, people). PCA (power iteration) gives a 2-D map for display;
// k-means (k = 2..5, k-means++ starts, seeded) finds recurring kinds of day,
// keeping k with the best silhouette, and only if the clusters are clear and stable.
// Names come from each cluster's centre, by rule, after the maths found them.
// Transitions between kinds of day: P_ij = (N_ij + 0.5) / (sum_j N_ij + 0.5 K), from
// consecutive days only; gaps in writing are not counted as transitions.
import { addDays } from '@/domain/dates';

import { mean, rng, round, sd } from './maths';
import { type DayFeatures, type Meta, STATES, type Status } from './types';

const DIMS = [...STATES.map((s) => ({ key: s, get: (d: DayFeatures) => d.state[s] })), { key: 'workload', get: (d: DayFeatures) => d.values.workload }, { key: 'sleep', get: (d: DayFeatures) => d.values.sleep }, { key: 'exercise', get: (d: DayFeatures) => d.values.exercise }, { key: 'social', get: (d: DayFeatures) => d.values.social }];

export type DayKind = { id: number; name: string; size: number; centre: Record<string, number>; days: string[] };
export type PhaseSpace = Meta & {
  points: { day: string; x: number; y: number; kind: number | null }[];
  explained: [number, number];
  kinds: DayKind[];
  silhouette: number | null;
  stability: number | null;
  transitions: { matrix: number[][]; counts: number[][]; stationary: number[]; gapsSkipped: number } | null;
  /** Most common runs of three consecutive kinds. */
  sequences: { kinds: number[]; count: number }[];
  /** Share of days in each kind, earlier half vs later half. */
  occupancy: { early: number[]; late: number[] } | null;
  current: { day: string; kind: number | null } | null;
};

const dist2 = (a: number[], b: number[]) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);

function kmeans(X: number[][], k: number, seed: number) {
  const r = rng(seed);
  let best: { labels: number[]; centres: number[][]; sse: number } | null = null;
  for (let rep = 0; rep < 12; rep++) {
    const centres = [X[r.int(X.length)]];
    while (centres.length < k) {
      const d = X.map((x) => Math.min(...centres.map((c) => dist2(x, c))));
      const tot = d.reduce((a, b) => a + b, 0);
      let u = r.next() * tot;
      let i = 0;
      while (u > d[i] && i < d.length - 1) u -= d[i++];
      centres.push(X[i]);
    }
    let labels = X.map(() => 0);
    for (let it = 0; it < 40; it++) {
      const next = X.map((x) => centres.map((c) => dist2(x, c)).reduce((bi, v, i, arr) => (v < arr[bi] ? i : bi), 0));
      const same = next.every((l, i) => l === labels[i]);
      labels = next;
      for (let c = 0; c < k; c++) {
        const members = X.filter((_, i) => labels[i] === c);
        if (members.length) centres[c] = members[0].map((_, j) => mean(members.map((m) => m[j])));
      }
      if (same && it > 0) break;
    }
    const sse = X.reduce((a, x, i) => a + dist2(x, centres[labels[i]]), 0);
    if (!best || sse < best.sse) best = { labels, centres: centres.map((c) => [...c]), sse };
  }
  return best!;
}

function silhouette(X: number[][], labels: number[]) {
  const k = Math.max(...labels) + 1;
  const s = X.map((x, i) => {
    const own = X.filter((_, j) => j !== i && labels[j] === labels[i]);
    if (!own.length) return 0;
    const a = mean(own.map((o) => Math.sqrt(dist2(x, o))));
    let b = Infinity;
    for (let c = 0; c < k; c++) {
      if (c === labels[i]) continue;
      const other = X.filter((_, j) => labels[j] === c);
      if (other.length) b = Math.min(b, mean(other.map((o) => Math.sqrt(dist2(x, o)))));
    }
    return (b - a) / Math.max(a, b);
  });
  return mean(s);
}

/** Pair-counting agreement between two labelings (Rand index). */
function rand(a: number[], b: number[]) {
  let agree = 0;
  let total = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++) {
      total++;
      if ((a[i] === a[j]) === (b[i] === b[j])) agree++;
    }
  return total ? agree / total : 1;
}

function pca(X: number[][]) {
  const p = X[0].length;
  const C = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (_, b) => mean(X.map((x) => x[a] * x[b]))));
  const total = C.reduce((s, row, i) => s + row[i], 0);
  const comps: number[][] = [];
  const vals: number[] = [];
  const M = C.map((r) => [...r]);
  for (let c = 0; c < 2; c++) {
    let v: number[] = Array.from({ length: p }, (_, i) => (i === c ? 1 : 0.1));
    for (let it = 0; it < 200; it++) {
      const w = M.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
      const n = Math.hypot(...w) || 1;
      v = w.map((x) => x / n);
    }
    const lam = v.reduce((s, x, i) => s + x * M[i].reduce((t, y, j) => t + y * v[j], 0), 0);
    comps.push(v);
    vals.push(lam);
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) M[i][j] -= lam * v[i] * v[j];
  }
  return { comps, explained: [round(vals[0] / total), round(vals[1] / total)] as [number, number] };
}

const DESCRIBE: Record<string, [string, string]> = {
  workload: ['high-demand', 'light-load'],
  social: ['social', 'solitary'],
  exercise: ['active', 'inactive'],
  sleep: ['well-slept', 'short-sleep'],
  cognition: ['focused', 'scattered'],
  emotion: ['upbeat', 'low'],
  energy: ['energetic', 'drained'],
  recovery: ['restorative', 'run-down'],
  motivation: ['driven', 'flat'],
  rhythm: ['regular', 'irregular'],
};

export function phaseSpace(days: DayFeatures[], modelVersion = 'm9'): PhaseSpace {
  const usable = days.filter((d) => DIMS.filter((x) => x.get(d) !== undefined).length >= 6);
  const empty: PhaseSpace = { points: [], explained: [0, 0], kinds: [], silhouette: null, stability: null, transitions: null, sequences: [], occupancy: null, current: null, status: 'insufficient_data', n: usable.length, modelVersion, limitations: ['Needs 20+ days that mention most of the tracked states.'] };
  if (usable.length < 20) return empty;
  const mu = DIMS.map((x) => mean(usable.map(x.get).filter((v): v is number => v !== undefined)));
  const sigma = DIMS.map((x, j) => sd(usable.map(x.get).filter((v): v is number => v !== undefined)) || 1 || mu[j]);
  // Standardise; a missing value sits at the average (0), which pulls nothing toward any cluster.
  const X = usable.map((d) => DIMS.map((x, j) => ((x.get(d) ?? mu[j]) - mu[j]) / sigma[j]));
  const { comps, explained } = pca(X);

  let chosen: { k: number; labels: number[]; centres: number[][]; sil: number } | null = null;
  for (let k = 2; k <= 5; k++) {
    const km = kmeans(X, k, 17 + k);
    const sizes = Array.from({ length: k }, (_, c) => km.labels.filter((l) => l === c).length);
    if (Math.min(...sizes) < 4) continue;
    const sil = silhouette(X, km.labels);
    if (!chosen || sil > chosen.sil) chosen = { k, labels: km.labels, centres: km.centres, sil };
  }
  const clear = chosen && chosen.sil >= 0.12;
  const stability = chosen ? round(rand(chosen.labels, kmeans(X, chosen.k, 99).labels)) : null;
  const ok = !!(clear && stability !== null && stability >= 0.75);
  const labels = ok ? chosen!.labels : usable.map(() => null);
  const kinds: DayKind[] = ok
    ? chosen!.centres.map((c, id) => {
        const centre = Object.fromEntries(DIMS.map((x, j) => [x.key, round(c[j])]));
        const top = DIMS.map((x, j) => ({ key: x.key, z: c[j] })).sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 2);
        const words = top.map((t) => DESCRIBE[t.key][t.z >= 0 ? 0 : 1]);
        const name = `${words[0][0].toUpperCase()}${words[0].slice(1)}, ${words[1]} days`;
        return { id, name, size: chosen!.labels.filter((l) => l === id).length, centre, days: usable.filter((_, i) => chosen!.labels[i] === id).map((d) => d.day) };
      })
    : [];
  const points = usable.map((d, i) => ({ day: d.day, x: round(X[i].reduce((s, v, j) => s + v * comps[0][j], 0)), y: round(X[i].reduce((s, v, j) => s + v * comps[1][j], 0)), kind: labels[i] }));

  let transitions: PhaseSpace['transitions'] = null;
  let sequences: PhaseSpace['sequences'] = [];
  let occupancy: PhaseSpace['occupancy'] = null;
  if (ok) {
    const K = kinds.length;
    const kindOf = new Map(points.map((p) => [p.day, p.kind!]));
    const counts = Array.from({ length: K }, () => new Array<number>(K).fill(0));
    let gapsSkipped = 0;
    for (const p of points) {
      const next = kindOf.get(addDays(p.day, 1));
      if (next === undefined) {
        if (kindOf.has(addDays(p.day, 2))) gapsSkipped++;
        continue;
      }
      counts[p.kind!][next]++;
    }
    const matrix = counts.map((row) => row.map((c) => round((c + 0.5) / (row.reduce((a, b) => a + b, 0) + 0.5 * K), 3)));
    let pi = new Array<number>(K).fill(1 / K);
    for (let it = 0; it < 200; it++) pi = pi.map((_, j) => pi.reduce((s, v, i) => s + v * matrix[i][j], 0));
    transitions = { matrix, counts, stationary: pi.map((v) => round(v, 3)), gapsSkipped };
    const seq = new Map<string, number>();
    for (const p of points) {
      const b = kindOf.get(addDays(p.day, 1));
      const c = kindOf.get(addDays(p.day, 2));
      if (b !== undefined && c !== undefined) seq.set(`${p.kind},${b},${c}`, (seq.get(`${p.kind},${b},${c}`) ?? 0) + 1);
    }
    sequences = [...seq.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, count]) => ({ kinds: k.split(',').map(Number), count }));
    const half = Math.floor(points.length / 2);
    const share = (ps: typeof points) => kinds.map((k) => round(ps.filter((p) => p.kind === k.id).length / Math.max(1, ps.length)));
    occupancy = { early: share(points.slice(0, half)), late: share(points.slice(half)) };
  }
  const last = points[points.length - 1];
  const status: Status = !ok ? 'exploratory' : chosen!.sil >= 0.25 ? 'validated' : 'exploratory';
  const limitations = [
    'The map squeezes ten numbers into two directions; nearby points are similar days, but distances are approximate.',
    'Kinds of day are found by clustering, then named by rule from what stands out in each; they are not personality types.',
    'Transitions use only consecutive written days; a missing day breaks the chain.',
  ];
  if (!ok) limitations.push('Your days do not yet fall into clear, stable groups, so no kinds of day are claimed.');
  return { points, explained, kinds, silhouette: chosen ? round(chosen.sil) : null, stability, transitions, sequences, occupancy, current: last ? { day: last.day, kind: last.kind } : null, status, n: usable.length, modelVersion, limitations };
}
