import { useEffect, useState } from 'react';

import { SAMPLE_MIND_MAP, sampleDays, sampleTomorrow, sampleWhatIf } from './sample';
import type { DaysAnswer, MindMap, TomorrowAnswer, TomorrowAsk, WhatIfAnswer } from './types';

// The one place the Mind map screens get their data (vault Decision 0020).
// Today these return sample data from the Self Lab test build. To connect
// the real model, change only this file: the screens show breathing
// placeholder cards while `useMindMap` is null, and wait on the three questions.

// The last fitted model, kept so a screen that opens later shows it at once
// instead of flashing empty cards (founder, 2026-12-02). Refit in the
// background and update it; don't clear it while refitting.
let fitted: MindMap | null = SAMPLE_MIND_MAP;
const listeners = new Set<(m: MindMap) => void>();

/** Hand the screens a newly fitted model. */
export function setMindMap(m: MindMap) {
  fitted = m;
  listeners.forEach((l) => l(m));
}

/** The fitted model, or null only before the very first fit has finished. */
export function useMindMap(): MindMap | null {
  const [map, setMap] = useState<MindMap | null>(fitted);
  useEffect(() => {
    listeners.add(setMap);
    return () => {
      listeners.delete(setMap);
    };
  }, []);
  return map;
}

/** Plans for tomorrow that fit what you asked for. */
export async function designTomorrow(ask: TomorrowAsk): Promise<TomorrowAnswer> {
  return sampleTomorrow(ask);
}

/** The days that match a kind of day, and what they shared. */
export async function askDays(query: string): Promise<DaysAnswer> {
  return sampleDays(query);
}

/** The next three days if you sleep `sleep` hours tonight, against as usual. */
export async function whatIf(sleep: number): Promise<WhatIfAnswer> {
  return sampleWhatIf(sleep);
}
