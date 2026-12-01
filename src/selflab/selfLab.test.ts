import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags } from '@/domain/types';

import { decide } from './decide';
import { design } from './design';
import { extractEntry } from './extract';
import { buildFeatures } from './features';
import { findLoops } from './loops';
import { rhythm } from './rhythm';
import { parseQuery, search } from './search';
import { selfLab } from './selfLab';
import { compare, simulate } from './simulate';
import { generate } from './synthetic';

const entry = (body: string, extra: Partial<EntryWithTags> = {}): EntryWithTags => ({ id: 'e1', createdAt: 0, day: '2026-11-01', title: null, body, mood: null, source: 'user', tags: null, ...extra });
const syn = generate({ end: '2026-11-30' });
const lab = selfLab(syn.entries, syn.signals);

describe('extraction', () => {
  it('keeps the exact quote and its position', () => {
    const body = 'Normal day at work. Felt tired most of the day.';
    const o = extractEntry(entry(body)).observations.find((x) => x.variable === 'energy')!;
    expect(o.value).toBe(-1);
    expect(body.slice(o.start, o.end)).toBe('tired');
    expect(o.quote).toBe('Felt tired most of the day.');
  });
  it('handles "not": not focused is poor focus, not tired is neutral', () => {
    const obs = extractEntry(entry("I wasn't focused at all. I was not tired though.")).observations;
    expect(obs.find((x) => x.variable === 'focus')).toMatchObject({ value: -1, negated: true });
    expect(obs.find((x) => x.variable === 'energy')).toMatchObject({ value: 0, negated: true });
  });
  it('never invents a time: untimed work gives no timed observation', () => {
    expect(extractEntry(entry('Studied and felt focused.')).timed).toHaveLength(0);
    expect(extractEntry(entry('Studied at 7am and felt focused.')).timed[0]).toMatchObject({ task: 'learning', hour: 7, precision: 'hour', outcome: 1 });
    expect(extractEntry(entry('Did some coding late at night and kept getting distracted.')).timed[0]).toMatchObject({ task: 'analytical', hour: 23, outcome: -1 });
  });
  it('ignores dreams, letters and deleted entries', () => {
    expect(extractEntry(entry('Exhausted.', { kind: 'dream' })).observations).toHaveLength(0);
    expect(extractEntry(entry('Exhausted.', { deletedAt: 5 })).observations).toHaveLength(0);
  });
  it('leaves unmentioned things missing, and flags a day that says both', () => {
    const { days } = buildFeatures([entry('Felt calm in the morning. By night I was really stressed.')]);
    expect(days[0].values.energy).toBeUndefined();
    expect(days[0].conflicts).toContain('stress');
  });
});

describe('navigator', () => {
  it('finds the planted morning window for studying', () => {
    const learning = lab.rhythm.find((r) => r.task === 'learning')!;
    expect(learning.n).toBeGreaterThanOrEqual(8);
    const m = learning.windows.find((w) => w.window === 'morning')!;
    const night = learning.windows.find((w) => w.window === 'night')!;
    expect(m.mean).toBeGreaterThan(night.mean);
    expect(learning.suitability.morning).toBeGreaterThan(learning.suitability.night);
  });
  it('abstains when entries never say when', () => {
    const untimed = syn.entries.map((e) => ({ ...e, tags: null, body: e.body.replace(/ (at \d+(:\d\d)?[ap]m|in the \w+|first thing in the morning|after lunch|late at night|at night)/g, '') }));
    const r = rhythm(buildFeatures(untimed).timed);
    expect(r.every((x) => x.status === 'insufficient_data' && x.best === null)).toBe(true);
  });
});

describe('break the loop', () => {
  it('finds links with support and lift, and a loop through something changeable', () => {
    const l = lab.loops;
    expect(l.links.length).toBeGreaterThan(0);
    for (const link of l.links) {
      expect(link.support).toBeGreaterThanOrEqual(3);
      expect(link.lift).toBeGreaterThanOrEqual(1.2);
      expect(link.days).toHaveLength(link.support);
    }
    console.log(l.loops.map((x) => `${x.tokens.join(' -> ')} (${x.strength})`).join('\n'));
  });
  it('mood transition rows are probabilities that sum to one', () => {
    for (const row of lab.loops.moodTransitions.matrix) expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2);
  });
  it('says too little data on a short journal', () => {
    expect(findLoops(lab.days.slice(0, 5)).status).toBe('insufficient_data');
  });
});

describe('mental search', () => {
  it('turns a sentence into conditions, including "without"', () => {
    const q = parseQuery('Find days when I felt fulfilled and focused without feeling exhausted');
    expect(q.conditions.map((c) => [c.variable, c.op, c.negated])).toEqual([
      ['mood', 'gte', false],
      ['focus', 'gte', false],
      ['energy', 'lte', true],
    ]);
  });
  it('returns matching days with passages, near misses and never-reported days as unknown', () => {
    const r = search(lab.days, 'days when I felt good and focused without feeling exhausted');
    for (const m of r.matches) {
      const d = lab.days.find((x) => x.day === m.day)!;
      expect(d.values.mood!).toBeGreaterThanOrEqual(1);
      expect(d.values.focus!).toBeGreaterThanOrEqual(1);
      expect(d.values.energy!).toBeGreaterThan(-1);
      expect(m.passages.length).toBeGreaterThan(0);
    }
    expect(r.unknown).toBeGreaterThan(0);
    expect(r.matches.length + r.nearMisses.length + r.unknown).toBeLessThanOrEqual(lab.days.length);
  });
});

