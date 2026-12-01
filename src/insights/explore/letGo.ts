// "Let it go" for unfinished chapters: the user can set aside an intention or
// a worry, and it stops being shown. Kept in the encrypted store's meta table.
import type { JournalStore } from '@/data/store';

const KEY = 'let-go';
const MAX = 500;

/** The id of an unfinished item: an intention (entry + its sentence) or a worry (trigger). */
export const letGoId = (kind: 'intention' | 'worry', a: string, b = '') => `${kind}|${a}|${b}`.slice(0, 300);

export async function loadLetGo(store: Pick<JournalStore, 'getMeta'>): Promise<Set<string>> {
  try {
    const v: unknown = JSON.parse((await store.getMeta(KEY)) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-MAX) : []);
  } catch {
    return new Set();
  }
}

export async function letGo(store: Pick<JournalStore, 'getMeta' | 'setMeta'>, id: string): Promise<void> {
  const all = await loadLetGo(store);
  all.add(id);
  await store.setMeta(KEY, JSON.stringify([...all].slice(-MAX)));
}
