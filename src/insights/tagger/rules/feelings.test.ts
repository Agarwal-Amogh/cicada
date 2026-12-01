import { describe, expect, it } from '@jest/globals';

import { explain, feelings, roundAway } from './feelings';

describe('feelings', () => {
  it('finds emotions and triggers', () => {
    const f = feelings('Two deadlines on Friday and I am so anxious.');
    expect(f.emotions).toEqual(['anxious']);
    expect(f.triggers).toEqual(['deadline']);
    expect(f.mood).toBe(-2); // -1 × 1.5 → -1.5 → -2
  });

  it('handles Hinglish', () => {
    const f = feelings('aaj bohot thak gaya, exam ki tension hai');
    expect(f.emotions.sort()).toEqual(['anxious', 'exhausted']);
    expect(f.triggers).toEqual(['exam']);
    expect(f.energy).toBeLessThan(0);
  });

  it('negation before cancels and flips mood (English)', () => {
    const f = feelings('I was not happy today');
    expect(f.emotions).toEqual([]);
    expect(f.mood).toBe(-1); // 1.5 × -0.5 = -0.75 → -1
  });

  it('Hinglish negation after cancels (Review Focus 3)', () => {
    expect(feelings('khush nahi hoon').emotions).toEqual([]);
    expect(feelings('tension nahi hai, sab theek').emotions).not.toContain('anxious');
  });

  it('does not treat "pata nahi kyun" / "na jaane kyun" ("don\'t know why") as negating the feeling', () => {
    const a = feelings('pata nahi kyun sad hoon');
    expect(a.emotions).toEqual(['sad']);
    expect(a.mood).toBeLessThan(0);
    const b = feelings('na jaane kyun sad hoon');
    expect(b.emotions).toEqual(['sad']);
    expect(b.mood).toBeLessThan(0);
  });

  it('does not treat the question tag "na" as negation ("khush hoon na")', () => {
    const a = feelings('bahut khush hoon na');
    expect(a.emotions).toEqual(['happy']);
    expect(a.mood).toBeGreaterThan(0);
    expect(feelings('tension hai na').emotions).toEqual(['anxious']);
  });

  it("leaves out other people's feelings (they are not the writer's)", () => {
    expect(feelings('Arjun was angry at me', ['arjun']).emotions).toEqual([]);
    expect(feelings('She was so happy for me, I felt proud').emotions).toEqual(['proud']);
    expect(feelings('Mum is worried about my exams').emotions).toEqual([]);
    expect(feelings('Mum is worried about my exams').triggers).toContain('exam');
    expect(feelings('uski mummy bahut pareshan thi').emotions).toEqual([]);
    expect(feelings('Arjun ne gussa kiya aur mujhe bura laga', ['arjun']).emotions).toEqual(['hurt']);
  });

  it("still counts the writer's feelings next to a name they mention", () => {
    expect(feelings('Lunch with Meera, felt calm.', ['meera']).emotions).toEqual(['calm']);
    expect(feelings('I was angry at Arjun', ['arjun']).emotions).toEqual(['angry']);
    expect(feelings('Arjun left early. I felt lonely', ['arjun']).emotions).toEqual(['lonely']);
  });

  it('stops negation at the end of a sentence or clause', () => {
    const f = feelings('aaj bilkul bhi stressed nahi hun, exam kal hai');
    expect(f.emotions).not.toContain('stressed');
    expect(f.triggers).toEqual(['exam']);
    expect(feelings('Not lonely. Happy today').emotions).toEqual(['happy']);
  });

  it("doesn't count a trigger that is over or brushed aside", () => {
    expect(feelings('Happy and calm despite the exams.').triggers).toEqual([]);
    expect(feelings('Exams finally done! Relieved.').triggers).toEqual([]);
    expect(feelings('exams khatam, ab chill').triggers).toEqual([]);
    expect(feelings('Finished the OS assignment early. Relaxed.').triggers).toEqual([]);
    expect(feelings('Deadline is over, finally').triggers).toEqual([]);
  });

  it('still counts a trigger that is coming up or weighing on the writer', () => {
    expect(feelings('Midsem tomorrow. Bahut tension hai').triggers).toEqual(['exam']);
    expect(feelings('Last exam tomorrow, endsem paper').triggers).toEqual(['exam']);
    expect(feelings('Up till 3 scrolling after the exam. Drained').triggers).toContain('exam');
    expect(feelings('Two deadlines on Friday and I am so anxious').triggers).toEqual(['deadline']);
  });

  it('drops negated triggers', () => {
    expect(feelings('no deadline today, felt light').triggers).toEqual([]);
  });

  it('is neutral when nothing matches', () => {
    expect(feelings('Went to the market.')).toEqual({ mood: 0, energy: 0, emotions: [], triggers: [] });
  });

  it('caps lists at 5 and dedupes', () => {
    const f = feelings('sad sad upset angry tired bored lonely guilty anxious');
    expect(f.emotions.length).toBeLessThanOrEqual(5);
    expect(new Set(f.emotions).size).toBe(f.emotions.length);
    expect(f.mood).toBe(-2);
  });
});

describe('explain', () => {
  it('says which words led to each emotion and trigger', () => {
    expect(explain('Exam kal hai bahut tension. Studied with Kabir till 2', ['kabir'])).toEqual({
      emotions: [{ tag: 'anxious', words: 'tension' }],
      triggers: [{ tag: 'exam', words: 'exam' }, { tag: 'late night', words: 'till 2' }],
    });
  });
  it('leaves out negated and other people\'s feelings, like the tags do', () => {
    expect(explain('not happy. Arjun was angry', ['arjun'])).toEqual({ emotions: [], triggers: [] });
  });
});

describe('roundAway', () => {
  it('rounds halves away from zero', () => {
    expect(roundAway(0.5)).toBe(1);
    expect(roundAway(-0.5)).toBe(-1);
    expect(roundAway(0.4)).toBe(0);
    expect(Object.is(roundAway(-0.2), -0)).toBe(false);
  });
});
