import { describe, expect, it } from '@jest/globals';

import { rulesTagger } from './index';

describe('rulesTagger', () => {
  it('returns all five fields', async () => {
    const t = await rulesTagger.tag('Snapped at Arjun, so tired after the deadline.', []);
    expect(t).toEqual({
      mood: expect.any(Number),
      energy: expect.any(Number),
      emotions: expect.arrayContaining(['irritated', 'tired']),
      triggers: ['deadline'],
      people: ['Arjun'],
    });
  });

  it('is neutral for empty, whitespace and emoji-only text (Review Focus 1)', async () => {
    for (const text of ['', '   \n ', '😀🎉']) {
      expect(await rulesTagger.tag(text, [])).toEqual({ mood: 0, energy: 0, emotions: [], triggers: [], people: [] });
    }
  });

  it('handles a 5,000-word entry quickly (Review Focus 2)', async () => {
    const long = Array.from({ length: 1000 }, () => 'went to class with Meera and felt tired').join('. ');
    const t0 = Date.now();
    await rulesTagger.tag(long, ['Meera']);
    expect(Date.now() - t0).toBeLessThan(300);
  });
});
