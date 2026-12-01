import { useEffect, useMemo, useState } from 'react';

import { useData, useDays, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey } from '@/domain/dates';
import { bloom } from '@/insights/explore/bloom';
import { repeatingChains } from '@/insights/explore/chains';
import { energyMap } from '@/insights/explore/energyMap';
import { thenAndNow } from '@/insights/explore/evolution';
import { type Experiment, loadExperiments } from '@/insights/explore/experiments';
import { gratitude } from '@/insights/explore/gratitude';
import { intentionVsAction, unfinishedChapters } from '@/insights/explore/intentions';
import { decisions, dreamJournal, letters } from '@/insights/explore/kinds';
import { lifeBalance } from '@/insights/explore/lifeBalance';
import { loadLetGo } from '@/insights/explore/letGo';
import { mindMap } from '@/insights/explore/mindMap';
import { mixedFeelings } from '@/insights/explore/mixedFeelings';
import { emotionalProfile } from '@/insights/explore/profile';
import { recovery } from '@/insights/explore/recovery';
import { relationshipTimeline } from '@/insights/explore/relationships';
import { smallWins } from '@/insights/explore/smallWins';
import { repeatedThemes } from '@/insights/explore/themes';
import { PATTERN_WINDOW_DAYS } from '@/insights/weekNote';
import { weeklyLetter } from '@/insights/weeklyLetter';

/** Most views look at the last three months; "then and now" looks at six. */
export const WINDOW_DAYS = 90;
const CHANGE_DAYS = 180;

/** Everything the You sections show, worked out once per change to the journal. */
export function useInnerWorld() {
  const entries = useEntries();
  const { store, version, changed } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const from = addDays(today, -(WINDOW_DAYS - 1));
  const longFrom = addDays(today, -(CHANGE_DAYS - 1));
  const habits = useHabits(longFrom, today);
  const signals = useDays(longFrom, today);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [letGone, setLetGone] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!store) return;
    let live = true;
    Promise.all([loadExperiments(store), loadLetGo(store)]).then(([x, l]) => {
      if (!live) return;
      setExperiments(x);
      setLetGone(l);
    });
    return () => {
      live = false;
    };
  }, [store, version]);

  const v = useMemo(() => {
    if (!entries || !habits) return null;
    const recent = signals?.filter((d) => d.day >= addDays(today, -(PATTERN_WINDOW_DAYS - 1))) ?? null;
    return {
      profile: emotionalProfile(entries, from, today, habits),
      map: mindMap(entries, from, today, habits),
      bloom: bloom(entries, from, today),
      chains: repeatingChains(entries, from, today),
      people: relationshipTimeline(entries, from, today),
      mixed: mixedFeelings(entries, from, today),
      energy: energyMap(entries, from, today, habits),
      recovery: recovery(entries, from, today),
      balance: lifeBalance(entries, from, today),
      themes: repeatedThemes(entries.filter((e) => e.kind !== 'dream'), from, today),
      thanks: gratitude(entries, from, today),
      wins: smallWins(entries, from, today),
      unfinished: unfinishedChapters(entries, from, today),
      said: intentionVsAction(entries, from, today, habits),
      change: thenAndNow(entries, longFrom, today),
      dreams: dreamJournal(entries, addDays(today, -365), today),
      decisions: decisions(entries, today),
      letters: letters(entries, today),
      suggestion: recent ? weeklyLetter(entries, recent, today, habits).experiment : null,
    };
  }, [entries, habits, signals, from, longFrom, today]);

  return { entries, habits, signals, store, changed, today, v, experiments, letGone };
}

export type InnerWorld = ReturnType<typeof useInnerWorld>;
