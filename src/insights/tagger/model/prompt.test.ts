/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

import { EMOTION_WORDS, TRIGGER_WORDS } from '../vocabulary';
import { buildMessages, EXAMPLES, MAX_ENTRY_CHARS, parseModelOutput, TAG_SCHEMA } from './prompt';

const all = (text: string, people: string[] = []) => buildMessages(text, people).map((m) => m.content).join('\n');

describe('buildMessages', () => {
  it("puts the user's similar corrected entries first as worked examples, fixed ones filling the rest", () => {
    const mine = { text: 'viva kal hai, bahut tension', expected: { mood: -1, energy: 0, emotions: ['stressed'], triggers: ['exam'], people: [] } };
    const msgs = buildMessages('viva parso hai', [], [mine]);
    expect(msgs[1]).toEqual({ role: 'user', content: 'Entry:\nviva kal hai, bahut tension' });
    expect(msgs[2]).toEqual({ role: 'assistant', content: JSON.stringify(mine.expected) });
    // 1 memory example + 3 fixed = 4 worked examples, then the entry.
    expect(msgs.filter((m) => m.role === 'assistant')).toHaveLength(4);
    expect(msgs.at(-1)).toEqual({ role: 'user', content: 'Entry:\nviva parso hai' });
  });
  it('uses only the fixed examples when there is no memory', () => {
    expect(buildMessages('x', []).filter((m) => m.role === 'assistant')).toHaveLength(EXAMPLES.length);
  });
  it('lists every emotion and trigger word', () => {
    const p = all('hello');
    for (const w of [...EMOTION_WORDS, ...TRIGGER_WORDS]) expect(p).toContain(w);
  });
  it('ends with the entry text as the last user turn', () => {
    const msgs = buildMessages('Lunch with Meera, felt calm.', []);
    expect(msgs[msgs.length - 1]).toEqual({ role: 'user', content: expect.stringContaining('Lunch with Meera, felt calm.') });
  });
  it('mentions known people as hints', () => {
    expect(buildMessages('x', ['Meera', 'Arjun'])[buildMessages('x', []).length - 1].content).toContain('Meera, Arjun');
  });
  it('cuts very long entries so the prompt fits the context', () => {
    const long = 'word '.repeat(5000);
    const last = buildMessages(long, []).at(-1)!.content;
    expect(last.length).toBeLessThan(MAX_ENTRY_CHARS + 300);
  });
  it('has 3 to 5 worked examples, each answered with valid JSON', () => {
    expect(EXAMPLES.length).toBeGreaterThanOrEqual(3);
    expect(EXAMPLES.length).toBeLessThanOrEqual(5);
    const msgs = buildMessages('x', []);
    const answers = msgs.filter((m) => m.role === 'assistant');
    expect(answers).toHaveLength(EXAMPLES.length);
    for (const a of answers) expect(parseModelOutput(a.content)).not.toBeNull();
  });
});

describe('TAG_SCHEMA', () => {
  it('limits emotions and triggers to the vocabulary', () => {
    const props = (TAG_SCHEMA as { properties: Record<string, { items?: { enum?: string[] } }> }).properties;
    expect(props.emotions.items?.enum).toEqual(EMOTION_WORDS);
    expect(props.triggers.items?.enum).toEqual(TRIGGER_WORDS);
  });
});

describe('parseModelOutput', () => {
  it('parses a JSON object', () => {
    expect(parseModelOutput('{"mood":1,"energy":0,"emotions":["calm"],"triggers":[],"people":[]}')).toEqual({
      mood: 1, energy: 0, emotions: ['calm'], triggers: [], people: [],
    });
  });
  it('finds the object inside chatter or a code fence', () => {
    expect(parseModelOutput('Sure!\n```json\n{"mood":-1}\n```')).toEqual({ mood: -1 });
  });
  it('returns null for junk, arrays and empty text', () => {
    for (const s of ['', 'no json here', '[1,2]', '{"mood":', 'null']) expect(parseModelOutput(s)).toBeNull();
  });
});

// Examples must come from the dev gold set only, never the held-out test set.
const evalDir = join(__dirname, '../../../../eval');
const hasGold = existsSync(join(evalDir, 'gold.dev.json')) && existsSync(join(evalDir, 'gold.test.json'));
const read = (f: string) => JSON.parse(readFileSync(join(evalDir, f), 'utf8')) as { id: string; text: string }[];

(hasGold ? describe : describe.skip)('prompt examples and the gold set', () => {
  it('come from gold.dev.json, word for word', () => {
    const dev = new Map(read('gold.dev.json').map((g) => [g.id, g.text]));
    for (const ex of EXAMPLES) expect(dev.get(ex.id)).toBe(ex.text);
  });
  it('teach the same labels as gold.dev.json (so a corrected label reaches the model)', () => {
    const dev = new Map((read('gold.dev.json') as unknown as { id: string; expected: unknown }[]).map((g) => [g.id, g.expected]));
    for (const ex of EXAMPLES) expect(ex.expected).toEqual(dev.get(ex.id));
  });
  it('never use gold.test.json ids or texts', () => {
    const test = read('gold.test.json');
    const prompt = all('x');
    for (const g of test) {
      expect(EXAMPLES.map((e) => e.id)).not.toContain(g.id);
      expect(prompt).not.toContain(g.text);
    }
  });
});
