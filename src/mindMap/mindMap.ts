import { useEffect, useState } from 'react';

import { useData } from '@/data/DataProvider';
import { track } from '@/observability/telemetry';
import { type SelfLab, timeMachine, useSelfLab } from '@/selflab';

import { daysFrom, tomorrowFrom, toMindMap, whatIfFrom } from './fromLab';
import type { DaysAnswer, MindMap, TomorrowAnswer, TomorrowAsk, WhatIfAnswer } from './types';

// The one place the Mind map screens get their data (vault Decision 0020).
// The Self Lab engine fits the journal on the phone (`useSelfLab`), and
// `fromLab.ts` rewords its output into the shapes the screens read.

/** The last Mind map, kept in the encrypted store so the section opens on it at once. Erased with the journal. */
const LAST = 'selflab.mindmap';

// The last fitted model, kept so a screen that opens later shows it at once
// instead of flashing empty cards (founder, 2026-12-02). Refit in the
// background and update it; don't clear it while refitting.
let fitted: MindMap | null = null;
let lab: SelfLab | null = null;
let shownVersion: string | null = null;
const listeners = new Set<(m: MindMap) => void>();

/** Hand the screens a newly fitted model. */
export function setMindMap(m: MindMap) {
  fitted = m;
  listeners.forEach((l) => l(m));
}

/** The fitted model, or null only before the very first fit has finished. */
export function useMindMap(): MindMap | null {
  const [map, setMap] = useState<MindMap | null>(fitted);
  const { store } = useData();
  const current = useSelfLab();

  useEffect(() => {
    listeners.add(setMap);
    return () => {
      listeners.delete(setMap);
    };
  }, []);

  // Before the first fit of this session, show the last saved map.
  useEffect(() => {
    if (fitted || !store) return;
    store
      .getMeta(LAST)
      .then((raw) => {
        if (!fitted && raw) setMindMap(JSON.parse(raw) as MindMap);
      })
      .catch(() => {});
  }, [store]);

  // A new fit: show it now (keeping the old versions), then add the time machine,
  // which refits twice, so it runs just after.
  useEffect(() => {
    if (!current || current.version === shownVersion) return;
    shownVersion = current.version;
    lab = current;
    setMindMap({ ...toMindMap(current), versions: fitted?.versions ?? [], moved: fitted?.moved ?? null });
    const t = setTimeout(() => {
      if (lab !== current) return;
      const m = toMindMap(current, timeMachine(current));
      setMindMap(m);
      store?.setMeta(LAST, JSON.stringify(m)).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [current, store]);

  return map;
}

/** The questions can be asked while the first fit is still running; wait up to 10 s for it. */
async function waitForLab(): Promise<SelfLab | null> {
  for (let i = 0; i < 100 && !lab; i++) await new Promise((r) => setTimeout(r, 100));
  return lab;
}

/** Plans for tomorrow that fit what you asked for. */
export function designTomorrow(ask: TomorrowAsk): Promise<TomorrowAnswer> {
  // A question asked before the model is ready gets no answer: a failed request.
  let answered = false;
  return track('mindmap.designTomorrow', async () => {
    const l = await waitForLab();
    if (!l) return { plans: [], outlook: [], note: 'Your model is still being fitted. Try again in a moment.' };
    answered = true;
    return tomorrowFrom(l, ask);
  }, () => answered);
}

/** The days that match a kind of day, and what they shared. */
export function askDays(query: string): Promise<DaysAnswer> {
  let answered = false;
  return track('mindmap.askDays', async () => {
    const l = await waitForLab();
    if (!l) return { understood: [], matches: 0, unclear: 0, shared: [], days: [] };
    answered = true;
    return daysFrom(l, query);
  }, () => answered);
}

/** The next three days if you sleep `sleep` hours tonight, against as usual. */
export function whatIf(sleep: number): Promise<WhatIfAnswer> {
  let answered = false;
  return track('mindmap.whatIf', async () => {
    const l = await waitForLab();
    if (!l) return { usualSleep: 7, paths: [], note: 'Your model is still being fitted. Try again in a moment.' };
    answered = true;
    return whatIfFrom(l, sleep);
  }, () => answered);
}
