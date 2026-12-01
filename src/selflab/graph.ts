// Module 11, temporal personal knowledge graph. Nodes are the people, activities,
// goals, concerns, states and kinds of day that your entries mention. Edges are
// "co-occurs" (same day), "precedes" (one day, then the next) and "reported reason"
// (you wrote "because"). Each edge keeps its evidence (entries and dates), how often
// it recurred, its strength (lift, with a Wilson interval on P(B | A)) and its
// contradicting evidence (days A happened without B). Your corrections (rename,
// ignore, drop) are applied upstream, before any counting, so they reach every module.
import { addDays } from '@/domain/dates';
import type { Entry } from '@/domain/types';

import { sentences } from './extract';
import { round } from './maths';
import type { DayFeatures, Meta, Status } from './types';

export type NodeKind = 'person' | 'activity' | 'goal' | 'concern' | 'state' | 'kind';
export type GraphNode = { id: string; kind: NodeKind; label: string; days: string[] };
export type GraphEdge = {
  from: string;
  to: string;
  type: 'co-occurs' | 'precedes' | 'reported reason';
  recurrence: number;
  lift: number | null;
  /** Wilson 80% interval for P(to | from). */
  low: number | null;
  high: number | null;
  dates: string[];
  entryIds: string[];
  contradictions: string[];
};
export type Graph = Meta & { nodes: GraphNode[]; edges: GraphEdge[] };

const STATE_TOKENS: [string, (d: DayFeatures) => boolean][] = [
  ['state:drained', (d) => (d.state.energy ?? 0) <= -1],
  ['state:energetic', (d) => (d.state.energy ?? 0) >= 1],
  ['state:low mood', (d) => (d.state.emotion ?? 0) <= -1],
  ['state:upbeat', (d) => (d.state.emotion ?? 0) >= 1],
  ['state:focused', (d) => (d.state.cognition ?? 0) >= 1],
  ['state:scattered', (d) => (d.state.cognition ?? 0) <= -1],
  ['state:run down', (d) => (d.state.recovery ?? 0) <= -1],
];

function wilson(k: number, n: number, z = 1.2816) {
  if (!n) return [0, 1];
  const p = k / n;
  const den = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [round((c - m) / den), round((c + m) / den)];
}

export function buildGraph(days: DayFeatures[], entries: (Entry & { tags?: { people: string[] } | null })[], kindOfDay: Map<string, string> = new Map(), modelVersion = 'm11'): Graph {
  const present = new Map<string, Set<string>>(); // node -> days
  const entriesOf = new Map<string, string[]>(); // day -> entry ids
  const add = (id: string, day: string) => present.set(id, (present.get(id) ?? new Set()).add(day));
  for (const d of days) {
    entriesOf.set(d.day, d.entryIds);
    for (const t of d.topics) add(t.includes(':') ? t : `activity:${t}`, d.day);
    for (const [id, test] of STATE_TOKENS) if (test(d)) add(id, d.day);
    const k = kindOfDay.get(d.day);
    if (k) add(`kind:${k}`, d.day);
  }
  for (const e of entries) for (const p of e.tags?.people ?? []) add(`person:${p}`, e.day);
  const kindOf = (id: string): NodeKind => (id.split(':')[0] as NodeKind);
  const nodes: GraphNode[] = [...present.entries()].filter(([, ds]) => ds.size >= 2).map(([id, ds]) => ({ id, kind: kindOf(id), label: id.slice(id.indexOf(':') + 1), days: [...ds].sort() }));
  const ids = nodes.map((n) => n.id);
  const allDays = days.map((d) => d.day);
  const edges: GraphEdge[] = [];
  for (const a of ids)
    for (const b of ids) {
      if (a === b) continue;
      const A = present.get(a)!;
      const B = present.get(b)!;
      for (const type of ['co-occurs', 'precedes'] as const) {
        if (type === 'co-occurs' && a > b) continue; // symmetric: keep one direction
        const later = (d: string) => (type === 'co-occurs' ? d : addDays(d, 1));
        const eligible = [...A].filter((d) => type === 'co-occurs' || allDays.includes(later(d)));
        const hits = eligible.filter((d) => B.has(later(d)));
        if (hits.length < 3) continue;
        const base = allDays.filter((d) => B.has(d)).length / Math.max(1, allDays.length);
        const p = hits.length / eligible.length;
        const lift = base ? p / base : null;
        if (lift !== null && lift < 1.3) continue;
        const [low, high] = wilson(hits.length, eligible.length);
        edges.push({ from: a, to: b, type, recurrence: hits.length, lift: lift === null ? null : round(lift), low, high, dates: hits, entryIds: hits.flatMap((d) => entriesOf.get(d) ?? []).slice(0, 8), contradictions: eligible.filter((d) => !B.has(later(d))) });
      }
    }
  // Reported reasons: "X because Y" where both sides name a node.
  for (const e of entries) {
    for (const s of sentences(e.body)) {
      const i = s.text.toLowerCase().indexOf(' because ');
      if (i < 0) continue;
      const left = s.text.slice(0, i).toLowerCase();
      const right = s.text.slice(i).toLowerCase();
      const hit = (part: string) => nodes.find((n) => n.kind !== 'state' && n.kind !== 'kind' && part.includes(n.label));
      const l = hit(left);
      const r = hit(right);
      if (!l || !r || l.id === r.id) continue;
      const ex = edges.find((x) => x.type === 'reported reason' && x.from === r.id && x.to === l.id);
      if (ex) {
        ex.recurrence++;
        ex.dates.push(e.day);
        ex.entryIds.push(e.id);
      } else edges.push({ from: r.id, to: l.id, type: 'reported reason', recurrence: 1, lift: null, low: null, high: null, dates: [e.day], entryIds: [e.id], contradictions: [] });
    }
  }
  edges.sort((x, y) => (y.lift ?? 0) * y.recurrence - (x.lift ?? 0) * x.recurrence);
  const status: Status = days.length < 10 ? 'insufficient_data' : 'exploratory';
  return {
    nodes,
    edges: edges.slice(0, 60),
    status,
    n: days.length,
    modelVersion,
    limitations: [
      'Links are counted from what you wrote; a person or activity you never mention is invisible here.',
      'Strength is how much more often B shows up with (or after) A than on an average day; it is not a cause.',
      'Nothing here describes other people: only what you wrote about your days with them.',
    ],
  };
}
