import type { JournalStore } from '@/data/store';
import type { Entry, EntryWithTags, Tags } from '@/domain/types';
import { combine, FIELD_SOURCE } from './combine';
import { isCorrected } from './corrections';
import { buildMemory, carryOver, type TagMemory, usesMemory } from './memory';
import { getTaggers } from './registry';
import { rulesTagger } from './rules';
import type { Tagger, TaggerResult } from './types';
import { validateFields } from './validate';

const TIMEOUT_MS = 20_000;

/** Runs one tagger; never throws, never waits past the timeout, always validates. */
export async function runOne(
  tagger: Tagger,
  text: string,
  knownPeople: string[],
  timeoutMs = TIMEOUT_MS,
  memory?: TagMemory,
): Promise<TaggerResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    const raw = await Promise.race([tagger.tag(text, knownPeople, memory), timeout]);
    return { name: tagger.name, fields: raw === null ? null : validateFields(raw, text) };
  } catch {
    return { name: tagger.name, fields: null };
  } finally {
    clearTimeout(timer);
  }
}

const textOf = (e: Entry) => [e.title, e.body].filter(Boolean).join('\n');

/**
 * Runs every tagger on one entry and combines their answers. With correction memory, the taggers see the
 * user's personal words and similar corrected entries, a near-identical corrected entry passes its
 * correction on, and `tagger` says "memory" whenever the memory had something to say.
 */
export async function tagEntry(
  entry: Entry,
  taggers: Tagger[],
  knownPeople: string[],
  timeoutMs = TIMEOUT_MS,
  memory?: TagMemory,
): Promise<Tags> {
  const text = textOf(entry);
  const results = await Promise.all(taggers.map((t) => runOne(t, text, knownPeople, timeoutMs, memory)));
  const tags = combine(results, FIELD_SOURCE, entry.mood);
  if (!memory || !usesMemory(memory, text)) return tags;
  const remembered = carryOver(memory, text, tags);
  return { ...remembered, tagger: [...new Set([...tags.tagger.split('+'), 'memory'])].sort().join('+') };
}

/** The user's correction memory, from the store (empty for stores that keep no corrections). */
async function memoryFrom(store: JournalStore, entries: EntryWithTags[]): Promise<TagMemory> {
  const corrections = typeof store.listCorrections === 'function' ? await store.listCorrections() : [];
  return buildMemory(entries, corrections);
}

/** Everyone already named in earlier tags. */
export function knownPeopleFrom(entries: EntryWithTags[]): string[] {
  return [...new Set(entries.flatMap((e) => e.tags?.people ?? []))];
}

/** Loading the model (hashing a 1 GB file, then initLlama) gets this long before entries keep their rules tags. */
const LOAD_TIMEOUT_MS = 30_000;

type LoadTaggers = () => Promise<Tagger[]>;

/** The taggers that are ready, or rules alone if loading fails or takes too long. */
async function readyTaggers(load: LoadTaggers, timeoutMs: number): Promise<Tagger[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fallback = new Promise<Tagger[]>((resolve) => {
    timer = setTimeout(() => resolve([rulesTagger]), timeoutMs);
  });
  try {
    return await Promise.race([load(), fallback]);
  } catch {
    return [rulesTagger];
  } finally {
    clearTimeout(timer);
  }
}

const hasModel = (taggers: Tagger[]) => taggers.some((t) => t.name !== rulesTagger.name);

/**
 * Tags one saved entry. Rules tags are saved straight away; if the model is ready and answers in time,
 * the combined tags replace them. A slow, stuck or missing model never leaves an entry untagged.
 */
export async function tagAndSave(
  store: JournalStore,
  entry: Entry,
  load: LoadTaggers = getTaggers,
  loadTimeoutMs = LOAD_TIMEOUT_MS,
): Promise<void> {
  const all = await store.listEntries();
  const known = knownPeopleFrom(all);
  const memory = await memoryFrom(store, all);
  const rules = await tagEntry(entry, [rulesTagger], known, TIMEOUT_MS, memory);
  if (!(await isCorrected(store, entry.id))) await store.saveTags(entry.id, rules);
  const taggers = await readyTaggers(load, loadTimeoutMs);
  if (!hasModel(taggers)) return;
  const combined = await tagEntry(entry, taggers, known, TIMEOUT_MS, memory);
  // The user may have corrected the tags while the model was thinking; their word wins.
  if (!(await isCorrected(store, entry.id))) await store.saveTags(entry.id, combined);
}

/** Tags user entries that have no tags yet (e.g. the app closed mid-tagging): rules first, then the model. Returns how many. */
export async function backfillTags(
  store: JournalStore,
  load: LoadTaggers | Tagger[] = getTaggers,
  loadTimeoutMs = LOAD_TIMEOUT_MS,
): Promise<number> {
  const all = await store.listEntries();
  const todo = all.filter((e) => e.source === 'user' && e.tags === null);
  if (!todo.length) return 0;
  const known = knownPeopleFrom(all);
  const memory = await memoryFrom(store, all);
  for (const e of todo) await store.saveTags(e.id, await tagEntry(e, [rulesTagger], known, TIMEOUT_MS, memory));
  const taggers = Array.isArray(load) ? load : await readyTaggers(load, loadTimeoutMs);
  if (hasModel(taggers)) {
    for (const e of todo) {
      const combined = await tagEntry(e, taggers, known, TIMEOUT_MS, memory);
      if (!(await isCorrected(store, e.id))) await store.saveTags(e.id, combined);
    }
  }
  return todo.length;
}
