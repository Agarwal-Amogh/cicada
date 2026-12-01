import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { recovery } from './recovery';

const t = (emotions: string[]): Tags => ({ mood: 0, energy: 0, emotions, triggers: [], people: [], tagger: 'rules' });
const e = (day: number, emotions: string[]): EntryWithTags => ({
  id: `d${day}`, createdAt: 0, day: `2026-11-${String(day).padStart(2, '0')}`, title: null, body: '', mood: null, source: 'user', tags: t(emotions),
});

describe('recovery', () => {
  // Stress spells: 10 → eased 11 (1 day); 13–14 → eased 15 (2 days); 17 → eased 18 (1 day); 20 → still there at the end.
  const entries = [
    e(10, ['stressed']), e(11, ['calm']),
    e(13, ['stressed']), e(14, ['stressed', 'tired']), e(15, ['happy']),
    e(17, ['stressed']), e(18, []),
    e(20, ['stressed']),
  ];
  const r = recovery(entries, '2026-11-01', '2026-11-30');

  it('measures how long each difficult feeling lasted, to the next written day without it', () => {
    expect(r.feelings).toEqual([
      expect.objectContaining({ emotion: 'stressed', spells: 3, typicalDays: 1, withinTypical: 2, receipts: ['d10', 'd13', 'd17'] }),
    ]);
  });

  it('leaves out a spell still going when the journal ends (unknown is not "better")', () => {
    expect(r.feelings[0].spells).toBe(3);
  });

  it('ignores feelings that are not difficult ones, and needs at least 3 spells', () => {
    expect(r.feelings.map((f) => f.emotion)).toEqual(['stressed']);
    expect(recovery(entries.slice(0, 5), '2026-11-01', '2026-11-30').feelings).toEqual([]);
  });

  it('also reports any difficult feeling taken together', () => {
    expect(r.anyHard).toMatchObject({ spells: 3, typicalDays: 1 });
  });
});
