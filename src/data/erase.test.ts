import { beforeEach, describe, expect, it, jest } from '@jest/globals';

// Fakes for the native modules, recording the order of security-relevant mockCalls.
const mockCalls: string[] = [];
let mockStoredKey: string | null = null;

jest.mock('expo-secure-store', () => ({
  getItemAsync: async () => mockStoredKey,
  setItemAsync: async (_k: string, v: string) => {
    mockCalls.push('setKey');
    mockStoredKey = v;
  },
  deleteItemAsync: async (k: string) => {
    mockCalls.push(`deleteKey:${k}`);
    mockStoredKey = null;
  },
}));
jest.mock('expo-crypto', () => ({ getRandomBytes: () => new Uint8Array(32).fill(7) }));
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => ({
    execAsync: async () => {},
    getFirstAsync: async () => ({ user_version: 99 }),
    withTransactionAsync: async (fn: () => Promise<void>) => fn(),
    closeAsync: async () => {
      mockCalls.push('close');
    },
  }),
  deleteDatabaseAsync: async (name: string) => {
    mockCalls.push(`deleteDb:${name}`);
  },
}));

// eslint-disable-next-line import/first
import { eraseAllData, openSqliteStore } from './sqliteStore';

describe('eraseAllData', () => {
  beforeEach(() => {
    mockCalls.length = 0;
    mockStoredKey = null;
  });

  it('closes the database, destroys its key and the lock first, then deletes the files', async () => {
    await openSqliteStore();
    mockCalls.length = 0;
    await eraseAllData();
    expect(mockCalls).toEqual(['close', 'deleteKey:cicada.db.key', 'deleteKey:cicada-lock', 'deleteDb:cicada.db']);
  });

  it('opens a fresh database with a new key afterwards', async () => {
    await openSqliteStore();
    await eraseAllData();
    mockCalls.length = 0;
    await openSqliteStore();
    expect(mockCalls).toContain('setKey');
  });

  it('still destroys the key and files when nothing was open', async () => {
    await eraseAllData();
    mockCalls.length = 0;
    await eraseAllData();
    expect(mockCalls).toEqual(['deleteKey:cicada.db.key', 'deleteKey:cicada-lock', 'deleteDb:cicada.db']);
  });
});
