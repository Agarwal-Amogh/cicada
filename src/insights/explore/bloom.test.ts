import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { rulesTagger } from '@/insights/tagger/rules';
import { knownPeopleFrom, tagEntry } from '@/insights/tagger/runTagger';
import { demoEnd, generate } from '@/selflab';

import { bloom, nameHash } from './bloom';

const t = (mood: number, people: string[]): Tags => ({ mood, energy: 0, emotions: [], triggers: [], people, tagger: 'rules' });
let n = 0;
const e = (day: string, mood: number, people: string[], body = 'x', extra: Partial<EntryWithTags> = {}): EntryWithTags => ({
  id: `e${++n}`, createdAt: n, day, title: null, body, mood: null, source: 'user', tags: t(mood, people), ...extra,
});
const d = (x: number) => `2026-11-${String(x).padStart(2, '0')}`;

describe('bloom', () => {
  // A made-up week: Tara twice, Dev once, Ishaan and Neel together on Friday.
  const week = [
    e(d(23), -1, ['Tara'], "Fight with Tara. I need to say sorry to her tomorrow."),
    e(d(24), 1, ['Dev', 'Tara'], 'Dev came over. Finally said sorry to Tara.'),
    e(d(27), 2, ['Ishaan', 'Neel'], 'Drinks with Ishaan and Neel.'),
    e(d(28), 1, [], 'Hackathon.'),
  ];
  const b = bloom(week, d(1), d(30))!;

  it('makes a flower for each person, most mentioned first, with a thread from first to last mention', () => {
    expect(b.strands.map((s) => s.person)).toEqual(['Tara', 'Dev', 'Ishaan', 'Neel']);
    expect(b.strands[0]).toMatchObject({ firstDay: d(23), lastDay: d(24) });
    expect(b.strands[0].leaves.map((l) => l.day)).toEqual([d(23), d(24)]);
  });
  it('ties a knot where two of them share an entry', () => {
    expect(b.knots.map((k) => [k.day, k.people])).toEqual([
      [d(24), ['Tara', 'Dev']],
      [d(27), ['Ishaan', 'Neel']],
    ]);
  });
  it('turns a great day into a golden leaf', () => {
    const ishaan = b.strands.find((s) => s.person === 'Ishaan')!;
    expect(ishaan.leaves[0]).toMatchObject({ golden: true, with: ['Neel'] });
    expect(b.strands[0].leaves[0].golden).toBe(false);
  });
  it('gives each person the same flower every time', () => {
    const again = bloom(week, d(1), d(30))!;
    expect(again.strands.map((s) => [s.petals, s.shape])).toEqual(b.strands.map((s) => [s.petals, s.shape]));
    expect(nameHash('Tara')).toBe(nameHash('tara'));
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
  it('the 60-day demo journal, tagged as the loader does, has threads that cross', async () => {
    const syn = generate({ end: demoEnd('2026-12-02') });
    const tagged: EntryWithTags[] = [];
    for (const x of syn.entries) tagged.push({ ...x, tags: await tagEntry(x, [rulesTagger], knownPeopleFrom(tagged)) });
    const b = bloom(tagged, syn.entries[0].day, syn.entries[syn.entries.length - 1].day)!;
    expect(b.strands.map((s) => s.person).sort()).toEqual(['Kabir', 'Meera', 'Riya']);
    expect(b.knots.length).toBeGreaterThanOrEqual(3);
    for (const k of b.knots) expect(k.people).toHaveLength(2);
  });
});
