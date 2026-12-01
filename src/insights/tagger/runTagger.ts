import type { JournalStore } from '@/data/store';
import type { Entry, EntryWithTags, Tags } from '@/domain/types';
import { combine, FIELD_SOURCE } from './combine';
import { getTaggers } from './registry';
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

/** Tags one saved entry and stores the tags. */
export async function tagAndSave(store: JournalStore, entry: Entry, taggers?: Tagger[]): Promise<void> {
  const all = await store.listEntries();
  const tags = await tagEntry(entry, taggers ?? (await getTaggers()), knownPeopleFrom(all));
  await store.saveTags(entry.id, tags);
}

/** Tags user entries that have no tags yet (e.g. the app closed mid-tagging). Returns how many. */
export async function backfillTags(store: JournalStore, taggers?: Tagger[]): Promise<number> {
  const all = await store.listEntries();
  const todo = all.filter((e) => e.source === 'user' && e.tags === null);
  if (!todo.length) return 0;
  const use = taggers ?? (await getTaggers());
  const known = knownPeopleFrom(all);
  for (const e of todo) await store.saveTags(e.id, await tagEntry(e, use, known));
  return todo.length;
}
