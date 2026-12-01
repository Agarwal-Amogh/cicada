/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { randomBytes as nodeRandom } from 'crypto';

import {
  changePin,
  DB_KEY_NAME,
  disableLock,
  enableLock,
  eraseLock,
  type LockDeps,
  newRecovery,
  readLock,
  setAutoLock,
  setBiometric,
  unlockWithBiometric,
  unlockWithPin,
  unlockWithRecovery,
  waitAfter,
} from './lock';
import { calibrateCost, open, seal, toHex } from './vault';

const random = (n: number) => new Uint8Array(nodeRandom(n));

function fakeDeps(bioAvailable = true) {
  const store = new Map<string, string>();
  const bio = new Map<string, string>();
  const deps: LockDeps = {
    store: { get: async (k) => store.get(k) ?? null, set: async (k, v) => void store.set(k, v), del: async (k) => void store.delete(k) },
    bio: { available: () => bioAvailable, get: async (k) => bio.get(k) ?? null, set: async (k, v) => void bio.set(k, v), del: async (k) => void bio.delete(k) },
    randomBytes: random,
    cost: 2 ** 10,
  };
  return { deps, store, bio };
}
const KEY = toHex(random(32));
const NOW = 1_000_000;

async function locked(bioAvailable = true) {
  const f = fakeDeps(bioAvailable);
  f.store.set(DB_KEY_NAME, KEY);
  const code = await enableLock(f.deps, KEY, '482916', true);
  return { ...f, code };
}

describe('turning the lock on', () => {
  it('removes the plain key and keeps only seals', async () => {
    const { store, code } = await locked();
    expect(store.has(DB_KEY_NAME)).toBe(false);
    const saved = [...store.values()].join(' ');
    expect(saved).not.toContain(KEY);
    expect(saved).not.toContain('482916');
    expect(saved).not.toContain(code);
  });
  it('refuses a weak PIN and changes nothing', async () => {
    const { deps, store } = fakeDeps();
    store.set(DB_KEY_NAME, KEY);
    await expect(enableLock(deps, KEY, '123456', true)).rejects.toThrow('run');
    expect(store.get(DB_KEY_NAME)).toBe(KEY);
    expect(await readLock(deps)).toBeNull();
  });
  it('only uses the fingerprint when the phone has one', async () => {
    const { deps, bio } = await locked(false);
    expect((await readLock(deps))!.biometric).toBe(false);
    expect(bio.size).toBe(0);
  });
});

describe('unlocking', () => {
  it('opens with the PIN, the recovery code (any spacing or case) or the fingerprint', async () => {
    const { deps, code } = await locked();
    expect(await unlockWithPin(deps, '482916', NOW)).toEqual({ ok: true, key: KEY });
    expect(await unlockWithRecovery(deps, code.toLowerCase().replace(/-/g, ' '), NOW)).toEqual({ ok: true, key: KEY });
    expect(await unlockWithBiometric(deps)).toBe(KEY);
  });
  it('makes you wait after five wrong tries, longer each time', async () => {
    const { deps } = await locked();
    for (let i = 0; i < 4; i++) expect(await unlockWithPin(deps, '000001', NOW)).toEqual({ ok: false, reason: 'wrong', waitMs: 0 });
    expect(await unlockWithPin(deps, '000001', NOW)).toEqual({ ok: false, reason: 'wrong', waitMs: 30_000 });
    // While waiting, even the right PIN is not checked.
    expect(await unlockWithPin(deps, '482916', NOW + 1000)).toEqual({ ok: false, reason: 'wait', waitMs: 29_000 });
    expect(await unlockWithPin(deps, '000001', NOW + 30_000)).toEqual({ ok: false, reason: 'wrong', waitMs: 60_000 });
    // The right PIN after the wait opens it and clears the count.
    expect(await unlockWithPin(deps, '482916', NOW + 90_000)).toEqual({ ok: true, key: KEY });
    expect((await readLock(deps))!.failed).toBe(0);
  });
  it('caps the wait at 15 minutes', () => {
    expect(waitAfter(4)).toBe(0);
    expect(waitAfter(5)).toBe(30_000);
    expect(waitAfter(30)).toBe(15 * 60_000);
  });
  it('counts wrong recovery codes too', async () => {
    const { deps } = await locked();
    expect(await unlockWithRecovery(deps, 'AAAA-AAAA-AAAA-AAAA-AAAA', NOW)).toMatchObject({ ok: false, reason: 'wrong' });
    expect((await readLock(deps))!.failed).toBe(1);
  });
  it('falls back to the PIN when the fingerprint key is gone (new fingerprint enrolled)', async () => {
    const { deps, bio } = await locked();
    bio.clear();
    expect(await unlockWithBiometric(deps)).toBeNull();
    expect(await unlockWithPin(deps, '482916', NOW)).toEqual({ ok: true, key: KEY });
  });
  it('treats tampered settings as no lock data, never as a way in', async () => {
    const { deps, store } = await locked();
    store.set('cicada-lock', '{"v":1,"pin":"x"}');
    expect(await readLock(deps)).toBeNull();
    await expect(unlockWithPin(deps, '482916', NOW)).rejects.toThrow('not set up');
  });
});

