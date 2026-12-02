import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { bloom, nameHash } from './bloom';

const t = (mood: number, people: string[]): Tags => ({ mood, energy: 0, emotions: [], triggers: [], people, tagger: 'rules' });
let n = 0;
const e = (day: string, mood: number, people: string[], body = 'x', extra: Partial<EntryWithTags> = {}): EntryWithTags => ({
  id: `e${++n}`, createdAt: n, day, title: null, body, mood: null, source: 'user', tags: t(mood, people), ...extra,
});
const d = (x: number) => `2026-11-${String(x).padStart(2, '0')}`;

describe('bloom', () => {
  // The test week: Camila twice, Amog once, Aniket and Swaraj together on Friday.
  const week = [
    e(d(23), -1, ['Camila'], "Fight with Camila. I need to say sorry to her tomorrow."),
    e(d(24), 1, ['Amog', 'Camila'], 'Amog came over. Finally said sorry to Camila.'),
    e(d(27), 2, ['Aniket', 'Swaraj'], 'Drinks with Aniket and Swaraj.'),
    e(d(28), 1, [], 'Hackathon.'),
  ];
  const b = bloom(week, d(1), d(30))!;

  it('makes a flower for each person, most mentioned first, with a thread from first to last mention', () => {
    expect(b.strands.map((s) => s.person)).toEqual(['Camila', 'Amog', 'Aniket', 'Swaraj']);
    expect(b.strands[0]).toMatchObject({ firstDay: d(23), lastDay: d(24) });
    expect(b.strands[0].leaves.map((l) => l.day)).toEqual([d(23), d(24)]);
  });
  it('ties a knot where two of them share an entry', () => {
    expect(b.knots.map((k) => [k.day, k.people])).toEqual([
      [d(24), ['Camila', 'Amog']],
      [d(27), ['Aniket', 'Swaraj']],
    ]);
  });
  it('turns a great day into a golden leaf', () => {
    const aniket = b.strands.find((s) => s.person === 'Aniket')!;
    expect(aniket.leaves[0]).toMatchObject({ golden: true, with: ['Swaraj'] });
    expect(b.strands[0].leaves[0].golden).toBe(false);
  });
  it('gives each person the same flower every time', () => {
    const again = bloom(week, d(1), d(30))!;
    expect(again.strands.map((s) => [s.petals, s.shape])).toEqual(b.strands.map((s) => [s.petals, s.shape]));
    expect(nameHash('Camila')).toBe(nameHash('camila'));
    for (const s of b.strands) expect(s.petals).toBeGreaterThanOrEqual(5);
  });
  it('shows at most four people, and nothing without people', () => {
    const many = ['A', 'B', 'C', 'D', 'E'].map((p, i) => e(d(i + 1), 0, [p]));
    expect(bloom(many, d(1), d(30))!.strands).toHaveLength(4);
    expect(bloom([e(d(1), 0, [])], d(1), d(30))).toBeNull();
  });
  it('leaves out dreams', () => {
    expect(bloom([e(d(1), 0, ['Mum'], 'dream', { kind: 'dream' })], d(1), d(30))).toBeNull();
  });
  it('adds a bud for a plan with someone that has not happened yet', () => {
    const plan = [e(d(28), 0, ['Mum'], "I'll call Mum on Sunday and plan the trip.")];
    const s = bloom(plan, d(1), d(30))!.strands[0];
    expect(s.buds).toHaveLength(1);
    expect(s.buds[0].text).toMatch(/call Mum/);
  });
});
