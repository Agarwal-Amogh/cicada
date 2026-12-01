import { useEffect, useState } from 'react';

import { useData } from '@/data/DataProvider';
import { addDays, dayKey } from '@/domain/dates';

// Personal experiments: the user picks a hypothesis to watch from tomorrow. Nothing
// changes in how they journal; later entries are compared before vs after the start.
const EXPERIMENTS = 'selflab.experiments';
export type Experiment = { id: string; start: string; text: string };

export function useExperiments() {
  const { store } = useData();
  const [list, setList] = useState<Experiment[]>([]);
  useEffect(() => {
    if (!store) return;
    let live = true;
    store.getMeta(EXPERIMENTS).then((raw) => {
      if (!live || !raw) return;
      try {
        const v: unknown = JSON.parse(raw);
        if (Array.isArray(v)) setList(v as Experiment[]);
      } catch {
        // A damaged list means no experiments.
      }
    });
    return () => {
      live = false;
    };
  }, [store]);
  const save = (next: Experiment[]) => {
    setList(next);
    store?.setMeta(EXPERIMENTS, JSON.stringify(next));
  };
  return {
    list,
    start: (id: string, text: string) => save([...list.filter((e) => e.id !== id), { id, text, start: addDays(dayKey(new Date()), 1) }]),
    stop: (id: string) => save(list.filter((e) => e.id !== id)),
  };
}
