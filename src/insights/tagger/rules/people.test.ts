import { describe, expect, it } from '@jest/globals';

import { people } from './people';

describe('people', () => {
  it('finds known people anywhere, any case', () => {
    expect(people('ran with meera before class', ['Meera'])).toEqual(['Meera']);
  });
  it('finds relations', () => {
    expect(people('Mummy called, then a fight with didi', [])).toEqual(['Mum', 'Didi']);
  });
  it('finds new names from English and Hinglish cues', () => {
    expect(people('Had lunch with Kabir.', [])).toEqual(['Kabir']);
    expect(people('Arjun ne phir se late kiya', [])).toEqual(['Arjun']);
    expect(people('Riya and I studied', [])).toEqual(['Riya']);
  });
  it('never treats days, apps, pronouns or vocabulary as people (Review Focus 4)', () => {
    expect(people('Today I met Monday blues. Instagram and YouTube with Tension.', [])).toEqual([]);
    expect(people('I said no', [])).toEqual([]);
  });
  it('does not take sentence-start nouns or places for people (review fix)', () => {
    expect(people('College se late aaya', [])).toEqual([]);
    expect(people('Hostel ke bahar mess band tha', [])).toEqual([]);
    expect(people('Lecture got cancelled. Coffee and Maggi at night.', [])).toEqual([]);
    expect(people('Dinner at Dominos with Kabir', [])).toEqual(['Kabir']);
  });
  it('still finds names at the start of a sentence with a strong cue', () => {
    expect(people('Arjun ne phir se late kiya', [])).toEqual(['Arjun']);
    expect(people('Riya and I studied', [])).toEqual(['Riya']);
    expect(people('Priyanka and Sid are fighting again', [])).toEqual(['Priyanka', 'Sid']);
    expect(people('Siddharth posted his offer letter', [])).toEqual(['Siddharth']);
    expect(people('Snapped at Arjun over nothing', [])).toEqual(['Arjun']);
  });
  it('ignores a remembered "name" that is really a common word', () => {
    expect(people('college felt boring', ['College'])).toEqual([]);
  });
  it('dedupes and caps at 5', () => {
    const p = people('with Aa, with Bb, with Cc, with Dd, with Ee, with Ff, with Aa', []);
    expect(p).toEqual(['Aa', 'Bb', 'Cc', 'Dd', 'Ee']);
  });
});
