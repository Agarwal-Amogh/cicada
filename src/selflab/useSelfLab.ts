import { useMemo } from 'react';

import { useDays, useEntries } from '@/data/DataProvider';
import { addDays, dayKey } from '@/domain/dates';

import { selfLab } from './selfLab';

/** The whole Self Lab for the current journal, recomputed when the journal changes. Null while loading. */
export function useSelfLab() {
  const entries = useEntries();
  const today = useMemo(() => dayKey(new Date()), []);
  const signals = useDays(addDays(today, -365), today);
  return useMemo(() => (entries && signals ? selfLab(entries, signals) : null), [entries, signals]);
}
