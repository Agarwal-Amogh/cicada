// The adapter on the 60 synthetic days: every shape the Mind map screens read is
// filled from the real engine, and no text carries a score as a decimal.
import { beforeAll, describe, expect, it } from '@jest/globals';

import { demoEnd, generate, type SelfLab, selfLab, timeMachine } from '@/selflab';

import { daysFrom, plain, tomorrowFrom, toMindMap, whatIfFrom } from './fromLab';
import type { MindMap, TomorrowAsk } from './types';

const DECIMAL = /\d\.\d/;
const END = demoEnd('2026-12-02');
let lab: SelfLab;
let map: MindMap;

beforeAll(() => {
  const syn = generate({ end: END });
  lab = selfLab(syn.entries, { signals: syn.signals });
  map = toMindMap(lab, timeMachine(lab));
});

describe('toMindMap', () => {
  it('fills the three systems with links worded by direction', () => {
    expect(map.systems.map((s) => s.id).sort()).toEqual(['cognition', 'emotion', 'rhythm']);
    const links = map.systems.flatMap((s) => s.links);
    expect(links.length).toBeGreaterThan(3);
    for (const l of links) {
      expect(l.outcome).toMatch(/^(more|less|better|lower|feeling|steadier)/);
      expect(l.low).toBeLessThanOrEqual(l.high);
    }
    expect(map.systems.every((s) => s.weight > 0 && s.weight <= 1)).toBe(true);
    expect(map.systems.some((s) => s.words.length > 0 && !!s.words[0].entryId)).toBe(true);
  });

  it('keeps decimals out of every sentence', () => {
    const texts = [
      ...map.manual.map((m) => m.text),
      ...map.systems.flatMap((s) => [s.blurb, ...s.links.map((l) => `${l.cause} ${l.outcome}`), ...s.words.map((w) => w.text)]),
      ...map.versions.map((v) => v.note),
      map.moved?.title ?? '',
      map.moved?.text ?? '',
      map.fit.about,
    ];
    for (const t of texts) expect(t).not.toMatch(DECIMAL);
    expect(map.manual.length).toBeGreaterThan(2);
    expect(map.manual.every((m) => m.entryIds.length > 0)).toBe(true);
  });

  it('has the versions, the fit test, and the loop when there is one', () => {
    expect(map.days).toBe(60);
    expect(map.versions.map((v) => v.days)).toEqual([30, 45, 60]);
    expect(map.fit.tests.length).toBeGreaterThan(3);
    if (map.loop) {
      expect(map.loop.nodes).toHaveLength(3);
      expect(map.loop.nextDay).toHaveLength(3);
    }
  });

  it('works on too few days without throwing', () => {
    const syn = generate({ end: END });
    const small = toMindMap(selfLab(syn.entries.slice(0, 5), { signals: syn.signals }));
    expect(small.days).toBe(5);
    expect(small.systems.every((s) => s.links.length === 0)).toBe(true);
  });
});

describe('the three questions', () => {
  const ask: TomorrowAsk = {
    tasks: [
      { id: 'study', hours: 2 },
      { id: 'creative', hours: 1 },
      { id: 'exercise', hours: null },
    ],
    wake: 7 * 60,
    bed: 23 * 60,
    fixed: [{ label: 'classes', from: 10 * 60, to: 13 * 60 }],
    priority: 'rest',
  };

  it('designs tomorrow around the fixed times, priority first', () => {
    const a = tomorrowFrom(lab, ask);
    expect(a.plans.length).toBeGreaterThan(0);
    expect(a.plans[0].badge).toBe('Most rest');
    for (const p of a.plans) {
      const classes = p.blocks.find((b) => b.label === 'classes')!;
      expect(classes).toBeDefined();
      for (const b of p.blocks.filter((x) => x !== classes)) expect(b.to <= classes.from || b.from >= classes.to).toBe(true);
      for (const r of p.reasons) expect(r.text).not.toMatch(DECIMAL);
    }
    expect(a.outlook.map((o) => o.state)).toEqual(['energy', 'mood']);
  });

  it('says why when nothing fits', () => {
    const a = tomorrowFrom(lab, { ...ask, wake: 7 * 60, bed: 9 * 60 + 24 * 60 });
    expect(a.plans).toHaveLength(0);
    expect(a.note.length).toBeGreaterThan(10);
  });

  it('asks the days', () => {
    const a = daysFrom(lab, 'calm and energetic');
    expect(a.understood).toEqual(['calm · low stress', 'energetic · high energy']);
    expect(a.matches).toBeGreaterThan(0);
    expect(a.days[0].lines.length).toBeGreaterThan(0);
    for (const s of a.shared) expect(s.label).not.toMatch(DECIMAL);
    expect(daysFrom(lab, 'focused but not exhausted').understood).toEqual(['focused · high focus', 'not exhausted · not low energy']);
  });

  it('uses everyday words for the states', () => {
    const all = [...map.manual.map((m) => m.text), ...map.systems.flatMap((s) => s.links.map((l) => l.cause)), map.moved?.title ?? ''].join(' ');
    expect(all).not.toMatch(/\b(cognition|emotion|recovery)\b/i);
  });

  it('runs what if: more sleep lifts energy on day one', () => {
    const a = whatIfFrom(lab, 9);
    const energy = a.paths.find((p) => p.state === 'energy')!;
    expect(energy.changed[0]).toBeGreaterThan(energy.usual[0]);
    expect(a.note).not.toMatch(DECIMAL);
  });
});

describe('plain', () => {
  it('drops scores and writes hours without decimals', () => {
    expect(plain('With exercise, your energy tends to be higher (about 0.55 on a -2 to 2 scale).')).toBe('With exercise, your energy tends to be higher.');
    expect(plain('Your focus usually holds for about 1.08 hours before it slips.')).toBe('Your focus usually holds for about 1 h 5 min before it slips.');
    expect(plain('a late night, then under 6.5 h of sleep')).toBe('a late night, then under 6 h 30 min of sleep');
    expect(plain('faded with a half-life of about 3.2 days')).toBe('faded with a half-life of about 3 days');
  });
});
