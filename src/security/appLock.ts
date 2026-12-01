import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import type { LockDeps } from './lock';

// The lock's storage on the phone: Android's keystore via expo-secure-store. The
// fingerprint slot uses requireAuthentication, so Android itself (BiometricPrompt)
// must see a real fingerprint before it hands the key back; the app cannot skip it.
const BIO_OPTIONS: SecureStore.SecureStoreOptions = {
  requireAuthentication: true,
  authenticationPrompt: 'Unlock Cicada',
};

export const appLockDeps: LockDeps = {
  store: {
    get: (k) => SecureStore.getItemAsync(k),
    set: (k, v) => SecureStore.setItemAsync(k, v),
    del: (k) => SecureStore.deleteItemAsync(k),
  },
  bio: {
    available: () => {
      try {
        return SecureStore.canUseBiometricAuthentication();
      } catch {
        return false;
      }
    },
    get: (k) => SecureStore.getItemAsync(k, BIO_OPTIONS),
    set: (k, v) => SecureStore.setItemAsync(k, v, BIO_OPTIONS),
    del: (k) => SecureStore.deleteItemAsync(k, BIO_OPTIONS),
  },
  randomBytes: (n) => Crypto.getRandomBytes(n),
};
