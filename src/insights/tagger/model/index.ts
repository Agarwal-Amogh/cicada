import { File, Paths } from 'expo-file-system';
import { initLlama, type LlamaContext } from 'llama.rn';

import type { TagFields, Tagger } from '../types';
import { MODEL_NAME, MODEL_PATH, MODEL_SHA256, N_CTX, N_PREDICT } from './config';
import { isModelFileTrusted } from './integrity';
import { type TagMemory, memoryExamples } from '../memory';
import { buildMessages, parseModelOutput, TAG_SCHEMA } from './prompt';

export type ModelLoad = { tagger: Tagger | null; reason: string };

/** A completion gets this long; shorter than runTagger's 20 s, so the queue moves on before the caller gives up. */
const DEADLINE_MS = 15_000;
/** After stopCompletion, how long to wait for the native call to wind down before moving on anyway. */
const SETTLE_MS = 3_000;

const TIMED_OUT = Symbol('timed out');

/** Resolves to `value` after `ms`, unless cancelled. */
function later<T>(ms: number, value: T) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const promise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(value), ms);
  });
  return { promise, cancel: () => clearTimeout(timer) };
}

/**
 * Wraps a llama.rn context as a Tagger. One completion at a time (the context can't run two, and a save can
 * overlap a backfill). A completion that takes too long is stopped, so a hung or very slow one can't hold up
 * every later entry or keep the CPU busy on an answer nobody will use.
 */
export function makeTagger(
  ctx: Pick<LlamaContext, 'completion' | 'stopCompletion'>,
  deadlineMs = DEADLINE_MS,
  settleMs = SETTLE_MS,
): Tagger {
  let queue: Promise<unknown> = Promise.resolve();
  const run = async (text: string, knownPeople: string[], memory?: TagMemory) => {
    const res = await ctx.completion({
      messages: buildMessages(text, knownPeople, memory ? memoryExamples(memory, text) : []),
      n_predict: N_PREDICT,
      temperature: 0,
      response_format: { type: 'json_schema', json_schema: { strict: true, schema: TAG_SCHEMA } },
    });
    return parseModelOutput(res.text) as Partial<TagFields> | null;
  };
  const runWithDeadline = async (text: string, knownPeople: string[], memory?: TagMemory) => {
    const job = run(text, knownPeople, memory);
    const deadline = later(deadlineMs, TIMED_OUT);
    const first = await Promise.race([job, deadline.promise]).finally(deadline.cancel);
    if (first !== TIMED_OUT) return first;
    await ctx.stopCompletion().catch(() => {});
    const settle = later(settleMs, null);
    await Promise.race([job.catch(() => null), settle.promise]).finally(settle.cancel);
    return null;
  };
  return {
    name: MODEL_NAME,
    tag(text, knownPeople, memory) {
      const next = queue.then(() => runWithDeadline(text, knownPeople, memory)).catch(() => null);
      queue = next;
      return next;
    },
  };
}

/** Loads the model and says why when it can't. Never throws. */
export async function loadModelTaggerWithReason(): Promise<ModelLoad> {
  try {
    const file = new File(Paths.document, ...MODEL_PATH);
    if (!file.exists) return { tagger: null, reason: `no model file at ${MODEL_PATH.join('/')}` };
    if (!(await isModelFileTrusted(file, MODEL_SHA256))) return { tagger: null, reason: 'model file hash does not match MODEL_SHA256' };
    const ctx = await initLlama({ model: file.uri, n_ctx: N_CTX, n_gpu_layers: 0, use_mlock: false });
    return { tagger: makeTagger(ctx), reason: 'loaded' };
  } catch (e) {
    return { tagger: null, reason: `load failed: ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** The on-device model tagger, or null when no trusted model is installed. */
export async function loadModelTagger(): Promise<Tagger | null> {
  return (await loadModelTaggerWithReason()).tagger;
}
