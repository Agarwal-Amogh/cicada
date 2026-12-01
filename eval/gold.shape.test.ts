import { describe, expect, it } from '@jest/globals';

import { RELATIONS } from '@/insights/tagger/rules/people';
import { EMOTION_WORDS, TRIGGER_WORDS } from '@/insights/tagger/vocabulary';
import dev from './gold.dev.json';
import test from './gold.test.json';
import type { GoldItem } from './score';

const sets: [string, GoldItem[], number][] = [['dev', dev as GoldItem[], 100], ['test', test as GoldItem[], 50]];

describe.each(sets)('gold %s', (_, items, size) => {
  it(`has ${size} items with unique ids`, () => {
    expect(items).toHaveLength(size);
    expect(new Set(items.map((i) => i.id)).size).toBe(size);
  });
  it('uses only vocabulary words and valid ranges', () => {
    for (const i of items) {
      expect(Math.abs(i.expected.mood)).toBeLessThanOrEqual(2);
      expect(Math.abs(i.expected.energy)).toBeLessThanOrEqual(2);
      for (const e of i.expected.emotions) expect(EMOTION_WORDS).toContain(e);
      for (const t of i.expected.triggers) expect(TRIGGER_WORDS).toContain(t);
      const words = ` ${i.text.toLowerCase().replace(/[^a-z]+/g, ' ')} `;
      for (const p of i.expected.people) {
        const relation = RELATIONS[p.toLowerCase()];
        const forms = relation ? Object.keys(RELATIONS).filter((k) => RELATIONS[k] === relation) : [p.toLowerCase()];
        expect(forms.some((f) => words.includes(` ${f} `))).toBe(true);
      }
      if (i.tappedMood !== null) expect(i.expected.mood).toBe(i.tappedMood - 3);
    }
  });
});

it('dev covers every emotion and trigger', () => {
  const all = (dev as GoldItem[]).flatMap((i) => [...i.expected.emotions, ...i.expected.triggers]);
  for (const w of [...EMOTION_WORDS, ...TRIGGER_WORDS]) expect(all).toContain(w);
});
