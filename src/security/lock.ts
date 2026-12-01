// Cicada's own lock (separate from the phone's). When it is on, the database key
// is no longer kept in the clear: it is sealed with the user's PIN and with a
// one-time recovery code (vault.ts), and, if they choose, kept behind their
// fingerprint in Android's keystore. Without one of those, the journal cannot be
// decrypted. Lock settings live in the keystore too, since the database itself
// can't be read until the lock is open.
//
// Storage is passed in (the app uses expo-secure-store), so the whole flow is
// tested on a laptop with an in-memory fake.
import { calibrateCost, isSeal, newRecoveryCode, normaliseRecoveryCode, open, pinProblem, RECOVERY_COST, type Seal, seal, toHex } from './vault';

export type Storage = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
};
/** Keystore entries that need the fingerprint to read (Android BiometricPrompt). */
export type BiometricStorage = Storage & { available(): boolean };

export type LockDeps = {
  store: Storage;
  bio: BiometricStorage;
  randomBytes: (n: number) => Uint8Array;
  /** scrypt cost for the PIN seal; when missing, it is calibrated to about a second on this device. */
  cost?: number;
  /** For calibration (Date.now in the app). */
  clock?: () => number;
};

export type LockConfig = {
  v: 1;
  pin: Seal;
  recovery: Seal;
  biometric: boolean;
  /** Seconds in the background before the journal locks again; 0 = straight away. */
  autoLockSec: number;
  /** Wrong PINs or codes in a row, and when the next try is allowed (ms since epoch). */
  failed: number;
  lockedUntil: number;
  /**
   * The PIN seal also uses a random "pepper" kept in Android's keystore (hardware-backed on
   * most phones, and never part of the app's files). Copying the app's data is then useless
   * for guessing PINs: that needs the phone itself, where the waits apply. Missing on seals
   * made before the pepper existed; those are upgraded on the next successful unlock.
   */
  peppered?: boolean;
};

/** Where the plain database key lives while the lock is off (shared with sqliteStore). */
export const DB_KEY_NAME = 'cicada.db.key';
const CONFIG = 'cicada-lock';
const BIO_KEY = 'cicada-db-key-bio';
const PEPPER = 'cicada-lock-pepper';

const pinSecret = (pin: string, pepper: string | null) => (pepper ? `${pin}:${pepper}` : pin);
const pinCost = (deps: LockDeps) => deps.cost ?? calibrateCost(deps.clock ?? Date.now);

async function getPepper(deps: LockDeps): Promise<string> {
  const existing = await deps.store.get(PEPPER);
  if (existing && /^[0-9a-f]{64}$/.test(existing)) return existing;
  const fresh = toHex(deps.randomBytes(32));
  await deps.store.set(PEPPER, fresh);
  return fresh;
}

export const AUTO_LOCK_CHOICES = [0, 60, 300] as const;
/** Free tries before waits start, the first wait, and the longest wait. */
const FREE_TRIES = 5;
const FIRST_WAIT_MS = 30_000;
const MAX_WAIT_MS = 15 * 60_000;

/** How long to wait after this many wrong tries in a row: none for the first five, then 30 s doubling to 15 min. */
export function waitAfter(failed: number): number {
  if (failed < FREE_TRIES) return 0;
  return Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** (failed - FREE_TRIES));
}

function isConfig(x: unknown): x is LockConfig {
  const c = x as LockConfig;
  return (
    !!c &&
    c.v === 1 &&
    isSeal(c.pin) &&
    isSeal(c.recovery) &&
    typeof c.biometric === 'boolean' &&
    Number.isInteger(c.autoLockSec) &&
    Number.isInteger(c.failed) &&
    typeof c.lockedUntil === 'number' &&
    (c.peppered === undefined || typeof c.peppered === 'boolean')
  );
}

export async function readLock(deps: LockDeps): Promise<LockConfig | null> {
  const raw = await deps.store.get(CONFIG);
  if (!raw) return null;
  try {
    const c: unknown = JSON.parse(raw);
    return isConfig(c) ? c : null;
  } catch {
    return null;
  }
}

const save = (deps: LockDeps, c: LockConfig) => deps.store.set(CONFIG, JSON.stringify(c));

/**
 * Turns the lock on: seals the key with the PIN and a new recovery code, optionally
 * keeps it behind the fingerprint, and only then removes the plain key. Returns the
 * recovery code, which is shown once and never stored.
 */
export async function enableLock(deps: LockDeps, keyHex: string, pin: string, biometric: boolean): Promise<string> {
  const problem = pinProblem(pin);
  if (problem) throw new Error(problem);
  const code = newRecoveryCode(deps.randomBytes);
  const pepper = await getPepper(deps);
  const config: LockConfig = {
    v: 1,
    pin: seal(keyHex, pinSecret(pin, pepper), deps.randomBytes, pinCost(deps)),
    recovery: seal(keyHex, code, deps.randomBytes, Math.min(deps.cost ?? RECOVERY_COST, RECOVERY_COST)),
    biometric: biometric && deps.bio.available(),
    autoLockSec: 0,
    failed: 0,
    lockedUntil: 0,
    peppered: true,
  };
  // Check both seals open before the plain key is removed: a mistake here must never lock the journal for good.
  if (open(config.pin, pinSecret(pin, pepper)) !== keyHex || open(config.recovery, code) !== keyHex) throw new Error('could not seal the key');
  await save(deps, config);
  if (config.biometric) await deps.bio.set(BIO_KEY, keyHex);
  await deps.store.del(DB_KEY_NAME);
  return code;
}

