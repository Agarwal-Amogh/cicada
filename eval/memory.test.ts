import { expect, it } from '@jest/globals';

import type { Correction, Entry, EntryWithTags } from '@/domain/types';
import { buildMemory } from '@/insights/tagger/memory';
import { explain } from '@/insights/tagger/rules/feelings';
import { rulesTagger } from '@/insights/tagger/rules';
import { tagEntry } from '@/insights/tagger/runTagger';
import dev from './gold.dev.json';
import test from './gold.test.json';
import { formatScores, type GoldItem, scoreItems } from './score';

// Correction memory, measured: pretend the user corrected some dev entries (before = what the rules said,
// after = the gold labels), then tag the held-out entries with and without that memory.
const asEntry = (g: GoldItem): Entry => ({ id: g.id, createdAt: 0, day: '2026-11-10', title: null, body: g.text, mood: g.tappedMood, source: 'user' });

async function simulate(items: GoldItem[]) {
  const corrections: Correction[] = [];
  const entries: EntryWithTags[] = [];
  for (const g of items) {
    const before = await tagEntry(asEntry(g), [rulesTagger], g.knownPeople);
    const after = { ...g.expected, tagger: 'user' };
    const found = explain(g.text, before.people.map((p) => p.toLowerCase()));
    corrections.push({ entryId: g.id, createdAt: 0, before, after, evidence: [...found.emotions, ...found.triggers] });
    entries.push({ ...asEntry(g), tags: after });
  }
  return buildMemory(entries, corrections);
}

async function score(items: GoldItem[], memory?: Awaited<ReturnType<typeof simulate>>) {
  const predicted = [];
  for (const g of items) predicted.push(await tagEntry(asEntry(g), [rulesTagger], g.knownPeople, 20_000, memory));
  return scoreItems(items.map((g) => g.expected), predicted);
}

// Tuning happens here only: corrections from the first 70 dev entries, scored on the other 30 dev entries.
it('correction memory on the dev split (practice 70 -> check 30)', async () => {
  const all = dev as GoldItem[];
  const practice = all.slice(0, 70);
  const check = all.slice(70);
  const memory = await simulate(practice);
  const without = await score(check);
  const withMemory = await score(check, memory);
  const rules = memory.keywords.map((r) => `${r.word}->${r.tag} (${r.votes}/${r.of})`).join(', ');
  process.stdout.write(
    `\nkeywords learned: ${rules || 'none'}\n${formatScores('dev check 30 · no memory', without)}\n${formatScores('dev check 30 · memory from 70', withMemory)}\n`,
  );
  expect(without.n).toBe(30);
});

it('correction memory on the held-out set (rules side)', async () => {
  const held = test as GoldItem[];
  const without = await score(held);
  const all100 = await score(held, await simulate(dev as GoldItem[]));
  const only20 = await score(held, await simulate((dev as GoldItem[]).slice(0, 20)));
  process.stdout.write(
    `\n${formatScores('held-out · no memory', without)}\n${formatScores('held-out · memory from 100 corrections', all100)}\n${formatScores('held-out · memory from 20 corrections', only20)}\n`,
  );
  expect(without.n).toBe(50);
});
