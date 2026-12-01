import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags } from '@/domain/types';
import { onThisDay, searchEntries, similarEntries } from './search';

const e = (id: string, day: string, body: string, title: string | null = null): EntryWithTags => ({
  id, createdAt: 0, day, title, body, mood: null, source: 'user', tags: null,
});
const entries = [
  e('viva', '2026-11-12', 'viva parso hai, bahut tension'),
  e('run', '2026-11-11', 'ran with Kabir before class, felt fresh'),
  e('run2', '2026-11-01', 'morning run with Kabir by the lake', 'Run'),
  e('money', '2026-10-01', 'money tension again'),
  e('lastyear', '2025-12-01', 'first snow trip'),
  e('lastmonth', '2026-11-01', 'another entry on the first'),
];

describe('searchEntries', () => {
  it('finds entries by meaning words, best match first, titles included', () => {
    expect(searchEntries(entries, 'viva tension')[0].entry.id).toBe('viva');
    expect(searchEntries(entries, 'Kabir run').map((r) => r.entry.id).slice(0, 2).sort()).toEqual(['run', 'run2']);
  });
  it('returns nothing for an empty or filler-only query', () => {
    expect(searchEntries(entries, '   ')).toEqual([]);
    expect(searchEntries(entries, 'the hai')).toEqual([]);
  });
});

describe('similarEntries', () => {
  it('finds entries like a given one, never the entry itself', () => {
    const r = similarEntries(entries, 'run');
    expect(r[0].entry.id).toBe('run2');
    expect(r.map((x) => x.entry.id)).not.toContain('run');
  });
  it('is empty for an unknown entry', () => {
    expect(similarEntries(entries, 'nope')).toEqual([]);
  });
});

describe('onThisDay', () => {
  it('shows what was written a month ago and a year ago today', () => {
    expect(onThisDay(entries, '2026-12-01')).toEqual({
      monthAgo: [expect.objectContaining({ id: 'run2' }), expect.objectContaining({ id: 'lastmonth' })],
      yearAgo: [expect.objectContaining({ id: 'lastyear' })],
    });
  });
  it('handles months without that date (31st)', () => {
    expect(onThisDay(entries, '2026-12-31').monthAgo).toEqual([]);
  });
});
