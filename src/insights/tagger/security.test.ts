/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

// Journal text must never leave the phone or reach logs. These checks scan
// every source file in the tagger folder (tests excluded) for network and
// logging calls, so a future change can't add one by accident.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

const files = sourceFiles(__dirname);

describe('tagger security rules', () => {
  it('finds the tagger source files', () => {
    expect(files.length).toBeGreaterThan(5);
  });
  it.each(files)('%s makes no network calls', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//);
  });
  it.each(files)('%s never logs (entry text must not reach logs)', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/\bconsole\./);
  });
});
