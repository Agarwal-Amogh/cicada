import { describe, expect, it } from '@jest/globals';

import { plan } from '@/data/seed/plan';
import { EMOTIONS, EMOTION_WORDS, TRIGGERS, TRIGGER_WORDS, toEmotion, toTrigger } from './vocabulary';

describe('vocabulary', () => {
  it('has 32 emotions and 15 triggers', () => {
    expect(EMOTION_WORDS).toHaveLength(32);
    expect(TRIGGER_WORDS).toHaveLength(15);
  });

  it('covers every emotion and trigger the sample month uses', () => {
    for (const day of plan) {
      if (!day.entry) continue;
      for (const e of day.entry.emotions) expect(EMOTION_WORDS).toContain(e);
      for (const t of day.entry.triggers) expect(TRIGGER_WORDS).toContain(t);
    }
  });

  it('maps synonyms, case and spaces to the canonical word', () => {
    expect(toEmotion('Nervous')).toBe('anxious');
    expect(toEmotion(' tension ')).toBe('anxious');
    expect(toEmotion('anxious')).toBe('anxious');
    expect(toTrigger('Exams')).toBe('exam');
    expect(toTrigger('insta')).toBe('social media');
    expect(toEmotion('purple')).toBeNull();
    expect(toTrigger('purple')).toBeNull();
  });

  it('adds the 8 families from the emotion taxonomy, with their words as synonyms', () => {
    for (const w of ['jealous', 'scared', 'confident', 'ashamed', 'confused', 'surprised', 'hurt', 'nostalgic']) {
      expect(EMOTION_WORDS).toContain(w);
    }
    expect(toEmotion('envious')).toBe('jealous');
    expect(toEmotion('jalan')).toBe('jealous');
    expect(toEmotion('terrified')).toBe('scared');
    expect(toEmotion('embarrassed')).toBe('ashamed');
    expect(toEmotion('sharminda')).toBe('ashamed');
    expect(toEmotion('heartbroken')).toBe('hurt');
    expect(toEmotion('bura laga')).toBe('hurt');
    expect(toEmotion('homesick')).toBe('lonely');
    expect(toEmotion('resentful')).toBe('angry');
    expect(toEmotion('serene')).toBe('calm');
    expect(toEmotion('delighted')).toBe('happy');
    expect(toEmotion('determined')).toBe('motivated');
  });

  it('gives each synonym one emotion and one trigger at most', () => {
    const seen = new Map<string, string>();
    for (const e of EMOTIONS) for (const s of e.synonyms) {
      expect(seen.get(s) ?? e.word).toBe(e.word);
      seen.set(s, e.word);
    }
    const seenT = new Map<string, string>();
    for (const t of TRIGGERS) for (const s of t.synonyms) {
      expect(seenT.get(s) ?? t.word).toBe(t.word);
      seenT.set(s, t.word);
    }
  });

  it('keeps weights within -2..2', () => {
    for (const e of EMOTIONS) {
      expect(Math.abs(e.mood)).toBeLessThanOrEqual(2);
      expect(Math.abs(e.energy)).toBeLessThanOrEqual(2);
    }
  });
});