describe('changing the lock', () => {
  it('changes the PIN', async () => {
    const { deps } = await locked();
    await changePin(deps, KEY, '730518');
    expect(await unlockWithPin(deps, '482916', NOW)).toMatchObject({ ok: false });
    expect(await unlockWithPin(deps, '730518', NOW)).toEqual({ ok: true, key: KEY });
  });
  it('makes a new recovery code and retires the old one', async () => {
    const { deps, code } = await locked();
    const fresh = await newRecovery(deps, KEY);
    expect(fresh).not.toBe(code);
    expect(await unlockWithRecovery(deps, code, NOW)).toMatchObject({ ok: false });
    expect(await unlockWithRecovery(deps, fresh, NOW)).toEqual({ ok: true, key: KEY });
  });
  it('turns the fingerprint off and on, and sets the auto-lock', async () => {
    const { deps, bio } = await locked();
    await setBiometric(deps, KEY, false);
    expect(bio.size).toBe(0);
    expect(await unlockWithBiometric(deps)).toBeNull();
    await setBiometric(deps, KEY, true);
    expect(await unlockWithBiometric(deps)).toBe(KEY);
    await setAutoLock(deps, 60);
    expect((await readLock(deps))!.autoLockSec).toBe(60);
  });
  it('turning the lock off puts the plain key back before removing the seals', async () => {
    const { deps, store, bio } = await locked();
    await disableLock(deps, KEY);
    expect(store.get(DB_KEY_NAME)).toBe(KEY);
    expect(await readLock(deps)).toBeNull();
    expect(bio.size).toBe(0);
  });
  it('erasing forgets the lock', async () => {
    const { deps, bio } = await locked();
    await eraseLock(deps);
    expect(await readLock(deps)).toBeNull();
    expect(bio.size).toBe(0);
  });
});

describe('the keystore pepper', () => {
  it('is needed to open the PIN seal: the PIN alone (a copied file) opens nothing', async () => {
    const { deps, store } = await locked();
    const config = JSON.parse(store.get('cicada-lock')!);
    expect(config.peppered).toBe(true);
    expect(open(config.pin, '482916')).toBeNull();
    expect(open(config.pin, `482916:${store.get('cicada-lock-pepper')}`)).toBe(KEY);
    expect(await unlockWithPin(deps, '482916', NOW)).toEqual({ ok: true, key: KEY });
  });
  it('upgrades a seal from before the pepper on the next right PIN', async () => {
    const { deps, store } = fakeDeps();
    const old = { v: 1, pin: seal(KEY, '482916', random, 2 ** 10), recovery: seal(KEY, 'AAAA-BBBB-CCCC-DDDD-EEEE', random, 2 ** 10), biometric: false, autoLockSec: 0, failed: 0, lockedUntil: 0 };
    store.set('cicada-lock', JSON.stringify(old));
    expect(await unlockWithPin(deps, '482916', NOW)).toEqual({ ok: true, key: KEY });
    expect((await readLock(deps))!.peppered).toBe(true);
    expect(await unlockWithPin(deps, '482916', NOW)).toEqual({ ok: true, key: KEY });
  });
  it('is removed when the lock is turned off or erased', async () => {
    const a = await locked();
    await disableLock(a.deps, KEY);
    expect(a.store.has('cicada-lock-pepper')).toBe(false);
    const b = await locked();
    await eraseLock(b.deps);
    expect(b.store.has('cicada-lock-pepper')).toBe(false);
  });
});

describe('calibrating the PIN cost to the device', () => {
  it('picks a power of two that fits about a second, within bounds', () => {
    // A clock that says the probe (N=1024) took 50 ms: about 16x fits in 800 ms.
    let t = 0;
    expect(calibrateCost(() => (t += 50), 800)).toBe(2 ** 14);
    // A very slow device still gets the minimum, a very fast one the maximum.
    expect(calibrateCost(() => (t += 5000), 800)).toBe(2 ** 11);
    expect(calibrateCost(() => (t += 1), 800)).toBe(2 ** 16);
  });
});
