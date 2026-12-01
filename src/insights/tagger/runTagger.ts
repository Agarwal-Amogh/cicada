import type { JournalStore } from '@/data/store';
import type { Entry, EntryWithTags, Tags } from '@/domain/types';
import { combine, FIELD_SOURCE } from './combine';
import { isCorrected, USER_TAGGER } from './corrections';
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
  const rules = await tagEntry(entry, [rulesTagger], known);
  if (!(await isCorrected(store, entry.id))) await store.saveTags(entry.id, rules);
  const taggers = await readyTaggers(load, loadTimeoutMs);
  if (!hasModel(taggers)) return;
  const combined = await tagEntry(entry, taggers, known);
  // The user may have corrected the tags while the model was thinking; their word wins.
  if (!(await isCorrected(store, entry.id))) await store.saveTags(entry.id, combined);
}

/**
 * Bump whenever the rules or the prompt change in a way that changes tags. On the next start,
 * entries tagged by an older version are tagged again (never ones the user corrected).
 * 2: sentence openers are never names, person-verbs, body pain is not a feeling (1 Dec 2026).
 */
export const TAGGER_VERSION = 2;
const VERSION_KEY = 'tagger-version';

/**
 * Tags user entries that have no tags yet (e.g. the app closed mid-tagging), and, after a
 * tagger update, entries tagged by the older version: rules first, then the model. Returns how many.
 */
export async function backfillTags(
  store: JournalStore,
  load: LoadTaggers | Tagger[] = getTaggers,
  loadTimeoutMs = LOAD_TIMEOUT_MS,
): Promise<number> {
  const all = await store.listEntries();
  // Stores without settings (test fakes) never count as outdated.
  const hasMeta = typeof store.getMeta === 'function' && typeof store.setMeta === 'function';
  const outdated = hasMeta && (await store.getMeta(VERSION_KEY)) !== String(TAGGER_VERSION);
  const todo = all.filter((e) => e.source === 'user' && (e.tags === null || (outdated && e.tags.tagger !== USER_TAGGER)));
  if (outdated) await store.setMeta(VERSION_KEY, String(TAGGER_VERSION));
  if (!todo.length) return 0;
  const known = knownPeopleFrom(all);
  for (const e of todo) await store.saveTags(e.id, await tagEntry(e, [rulesTagger], known));
  const taggers = Array.isArray(load) ? load : await readyTaggers(load, loadTimeoutMs);
  if (hasModel(taggers)) {
    for (const e of todo) {
      const combined = await tagEntry(e, taggers, known);
      if (!(await isCorrected(store, e.id))) await store.saveTags(e.id, combined);
    }
  }
  return todo.length;
}
