// The key vault: seals the database key with something only the user has (a PIN
// or a recovery code), so the journal cannot be decrypted without them.
//
// How a seal works: scrypt turns the secret and a random salt into 64 bytes.
// The first 32 are XORed with the 32-byte database key (the "wrapped" key);
// the hash of the last 32 is a verifier, so a wrong PIN is caught at once
// instead of producing a wrong key. scrypt is deliberately slow and memory
// hungry, so guessing PINs against a copied file is expensive. Pure functions:
// randomness and cost are passed in, so everything here is tested on a laptop.
import { scrypt } from '@noble/hashes/scrypt';
import { sha256 } from '@noble/hashes/sha2';

export type Seal = {
  /** Format version, so a future change can still read old seals. */
  v: 1;
  /** scrypt cost (N); stored with the seal so it can be raised later. */
  n: number;
  salt: string;
  /** The database key XOR the first 32 derived bytes, hex. */
  wrapped: string;
  /** SHA-256 of the last 32 derived bytes, hex. */
  verifier: string;
};

/** Used when no calibration is given (tests, laptops). On phones the cost is calibrated, see calibrateCost. */
export const DEFAULT_COST = 2 ** 15;
/** The recovery code has ~99 random bits, so it needs no slow hashing to be safe from guessing. */
export const RECOVERY_COST = 2 ** 10;
const MIN_COST = 2 ** 11;
const MAX_COST = 2 ** 16;

/**
 * Picks the scrypt cost that takes about `targetMs` on this device. JavaScript engines differ a
 * lot (a phone's can be 30x slower than a laptop's), so a fixed cost is either weak or unusable.
 * Times one small run and scales up, to a power of two within sensible bounds.
 */
export function calibrateCost(clock: () => number, targetMs = 800): number {
  const probe = 2 ** 10;
  const start = clock();
  scrypt(enc('calibrate'), enc('cicada-calibration'), { N: probe, r: R, p: P, dkLen: KEY_BYTES * 2 });
  const ms = Math.max(1, clock() - start);
  const fits = probe * (targetMs / ms);
  const pow = 2 ** Math.floor(Math.log2(Math.max(fits, 1)));
  return Math.min(MAX_COST, Math.max(MIN_COST, pow));
}
const R = 8;
const P = 1;
const KEY_BYTES = 32;

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export function fromHex(h: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})*$/i.test(h)) throw new Error('not hex');
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Compares without stopping at the first difference, so timing reveals nothing. */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

const enc = (s: string) => new TextEncoder().encode(s);

function derive(secret: string, salt: Uint8Array, n: number): { mask: Uint8Array; check: Uint8Array } {
  const out = scrypt(enc(secret), salt, { N: n, r: R, p: P, dkLen: KEY_BYTES * 2 });
  return { mask: out.slice(0, KEY_BYTES), check: sha256(out.slice(KEY_BYTES)) };
}

/** Seals a 32-byte database key (hex) with a secret. */
export function seal(keyHex: string, secret: string, randomBytes: (n: number) => Uint8Array, n = DEFAULT_COST): Seal {
  const key = fromHex(keyHex);
  if (key.length !== KEY_BYTES) throw new Error('the database key must be 32 bytes');
  const salt = randomBytes(16);
  const { mask, check } = derive(secret, salt, n);
  const wrapped = key.map((b, i) => b ^ mask[i]);
  return { v: 1, n, salt: toHex(salt), wrapped: toHex(wrapped), verifier: toHex(check) };
}

/** The database key (hex) if the secret is right, else null. */
export function open(s: Seal, secret: string): string | null {
  if (s.v !== 1) return null;
  const { mask, check } = derive(secret, fromHex(s.salt), s.n);
  if (!sameBytes(check, fromHex(s.verifier))) return null;
  return toHex(fromHex(s.wrapped).map((b, i) => b ^ mask[i]));
}

/** Whether something read from storage is a well-formed seal. */
export function isSeal(x: unknown): x is Seal {
  const s = x as Seal;
  return (
    !!s &&
    s.v === 1 &&
    Number.isInteger(s.n) &&
    s.n >= 2 ** 10 &&
    /^[0-9a-f]{32}$/.test(s.salt) &&
    /^[0-9a-f]{64}$/.test(s.wrapped) &&
    /^[0-9a-f]{64}$/.test(s.verifier)
  );
}

// ---------- PIN and recovery code ----------

export const PIN_LENGTH = 6;

/** A PIN is exactly six digits, and not one anybody would guess first. */
export function pinProblem(pin: string): string | null {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) return `Use ${PIN_LENGTH} digits.`;
  if (/^(\d)\1+$/.test(pin)) return 'Avoid repeating one digit.';
  // Runs that wrap around count too ("890123", "109876").
  const up = '01234567890123456';
  const down = '98765432109876543';
  if (up.includes(pin) || down.includes(pin)) return 'Avoid a run like 123456.';
  return null;
}

/** No 0/O or 1/I/L, so a handwritten code reads back without mistakes. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** 20 characters (about 99 bits), shown in groups of four: K7QM-4RTZ-... */
export function newRecoveryCode(randomBytes: (n: number) => Uint8Array): string {
  const out: string[] = [];
  // Rejection sampling, so every character is equally likely.
  while (out.length < 20) {
    for (const b of randomBytes(32)) {
      if (b < 256 - (256 % ALPHABET.length) && out.length < 20) out.push(ALPHABET[b % ALPHABET.length]);
    }
  }
  return out.join('').match(/.{4}/g)!.join('-');
}

/** Reads a typed recovery code back: case, spaces and dashes don't matter. */
export function normaliseRecoveryCode(typed: string): string {
  const clean = typed.toUpperCase().replace(/[\s-]/g, '');
  return (clean.match(/.{1,4}/g) ?? []).join('-');
}
