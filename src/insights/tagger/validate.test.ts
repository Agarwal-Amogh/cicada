import { describe, expect, it } from '@jest/globals';

import { validateFields } from './validate';

const text = 'Lunch with Meera, then exam stress.';

describe('validateFields', () => {
  it('rejects non-objects', () => {
    for (const raw of [null, undefined, 'hi', 42, []]) expect(validateFields(raw, text)).toBeNull();
  });
  it('clamps and rounds mood and energy, ignores non-numbers', () => {
    expect(validateFields({ mood: 7, energy: -0.6 }, text)).toEqual({ mood: 2, energy: -1 });
    expect(validateFields({ mood: 'bad', energy: NaN }, text)).toEqual({});
  });
  it('maps synonyms, drops unknown words, dedupes and caps lists', () => {
    expect(validateFields({ emotions: ['Nervous', 'anxious', 'purple', 3] }, text)).toEqual({ emotions: ['anxious'] });
    expect(validateFields({ triggers: ['exams', 'aliens'] }, text)).toEqual({ triggers: ['exam'] });
    const many = ['happy', 'sad', 'calm', 'angry', 'bored', 'tired', 'proud'];
    expect(validateFields({ emotions: many }, text)!.emotions).toHaveLength(5);
  });
  it('keeps only people whose names appear in the text (no invented names)', () => {
    expect(validateFields({ people: ['Meera', 'Kabir', 'meera'] }, text)).toEqual({ people: ['Meera'] });
  });
  it('accepts a relation when any of its words is in the text', () => {
    expect(validateFields({ people: ['Mum', 'mummy', 'Dad'] }, 'Mummy called twice')).toEqual({ people: ['Mum'] });
  });
});
