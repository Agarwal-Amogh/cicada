import { describe, expect, it } from '@jest/globals';

import { combine, FIELD_SOURCE } from './combine';

const rules = { name: 'rules', fields: { mood: -1, energy: 0, emotions: ['tired'], triggers: [], people: ['Arjun'] } };
const model = { name: 'gemma-3-1b', fields: { mood: -2, emotions: ['exhausted'] } };

describe('FIELD_SOURCE', () => {
  it('lets Gemma win mood and energy, and rules win emotions, triggers and people (dev-set scores on the phone)', () => {
    expect(FIELD_SOURCE).toEqual({
      mood: 'gemma-3-1b', energy: 'gemma-3-1b', emotions: 'rules', triggers: 'rules', people: 'rules',
    });
  });
});

describe('combine', () => {
  it('uses the preferred source per field and falls back to the other', () => {
    const src = { ...FIELD_SOURCE, mood: 'gemma-3-1b', emotions: 'gemma-3-1b' };
    expect(combine([rules, model], src, null)).toEqual({
      mood: -2, energy: 0, emotions: ['exhausted'], triggers: [], people: ['Arjun'], tagger: 'gemma-3-1b+rules',
    });
  });
  it('falls back when the preferred source failed', () => {
    const src = { ...FIELD_SOURCE, mood: 'gemma-3-1b' };
    expect(combine([rules, { name: 'gemma-3-1b', fields: null }], src, null)).toMatchObject({ mood: -1, tagger: 'rules' });
  });
  it('lets the tapped mood win', () => {
    expect(combine([rules], FIELD_SOURCE, 5).mood).toBe(2);
    expect(combine([rules], FIELD_SOURCE, 1).mood).toBe(-2);
  });
  it('gives neutral tags when nothing answered', () => {
    expect(combine([], FIELD_SOURCE, null)).toEqual({ mood: 0, energy: 0, emotions: [], triggers: [], people: [], tagger: 'none' });
  });
});
