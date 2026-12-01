import { describe, expect, it } from '@jest/globals';

import { isModelFileTrusted } from './integrity';

const HASH = 'ab'.repeat(32);
const file = (over: Partial<{ exists: boolean; digest: () => Promise<string> }> = {}) => ({
  exists: true,
  digest: async () => HASH,
  ...over,
});

describe('isModelFileTrusted', () => {
  it('accepts a file whose SHA-256 matches the pinned value (any case)', async () => {
    expect(await isModelFileTrusted(file(), HASH)).toBe(true);
    expect(await isModelFileTrusted(file(), HASH.toUpperCase())).toBe(true);
  });
  it('rejects a missing file without hashing it', async () => {
    let hashed = false;
    const f = file({ exists: false, digest: async () => { hashed = true; return HASH; } });
    expect(await isModelFileTrusted(f, HASH)).toBe(false);
    expect(hashed).toBe(false);
  });
  it('rejects a wrong hash', async () => {
    expect(await isModelFileTrusted(file({ digest: async () => 'cd'.repeat(32) }), HASH)).toBe(false);
  });
  it('rejects when no hash is pinned', async () => {
    expect(await isModelFileTrusted(file(), '')).toBe(false);
  });
  it('never throws when hashing fails', async () => {
    expect(await isModelFileTrusted(file({ digest: async () => { throw new Error('io'); } }), HASH)).toBe(false);
  });
});
