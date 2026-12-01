import { useEffect, useMemo, useState } from 'react';

import { useDays, useEntries } from '@/data/DataProvider';
import { addDays, dayKey } from '@/domain/dates';

import { type SelfLab, selfLab } from './selfLab';

type Fitted = { entries: unknown; signals: unknown; lab: SelfLab };
let cache: Fitted | null = null;
const fresh = (f: Fitted | null, entries: unknown, signals: unknown) => (f && f.entries === entries && f.signals === signals ? f.lab : null);

/**
 * The whole Self Lab for the current journal. Fitting takes a second or two on
 * a phone, so it runs just after the screen has drawn, and is cached until the
 * journal changes. Null while it works.
 */
export function useSelfLab(): SelfLab | null {
  const entries = useEntries();
  const today = useMemo(() => dayKey(new Date()), []);
  const signals = useDays(addDays(today, -365), today);
  const [fitted, setFitted] = useState<Fitted | null>(cache);

  useEffect(() => {
    if (!entries || !signals || fresh(cache, entries, signals)) return;
    // A short wait lets the loading state paint before the JS thread is busy.
    const t = setTimeout(() => {
      cache = { entries, signals, lab: selfLab(entries, signals) };
      setFitted(cache);
    }, 60);
    return () => clearTimeout(t);
  }, [entries, signals]);

  return fresh(cache, entries, signals) ?? fresh(fitted, entries, signals);
}
