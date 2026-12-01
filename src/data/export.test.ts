import { describe, expect, it, jest } from '@jest/globals';

import type { EntryWithTags } from '@/domain/types';

// A fake expo-file-system that keeps files in memory.
const mockFiles = new Map<string, string>();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class MockFile {
    uri: string;
    name: string;
    constructor(dir: string, name: string) {
      this.uri = `file:///${dir}/${name}`;
      this.name = name;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    write(text: string) {
      mockFiles.set(this.uri, text);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  },
  Directory: class {
    list() {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { File } = require('expo-file-system');
      return [...mockFiles.keys()].map((uri) => new File('cache', uri.split('/').pop()));
    }
  },
}));

// eslint-disable-next-line import/first
import { deleteAllJournalExports, deleteJournalExport, journalMarkdown, writeJournalExport } from './export';

describe('deleteAllJournalExports', () => {
  it('removes every leftover export (e.g. after a crash mid-share) and nothing else', () => {
    mockFiles.clear();
    mockFiles.set('file:///cache/cicada-journal-2026-11-30.md', 'old');
    mockFiles.set('file:///cache/cicada-journal-2026-12-01.md', 'new');
    mockFiles.set('file:///cache/other-app-cache.bin', 'keep');
    expect(deleteAllJournalExports()).toBe(2);
    expect([...mockFiles.keys()]).toEqual(['file:///cache/other-app-cache.bin']);
  });
});

const entry = (over: Partial<EntryWithTags>): EntryWithTags => ({
  id: 'e',
  createdAt: 0,
  day: '2026-11-10',
  title: null,
  body: 'text',
  mood: null,
  source: 'user',
  tags: null,
  ...over,
});

const tagged = { mood: -1, energy: 0, emotions: ['anxious'], triggers: ['exam'], people: ['Kabir'], tagger: 'rules' };

describe('journalMarkdown', () => {
  const md = journalMarkdown(
    [
      entry({ id: 'b', day: '2026-11-11', createdAt: 2, body: 'Second day', mood: 4, tags: tagged }),
      entry({ id: 'a', day: '2026-11-10', createdAt: 1, title: 'Start', body: 'First day' }),
      entry({ id: 'c', day: '2026-11-11', createdAt: 3, body: 'Same day, later' }),
    ],
    new Date(2026, 11, 1, 16, 5),
  );

  it('starts with a title and a plain warning that the copy is not encrypted', () => {
    expect(md.startsWith('# Cicada journal')).toBe(true);
    expect(md).toContain('not encrypted');
  });
  it('lists days oldest first, with each day once and its entries in order', () => {
    expect(md.indexOf('## 2026-11-10')).toBeLessThan(md.indexOf('## 2026-11-11'));
    expect(md.match(/## 2026-11-11/g)).toHaveLength(1);
    expect(md.indexOf('Second day')).toBeLessThan(md.indexOf('Same day, later'));
    expect(md).toContain('**Start**');
  });
  it('adds the tapped mood and what Cicada noticed, and nothing for untagged entries', () => {
    expect(md).toContain('Mood you tapped: 4 of 5');
    expect(md).toContain('Cicada noticed: anxious · about exam · with Kabir');
    expect(md.match(/Cicada noticed/g)).toHaveLength(1);
  });
  it('handles an empty journal', () => {
    expect(journalMarkdown([], new Date(2026, 11, 1))).toContain('No entries yet.');
  });
});

describe('writeJournalExport / deleteJournalExport', () => {
  it("writes the export to the app's private cache, and deletes it again", async () => {
    const store = { listEntries: async () => [entry({ body: 'Hello' })] };
    const uri = await writeJournalExport(store as never, new Date(2026, 11, 1));
    expect(uri).toBe('file:///cache/cicada-journal-2026-12-01.md');
    expect(mockFiles.get(uri)).toContain('Hello');
    deleteJournalExport(uri);
    expect(mockFiles.has(uri)).toBe(false);
  });
});
