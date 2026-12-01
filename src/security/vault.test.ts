import { describe, expect, it } from '@jest/globals';
import { randomBytes as nodeRandom } from 'crypto';

import { isSeal, newRecoveryCode, normaliseRecoveryCode, open, pinProblem, seal, toHex } from './vault';

/// <reference types="node" />
const random = (n: number) => new Uint8Array(nodeRandom(n));
const KEY = toHex(random(32));
const CHEAP = 2 ** 10; // fast for tests; the app uses DEFAULT_COST

describe('seal and open', () => {
  const s = seal(KEY, '482916', random, CHEAP);

  it('gives the key back with the right PIN, nothing with a wrong one', () => {
    expect(open(s, '482916')).toBe(KEY);
    expect(open(s, '482917')).toBeNull();
    expect(open(s, '')).toBeNull();
  });
  it('never stores the key or the PIN in the clear', () => {
    const stored = JSON.stringify(s);
    expect(stored).not.toContain(KEY);
    expect(stored).not.toContain('482916');
    expect(isSeal(s)).toBe(true);
  });
  it('uses a fresh salt each time, so the same PIN seals differently', () => {
    const again = seal(KEY, '482916', random, CHEAP);
    expect(again.salt).not.toBe(s.salt);
    expect(again.wrapped).not.toBe(s.wrapped);
    expect(open(again, '482916')).toBe(KEY);
  });
  it('detects a tampered seal instead of returning a wrong key', () => {
    const flipped = { ...s, wrapped: s.wrapped.replace(/^./, (c) => (c === '0' ? '1' : '0')) };
    expect(open(flipped, '482916')).not.toBe(KEY);
    expect(open({ ...s, verifier: '0'.repeat(64) }, '482916')).toBeNull();
  });
  it('rejects malformed storage', () => {
    expect(isSeal({ ...s, salt: 'xyz' })).toBe(false);
    expect(isSeal({ ...s, n: 2 })).toBe(false);
    expect(isSeal(null)).toBe(false);
  });
  it('refuses a key that is not 32 bytes', () => {
    expect(() => seal('abcd', '482916', random, CHEAP)).toThrow('32 bytes');
  });
});

describe('PIN rules', () => {
  it('accepts six digits that are not obvious', () => {
    expect(pinProblem('482916')).toBeNull();
  });
  it('refuses the wrong length, letters, repeats and runs', () => {
    expect(pinProblem('1234')).toMatch(/6 digits/);
    expect(pinProblem('12a456')).toMatch(/6 digits/);
    expect(pinProblem('000000')).toMatch(/repeating/);
    expect(pinProblem('123456')).toMatch(/run/);
    expect(pinProblem('654321')).toMatch(/run/);
    expect(pinProblem('890123')).toMatch(/run/);
  });
});

describe('recovery code', () => {
  it('is 20 characters in groups of four, without lookalike characters', () => {
    const code = newRecoveryCode(random);
    expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/);
    expect(code).not.toMatch(/[01OIL]/);
  });
  it('is different every time', () => {
    expect(newRecoveryCode(random)).not.toBe(newRecoveryCode(random));
  });
  it('reads back however it is typed', () => {
    expect(normaliseRecoveryCode(' k7qm 4rtz-abcd efgh-2345 ')).toBe('K7QM-4RTZ-ABCD-EFGH-2345');
  });
  it('opens a seal made with it', () => {
    const code = newRecoveryCode(random);
    const s = seal(KEY, code, random, CHEAP);
    expect(open(s, normaliseRecoveryCode(code.toLowerCase().replace(/-/g, ' ')))).toBe(KEY);
  });
});
