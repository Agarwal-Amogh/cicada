import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockFile = { exists: false, uri: 'file:///data/files/models/gemma-3-1b.gguf', digest: async () => 'ab'.repeat(32) };
const mockInitLlama = jest.fn(async () => ({
  completion: async () => ({ text: '{"mood":1,"energy":0,"emotions":["calm"],"triggers":[],"people":[]}' }),
}));

jest.mock('expo-file-system', () => ({ File: function MockFile() { return mockFile; }, Paths: { document: {} } }));
jest.mock('llama.rn', () => ({ initLlama: (...args: unknown[]) => (mockInitLlama as (...a: unknown[]) => unknown)(...args) }));
jest.mock('./config', () => ({
  ...(jest.requireActual('./config') as object),
  MODEL_SHA256: 'ab'.repeat(32),
}));

// eslint-disable-next-line import/first
import { loadModelTagger, loadModelTaggerWithReason, makeTagger } from './index';

describe('loadModelTagger', () => {
  beforeEach(() => {
    mockInitLlama.mockClear();
    mockFile.exists = false;
    mockFile.digest = async () => 'ab'.repeat(32);
  });

  it('returns null and never loads when the file is missing', async () => {
    expect(await loadModelTagger()).toBeNull();
    expect(mockInitLlama).not.toHaveBeenCalled();
  });
  it('returns null and never loads when the hash is wrong', async () => {
    mockFile.exists = true;
    mockFile.digest = async () => 'cd'.repeat(32);
    expect(await loadModelTaggerWithReason()).toEqual({ tagger: null, reason: expect.stringContaining('hash') });
    expect(mockInitLlama).not.toHaveBeenCalled();
  });
  it('returns null instead of throwing when the native load fails', async () => {
    mockFile.exists = true;
    mockInitLlama.mockImplementationOnce(async () => { throw new Error('bad gguf'); });
    expect(await loadModelTagger()).toBeNull();
  });
  it('loads a trusted file and returns the parsed JSON object', async () => {
    mockFile.exists = true;
    const { tagger, reason } = await loadModelTaggerWithReason();
    expect(reason).toBe('loaded');
    expect(tagger?.name).toBe('gemma-3-1b');
    expect(await tagger!.tag('felt calm', [])).toEqual({ mood: 1, energy: 0, emotions: ['calm'], triggers: [], people: [] });
  });
});

describe('makeTagger queue (review fix)', () => {
  const answer = '{"mood":2,"energy":1,"emotions":["happy"],"triggers":[],"people":[]}';

  it('stops a hung completion at its deadline and lets the next entry run', async () => {
    let calls = 0;
    let stopped = 0;
    const ctx = {
      completion: () => {
        calls++;
        return calls === 1 ? new Promise<{ text: string }>(() => {}) : Promise.resolve({ text: answer });
      },
      stopCompletion: async () => {
        stopped++;
      },
    };
    const tagger = makeTagger(ctx as never, 50, 50);
    expect(await tagger.tag('stuck', [])).toBeNull();
    expect(stopped).toBe(1);
    expect(await tagger.tag('next', [])).toEqual({ mood: 2, energy: 1, emotions: ['happy'], triggers: [], people: [] });
  });

  it('keeps going after a completion throws', async () => {
    let calls = 0;
    const ctx = {
      completion: async () => {
        calls++;
        if (calls === 1) throw new Error('native error');
        return { text: answer };
      },
      stopCompletion: async () => {},
    };
    const tagger = makeTagger(ctx as never, 50, 50);
    expect(await tagger.tag('bad', [])).toBeNull();
    expect(await tagger.tag('good', [])).toEqual({ mood: 2, energy: 1, emotions: ['happy'], triggers: [], people: [] });
  });
});
