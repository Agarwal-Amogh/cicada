import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { energyMap } from './energyMap';

const t = (energy: number, triggers: string[] = [], people: string[] = [], emotions: string[] = []): Tags => ({
  mood: 0, energy, emotions, triggers, people, tagger: 'rules',
});
const e = (n: number, tags: Tags): EntryWithTags => ({
  id: `e${n}`, createdAt: 0, day: `2026-11-${String(10 + n).padStart(2, '0')}`, title: null, body: '', mood: null, source: 'user', tags,
});

describe('energyMap', () => {
  const entries = [
    e(0, t(2, [], ['Kabir'], ['energetic'])),
    e(1, t(1, [], ['Kabir'], ['energetic'])),
    e(2, t(2, [], ['Kabir'], ['energetic'])),
    e(3, t(-2, ['late night'])),
    e(4, t(-1, ['late night'])),
    e(5, t(-2, ['late night'])),
    e(6, t(0)),
    e(7, t(0, ['exam'])), // only 1 day: too few to say anything
  ];
  const map = energyMap(entries, '2026-11-01', '2026-11-30');

  it('finds what comes with energised days and with drained days, with counts and receipts', () => {
    expect(map.energising).toEqual([
      expect.objectContaining({ id: 'person:Kabir', label: 'Kabir', days: 3, held: 3, energy: 1.7, entryIds: ['e0', 'e1', 'e2'] }),
    ]);
    expect(map.draining).toEqual([expect.objectContaining({ id: 'trigger:late night', days: 3, held: 3, energy: -1.7 })]);
  });

  it('leaves out emotions (energetic → high energy would be circular) and anything with too few days', () => {
    const ids = [...map.energising, ...map.draining].map((x) => x.id);
    expect(ids.some((id) => id.startsWith('emotion:'))).toBe(false);
    expect(ids).not.toContain('trigger:exam');
  });

  it('says nothing without a clear gap', () => {
    const flat = [0, 1, 2, 3, 4, 5].map((n) => e(n, t(0, n < 3 ? ['work'] : [])));
    expect(energyMap(flat, '2026-11-01', '2026-11-30')).toEqual({ energising: [], draining: [] });
  });
});
