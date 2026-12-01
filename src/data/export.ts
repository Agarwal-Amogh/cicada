// "Export my journal": a readable Markdown copy the user chooses to share.
// The copy is NOT encrypted (that's the point of an export), so it is written
// to the app's private cache only for the share sheet, and deleted afterwards.
import { Directory, File, Paths } from 'expo-file-system';

import { dayKey } from '@/domain/dates';
import type { EntryWithTags } from '@/domain/types';

import type { JournalStore } from './store';

const two = (n: number) => String(n).padStart(2, '0');

function noticed(e: EntryWithTags): string | null {
  const t = e.tags;
  if (!t) return null;
  const parts = [
    t.emotions.join(', '),
    t.triggers.length ? `about ${t.triggers.join(', ')}` : '',
    t.people.length ? `with ${t.people.join(', ')}` : '',
  ].filter(Boolean);
  return parts.length ? `Cicada noticed: ${parts.join(' · ')}` : null;
}

/** The whole journal as Markdown, oldest day first. */
export function journalMarkdown(entries: EntryWithTags[], exportedAt: Date): string {
  const stamp = `${dayKey(exportedAt)} ${two(exportedAt.getHours())}:${two(exportedAt.getMinutes())}`;
  const lines = [
    '# Cicada journal',
    '',
    `Exported ${stamp}. This copy is not encrypted: keep it somewhere private, and delete it when you're done.`,
    '',
  ];
  if (!entries.length) return [...lines, 'No entries yet.', ''].join('\n');

  const sorted = [...entries].sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt);
  let day = '';
  for (const e of sorted) {
    if (e.day !== day) {
      day = e.day;
      lines.push(`## ${day}`, '');
    }
    if (e.title) lines.push(`**${e.title}**`, '');
    lines.push(e.body, '');
    const meta = [e.mood ? `Mood you tapped: ${e.mood} of 5` : '', noticed(e) ?? ''].filter(Boolean);
    if (meta.length) lines.push(`_${meta.join(' · ')}_`, '');
  }
  return lines.join('\n');
}

/** Writes the export to the app's private cache and returns its uri, for the share sheet. */
export async function writeJournalExport(store: Pick<JournalStore, 'listEntries'>, now = new Date()): Promise<string> {
  const file = new File(Paths.cache, `cicada-journal-${dayKey(now)}.md`);
  file.write(journalMarkdown(await store.listEntries(), now));
  return file.uri;
}

const EXPORT_NAME = /^cicada-journal-.*\.md$/;

/**
 * Deletes every export left in the cache: one interrupted mid-share (crash, cancelled share sheet)
 * would otherwise stay there in plain text. Called on every app start and by "erase everything".
 * Returns how many were removed.
 */
export function deleteAllJournalExports(): number {
  let removed = 0;
  for (const item of new Directory(Paths.cache).list()) {
    if (item instanceof File && EXPORT_NAME.test(item.name)) {
      item.delete();
      removed++;
    }
  }
  return removed;
}

/** Deletes an export once it has been shared, so no plain-text copy stays behind. */
export function deleteJournalExport(uri: string): void {
  const name = uri.split('/').pop() ?? '';
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
}
