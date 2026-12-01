import { describe, expect, it } from '@jest/globals';

import { plansSentence } from './plansSentence';

describe('plansSentence', () => {
  it('accounts for every plan, including ones too recent to judge (QA found 3 = 1 + 0 + 0)', () => {
    expect(plansSentence({ total: 3, done: 1, mentioned: 0, open: 0, recent: 2 })).toBe('You wrote 3 plans: 1 done and 2 too recent to tell.');
  });
  it('lists all four kinds when present', () => {
    expect(plansSentence({ total: 5, done: 1, mentioned: 1, open: 2, recent: 1 })).toBe(
      'You wrote 5 plans: 1 done, 1 came up again, 2 never mentioned again (not the same as not done) and 1 too recent to tell.',
    );
  });
  it('says nothing without plans', () => {
    expect(plansSentence({ total: 0, done: 0, mentioned: 0, open: 0, recent: 0 })).toBeNull();
    expect(plansSentence({ total: 1, done: 0, mentioned: 0, open: 0, recent: 1 })).toBe('You wrote 1 plan: 1 too recent to tell.');
  });
});
