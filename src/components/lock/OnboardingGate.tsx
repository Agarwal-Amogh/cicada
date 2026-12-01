import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useData } from '@/data/DataProvider';

const ONBOARDED_KEY = 'onboarded';

// Sends a first-time user to onboarding once the journal is open. Someone who
// already has their own entries (from before onboarding existed) is marked as
// onboarded instead, so it never interrupts an existing journal.
export function OnboardingGate() {
  const { store, lock } = useData();
  const checked = useRef(false);

  useEffect(() => {
    if (!store || lock !== 'open' || checked.current) return;
    checked.current = true;
    (async () => {
      if (await store.getMeta(ONBOARDED_KEY)) return;
      const own = (await store.listEntries()).some((e) => e.source === 'user');
      if (own) await store.setMeta(ONBOARDED_KEY, '1');
      // After the first frame, so the router is mounted.
      else setTimeout(() => router.replace('/onboarding'), 0);
    })().catch(() => {});
  }, [store, lock]);

  return null;
}