export type TryResult = { ok: true; key: string } | { ok: false; reason: 'wrong'; waitMs: number } | { ok: false; reason: 'wait'; waitMs: number };

async function tryWith(deps: LockDeps, now: number, attempt: (c: LockConfig) => string | null): Promise<TryResult> {
  const c = await readLock(deps);
  if (!c) throw new Error('the lock is not set up');
  if (now < c.lockedUntil) return { ok: false, reason: 'wait', waitMs: c.lockedUntil - now };
  const key = attempt(c);
  if (key) {
    await save(deps, { ...c, failed: 0, lockedUntil: 0 });
    return { ok: true, key };
  }
  const failed = c.failed + 1;
  const waitMs = waitAfter(failed);
  await save(deps, { ...c, failed, lockedUntil: waitMs ? now + waitMs : 0 });
  return { ok: false, reason: 'wrong', waitMs };
}

export async function unlockWithPin(deps: LockDeps, pin: string, now: number): Promise<TryResult> {
  const pepper = await deps.store.get(PEPPER);
  const c = await readLock(deps);
  const r = await tryWith(deps, now, (cfg) => open(cfg.pin, pinSecret(pin, cfg.peppered ? pepper : null)));
  // A seal from before the pepper existed: re-seal it the new way, now that the PIN is known to be right.
  if (r.ok && c && !c.peppered) {
    const fresh = await getPepper(deps);
    const latest = (await readLock(deps)) ?? c;
    await save(deps, { ...latest, pin: seal(r.key, pinSecret(pin, fresh), deps.randomBytes, pinCost(deps)), peppered: true });
  }
  return r;
}

export const unlockWithRecovery = (deps: LockDeps, code: string, now: number) =>
  tryWith(deps, now, (c) => open(c.recovery, normaliseRecoveryCode(code)));

/** The key from behind the fingerprint, or null (cancelled, no fingerprint, or keys reset by a new enrolment). */
export async function unlockWithBiometric(deps: LockDeps): Promise<string | null> {
  const c = await readLock(deps);
  if (!c?.biometric) return null;
  try {
    const key = await deps.bio.get(BIO_KEY);
    return key && /^[0-9a-f]{64}$/.test(key) ? key : null;
  } catch {
    return null;
  }
}

/** New PIN, from an open journal (the key is known). */
export async function changePin(deps: LockDeps, keyHex: string, newPin: string): Promise<void> {
  const problem = pinProblem(newPin);
  if (problem) throw new Error(problem);
  const c = await readLock(deps);
  if (!c) throw new Error('the lock is not set up');
  const pepper = await getPepper(deps);
  await save(deps, { ...c, pin: seal(keyHex, pinSecret(newPin, pepper), deps.randomBytes, pinCost(deps)), peppered: true, failed: 0, lockedUntil: 0 });
}

/** A new recovery code (the old one stops working). Returns it to show once. */
export async function newRecovery(deps: LockDeps, keyHex: string): Promise<string> {
  const c = await readLock(deps);
  if (!c) throw new Error('the lock is not set up');
  const code = newRecoveryCode(deps.randomBytes);
  await save(deps, { ...c, recovery: seal(keyHex, code, deps.randomBytes, Math.min(deps.cost ?? RECOVERY_COST, RECOVERY_COST)) });
  return code;
}

export async function setBiometric(deps: LockDeps, keyHex: string, on: boolean): Promise<void> {
  const c = await readLock(deps);
  if (!c) throw new Error('the lock is not set up');
  if (on && deps.bio.available()) await deps.bio.set(BIO_KEY, keyHex);
  else await deps.bio.del(BIO_KEY).catch(() => {});
  await save(deps, { ...c, biometric: on && deps.bio.available() });
}

export async function setAutoLock(deps: LockDeps, seconds: number): Promise<void> {
  const c = await readLock(deps);
  if (!c) throw new Error('the lock is not set up');
  await save(deps, { ...c, autoLockSec: Math.max(0, Math.round(seconds)) });
}

/** Turns the lock off: the plain key goes back first, then the seals are removed. */
export async function disableLock(deps: LockDeps, keyHex: string): Promise<void> {
  await deps.store.set(DB_KEY_NAME, keyHex);
  await deps.bio.del(BIO_KEY).catch(() => {});
  await deps.store.del(CONFIG);
  await deps.store.del(PEPPER);
}

/** Used by "erase everything": forgets the lock along with the journal. */
export async function eraseLock(deps: LockDeps): Promise<void> {
  await deps.bio.del(BIO_KEY).catch(() => {});
  await deps.store.del(CONFIG);
  await deps.store.del(PEPPER);
}
