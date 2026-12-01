import { expect, it } from '@jest/globals';

import type { Entry } from '@/domain/types';
import { rulesTagger } from '@/insights/tagger/rules';
import { tagEntry } from '@/insights/tagger/runTagger';
import dev from './gold.dev.json';
import test from './gold.test.json';
import { formatScores, type GoldItem, scoreItems } from './score';

// Raise these after tuning to (score − 0.05), rounded down to 0.05, so a later change can't quietly make the rules worse.
const FLOORS = { moodWithin1: 0.85, energyWithin1: 0.85, emotionsF1: 0.55, triggersF1: 0.75, peopleF1: 0.9 };

const asEntry = (g: GoldItem): Entry => ({
  id: g.id, createdAt: 0, day: '2026-12-01', title: null, body: g.text, mood: g.tappedMood, source: 'user',
});

async function scoreRules(items: GoldItem[]) {
  const predicted = [];
  for (const g of items) predicted.push(await tagEntry(asEntry(g), [rulesTagger], g.knownPeople));
  return scoreItems(items.map((g) => g.expected), predicted);
}

it('rules on the dev gold set stay above the floors', async () => {
  const s = await scoreRules(dev as GoldItem[]);
  process.stdout.write(`\n${formatScores('rules · dev', s)}\n`);
  expect(s.mood.within1).toBeGreaterThanOrEqual(FLOORS.moodWithin1);
  expect(s.energy.within1).toBeGreaterThanOrEqual(FLOORS.energyWithin1);
  expect(s.emotions.f1).toBeGreaterThanOrEqual(FLOORS.emotionsF1);
  expect(s.triggers.f1).toBeGreaterThanOrEqual(FLOORS.triggersF1);
  expect(s.people.f1).toBeGreaterThanOrEqual(FLOORS.peopleF1);
});

it('reports rules on the held-out test set (no floor; never tune on this)', async () => {
  const s = await scoreRules(test as GoldItem[]);
  process.stdout.write(`\n${formatScores('rules · held-out test', s)}\n`);
  expect(s.n).toBe(50);
});
