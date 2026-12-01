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

  it("a remembered false name doesn't hide the writer's own feelings (review fix)", async () => {
    const t = await rulesTagger.tag('college felt boring', ['College']);
    expect(t?.emotions).toContain('bored');
    expect(t?.people).toEqual([]);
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
