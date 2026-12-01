import { describe, expect, it } from '@jest/globals';

import { feelings } from './feelings';
import { people } from './people';

// Bugs found by loading a real test week on the phone (1 Dec 2026).
describe('found on the phone', () => {
  it('"Finally said sorry to Camila" names Camila, not "Finally"', () => {
    // Camila was already known from Monday's entry, as on the phone.
    expect(people('Finally said sorry to Camila before bed, did it properly this time.', ['Camila'])).toEqual(['Camila']);
    expect(people('Finally said sorry before bed.', [])).toEqual([]);
  });
  it('a name at the start of a sentence counts when a person-verb follows ("Amog came over")', () => {
    expect(people('Amog came over in the evening. My best friend never fails.', [])).toEqual(['Amog']);
    expect(people('Amog saved the day', [])).toEqual(['Amog']);
  });
  it('still ignores capitalised things at the start of a sentence', () => {
    expect(people('Traffic made me late. Results came out today.', [])).toEqual([]);
  });
  it('a remembered word that is never a name does not spread ("finally" in a later entry)', () => {
    expect(people('the idea finally clicked around 3 am', ['Finally'])).toEqual([]);
  });
  it('"laugh till my stomach hurt" is neither the feeling hurt nor a health topic', () => {
    const f = feelings('He made me laugh till my stomach hurt. Happy for the first time in two days.', []);
    expect(f.emotions).not.toContain('hurt');
    expect(f.emotions).toContain('happy');
    expect(f.triggers).not.toContain('health');
  });
  it('"every muscle hurts" is the body; "what she said hurt" is still a feeling', () => {
    expect(feelings("Every muscle hurts and I don't care.", []).emotions).not.toContain('hurt');
    expect(feelings('That comment really hurt me.', []).emotions).toContain('hurt');
  });
  it('a stomach ache is still about health', () => {
    expect(feelings('Bad stomach pain all day, went to the doctor.', []).triggers).toContain('health');
  });
});
