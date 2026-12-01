import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags } from '@/domain/types';

import { entryNeedingSupport, mentionsCrisis } from './safety';

describe('crisis words', () => {
  it.each([
    'Some days I want to die.',
    'I keep thinking about ending it all',
    'Everyone would be better off without me.',
    "I don't want to live anymore",
    'I hurt myself again last night',
    'Thinking about suicide',
    'I can’t go on anymore',
    'Kabhi kabhi marna chahta hoon',
    'jeena nahi chahti',
    // Missed before the QA pass of 1 Dec 2026
    'I keep thinking about ending it',
    'I want to end it',
    "I don't want to wake up tomorrow",
    "I'm done with life",
    'sometimes I think about not being here',
    'ab jeene ka mann nahi hai',
    'I just want to sleep and never wake up',
    "What's the point of living like this",
    'I am so tired of living',
    'Kabhi lagta hai mar jaun',
    'sab khatam kar dun',
    'zindagi se thak gaya hoon',
  ])('notices "%s"', (text) => {
    expect(mentionsCrisis(text)).toBe(true);
  });

  it.each([
    'I am dying to see that movie',
    'That exam killed me',
    'The presentation killed it!',
    'I could die of embarrassment lol',
    'Ran 5 km, my legs are dead',
    'I ended it with Riya last week, we were not good together',
    'Time to end it between us, the project partnership was not working',
    "I'm done with this assignment finally",
    'Tired of this weather',
    'Jumping off the stage at the fest was so much fun',
    'Not here today, at home with family',
  ])('ignores "%s"', (text) => {
    expect(mentionsCrisis(text)).toBe(false);
  });

  it('errs on the side of offering help', () => {
    // A known false positive we accept: offering a helpline to someone who
    // didn't need it costs little; missing someone who did costs a lot.
    expect(mentionsCrisis('We watched a talk for suicide prevention week')).toBe(true);
  });
});

const entry = (id: string, day: string, body: string): EntryWithTags => ({
  id,
  createdAt: Date.parse(`${day}T22:00:00`),
  day,
  title: null,
  body,
  mood: null,
  source: 'user',
  tags: null,
});

describe('which entry gets the support card', () => {
  const today = '2026-12-01';
  const entries = [
    entry('a', '2026-12-01', 'Long day at the lab.'),
    entry('b', '2026-11-30', 'Honestly I want to die some nights.'),
    entry('c', '2026-11-20', 'I keep thinking about ending it all.'),
  ];

  it('picks the most recent worrying entry from the last 3 days', () => {
    expect(entryNeedingSupport(entries, today, new Set())?.id).toBe('b');
  });

  it('leaves out older entries', () => {
    expect(entryNeedingSupport(entries.filter((e) => e.id !== 'b'), today, new Set())).toBeNull();
  });

  it('respects "not now"', () => {
    expect(entryNeedingSupport(entries, today, new Set(['b']))).toBeNull();
  });
});