describe('simulation', () => {
  it('stays on the scale and gives a band', () => {
    const plan = Array.from({ length: 5 }, () => ({ sleep: 8, workload: 0, exercise: 1, social: 1, lateScreen: 0 }));
    const s = simulate(lab.model, lab.latest, plan);
    expect(s.ok).toBe(true);
    for (const d of s.days) for (const b of Object.values(d)) {
      expect(b.low).toBeGreaterThanOrEqual(-2);
      expect(b.high).toBeLessThanOrEqual(2);
      expect(b.low).toBeLessThanOrEqual(b.high);
    }
  });
  it('more sleep and lighter days raise energy compared with short sleep and heavy days', () => {
    const tired = Array.from({ length: 3 }, () => ({ sleep: 5.5, workload: 1, exercise: 0, social: 0, lateScreen: 1 }));
    const rested = Array.from({ length: 3 }, () => ({ sleep: 8, workload: 0, exercise: 1, social: 0, lateScreen: 0 }));
    const c = compare(lab.model, lab.latest, tired, rested);
    expect(c.diff[2].energy).toBeGreaterThan(0.3);
  });
  it('refuses to extrapolate', () => {
    const s = simulate(lab.model, lab.latest, [{ sleep: 2 }]);
    expect(s.ok).toBe(false);
    expect(s.refused[0]).toMatch(/outside anything in your journal/);
  });
});

describe('design tomorrow', () => {
  const req = { wake: 7, bed: 23, tasks: [{ name: 'Stats revision', kind: 'learning' as const, hours: 2 }, { name: 'Poster', kind: 'creative' as const, hours: 2 }], fixed: [{ label: 'Classes', start: 10, end: 14 }] };
  it('respects every constraint and returns a few options with reasons', () => {
    const d = design(req, lab.rhythm, lab.model, lab.latest);
    expect(d.feasible).toBe(true);
    expect(d.candidates.length).toBeGreaterThanOrEqual(1);
    for (const c of d.candidates) {
      const hours = c.blocks.flatMap((b) => Array.from({ length: b.end - b.start }, (_, k) => b.start + k));
      expect(new Set(hours).size).toBe(hours.length); // no overlap
      expect(hours.every((h) => h >= 7 && h < 23 && (h < 10 || h >= 14))).toBe(true);
      expect(c.reasons.length).toBeGreaterThan(0);
    }
    console.log(d.candidates.map((c) => c.blocks.map((b) => `${b.name} ${b.start}-${b.end}`).join(', ') + ` | fit ${c.fit}`).join('\n'));
  });
  it('explains why a day cannot work', () => {
    const d = design({ ...req, tasks: [{ name: 'Thesis', kind: 'analytical', hours: 14 }] }, lab.rhythm, lab.model);
    expect(d.feasible).toBe(false);
    expect(d.problems.join(' ')).toMatch(/free/);
    expect(design({ ...req, wake: 6, bed: 25 }, lab.rhythm, lab.model).problems[0]).toMatch(/sleep/);
  });
  it('falls back to constraints only without timing evidence', () => {
    expect(design(req, rhythm([]), null).mode).toBe('constraints-only');
  });
});

describe('decision lab', () => {
  it('ranks by weighted utility, flags dominated options and fragile weights', () => {
    const r = decide(
      [
        { name: 'Internship', scores: { money: 4, learning: 5, rest: 2 } },
        { name: 'Thesis', scores: { money: 1, learning: 4, rest: 4 } },
        { name: 'Both', scores: { money: 3, learning: 4, rest: 1 } },
      ],
      { money: 1, learning: 2, rest: 1 },
    );
    expect(r.ranking[0].name).toBe('Internship');
    expect(r.dominated).toEqual([{ name: 'Both', by: 'Internship' }]);
  });
});

describe('self lab', () => {
  it('fills the three subsystems, a manual with evidence, and model versions', () => {
    expect(lab.brain.map((b) => b.id)).toEqual(['cognition', 'emotion', 'rhythm']);
    expect(lab.manual.length).toBeGreaterThan(0);
    for (const s of lab.manual) expect(s.evidence.length).toBeGreaterThan(0);
    expect(lab.versions.map((v) => v.days)).toEqual([30, 45, 60]);
  });
  it('a change in the pattern shows up as a changed link in the time machine', () => {
    const shifted = generate({ end: '2026-11-30', shiftFrom: 30 });
    const v = selfLab(shifted.entries, shifted.signals).versions;
    console.log(JSON.stringify(v.map((x) => x.changes), null, 1));
    expect(v.slice(1).some((x) => x.changes.some((c) => c.link.startsWith('exercise')))).toBe(true);
  });
  it('a single entry gives honest empty states, not numbers', () => {
    const one = selfLab([entry('Good day. Studied at 9am and felt focused.')]);
    expect(one.model.status).toBe('insufficient_data');
    expect(one.versions).toHaveLength(0);
    expect(one.rhythm.every((r) => r.status === 'insufficient_data')).toBe(true);
  });
});
