import { beforeEach, describe, expect, it, jest } from '@jest/globals';

// Secure storage as a map, so the lock's settings and the plain key are separate entries.
const mockSecure = new Map<string, string>();
const mockExec: string[] = [];
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockSecure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockSecure.set(k, v),
  deleteItemAsync: async (k: string) => void mockSecure.delete(k),
}));
jest.mock('expo-crypto', () => ({ getRandomBytes: () => new Uint8Array(32).fill(9) }));
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => ({
    execAsync: async (sql: string) => void mockExec.push(sql),
    getFirstAsync: async () => ({ user_version: 99 }),
    withTransactionAsync: async (fn: () => Promise<void>) => fn(),
    closeAsync: async () => {},
  }),
  deleteDatabaseAsync: async () => {},
}));

// eslint-disable-next-line import/first
import { closeSqliteStore, currentDatabaseKey, openSqliteStore } from './sqliteStore';

const KEY = 'ab'.repeat(32);

describe('opening the database with the lock on', () => {
  beforeEach(async () => {
    await closeSqliteStore();
    mockSecure.clear();
    mockExec.length = 0;
  });

  it('never makes a new key while the lock is on (that would lose the journal)', async () => {
    mockSecure.set('cicada-lock', '{"v":1}');
    await expect(openSqliteStore()).rejects.toThrow('locked');
    expect(mockSecure.has('cicada.db.key')).toBe(false);
  });
  it('opens with the key the lock screen unlocked, and keeps it in memory only while open', async () => {
    mockSecure.set('cicada-lock', '{"v":1}');
    await openSqliteStore(KEY);
    expect(mockExec[0]).toBe(`PRAGMA key = '${KEY}'`);
    expect(currentDatabaseKey()).toBe(KEY);
    await closeSqliteStore();
    expect(currentDatabaseKey()).toBeNull();
  });
  it('refuses anything that is not a 64-character hex key, before it reaches SQL', async () => {
    await expect(openSqliteStore("x'; DROP TABLE entries; --")).rejects.toThrow('bad database key');
    expect(mockExec).toEqual([]);
  });
  it('still makes a key on a fresh phone without a lock', async () => {
    await openSqliteStore();
    expect(mockSecure.get('cicada.db.key')).toBe('09'.repeat(32));
  });
});
