import type { JournalStore } from '@/data/store';
import type { Entry, EntryWithTags, Tags } from '@/domain/types';
import { combine, FIELD_SOURCE } from './combine';
import { getTaggers } from './registry';
import { rulesTagger } from './rules';
import type { Tagger, TaggerResult } from './types';
import { validateFields } from './validate';

const TIMEOUT_MS = 20_000;

/** Runs one tagger; never throws, never waits past the timeout, always validates. */
export async function runOne(tagger: Tagger, text: string, knownPeople: string[], timeoutMs = TIMEOUT_MS): Promise<TaggerResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    const raw = await Promise.race([tagger.tag(text, knownPeople), timeout]);
    return { name: tagger.name, fields: raw === null ? null : validateFields(raw, text) };
  } catch {
    return { name: tagger.name, fields: null };
  } finally {
    clearTimeout(timer);
  }
}

const textOf = (e: Entry) => [e.title, e.body].filter(Boolean).join('\n');

/** Runs every tagger on one entry and combines their answers. */
export async function tagEntry(entry: Entry, taggers: Tagger[], knownPeople: string[], timeoutMs = TIMEOUT_MS): Promise<Tags> {
  const results = await Promise.all(taggers.map((t) => runOne(t, textOf(entry), knownPeople, timeoutMs)));
  return combine(results, FIELD_SOURCE, entry.mood);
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
  const known = knownPeopleFrom(await store.listEntries());
  await store.saveTags(entry.id, await tagEntry(entry, [rulesTagger], known));
  const taggers = await readyTaggers(load, loadTimeoutMs);
  if (hasModel(taggers)) await store.saveTags(entry.id, await tagEntry(entry, taggers, known));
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
  for (const e of todo) await store.saveTags(e.id, await tagEntry(e, [rulesTagger], known));
  const taggers = Array.isArray(load) ? load : await readyTaggers(load, loadTimeoutMs);
  if (hasModel(taggers)) for (const e of todo) await store.saveTags(e.id, await tagEntry(e, taggers, known));
  return todo.length;
}
