import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { smallWins } from './smallWins';

const t = (emotions: string[], triggers: string[] = [], people: string[] = []): Tags => ({
  mood: 1, energy: 0, emotions, triggers, people, tagger: 'rules',
});
const e = (id: string, day: string, body: string, tags: Tags | null): EntryWithTags => ({
  id, createdAt: Number(day.slice(-2)), day, title: null, body, mood: null, source: 'user', tags,
});

describe('smallWins', () => {
  const entries = [
    e('a', '2026-11-10', 'Finally cleared the backlog. Proud of me.', t(['proud'], ['work'])),
    e('b', '2026-11-12', 'Rough day', t(['sad'])),
    e('c', '2026-11-14', 'Viva went well, so relieved, thanks to Kabir for the mock questions', t(['relieved', 'grateful'], ['exam'], ['Kabir'])),
    e('d', '2026-11-15', 'untagged', null),
    e('z', '2026-12-20', 'outside', t(['proud'])),
  ];
  const wins = smallWins(entries, '2026-11-01', '2026-11-30');

  it('collects entries with proud, relieved, confident or grateful, newest first', () => {
    expect(wins.map((w) => w.entryId)).toEqual(['c', 'a']);
  });

  it('says what each win felt like, what it was about, who was there, with a short excerpt', () => {
    expect(wins[0]).toEqual({
      entryId: 'c', day: '2026-11-14', feelings: ['relieved', 'grateful'], about: ['exam'], with: ['Kabir'],
      excerpt: 'Viva went well, so relieved, thanks to Kabir for the mock questions',
    });
  });

  it('cuts long excerpts at a word', () => {
    const long = e('l', '2026-11-20', `${'Finished the whole project report today '.repeat(6)}end`, t(['proud']));
    const [w] = smallWins([long], '2026-11-01', '2026-11-30');
    expect(w.excerpt.length).toBeLessThanOrEqual(121);
    expect(w.excerpt.endsWith('…')).toBe(true);
  });
});
