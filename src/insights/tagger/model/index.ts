import { File, Paths } from 'expo-file-system';
import { initLlama, type LlamaContext } from 'llama.rn';

import type { TagFields, Tagger } from '../types';
import { MODEL_NAME, MODEL_PATH, MODEL_SHA256, N_CTX, N_PREDICT } from './config';
import { isModelFileTrusted } from './integrity';
import { buildMessages, parseModelOutput, TAG_SCHEMA } from './prompt';

export type ModelLoad = { tagger: Tagger | null; reason: string };

function makeTagger(ctx: LlamaContext): Tagger {
  // One completion at a time: the context can't run two, and a save can overlap a backfill.
  let queue: Promise<unknown> = Promise.resolve();
  const run = async (text: string, knownPeople: string[]) => {
    const res = await ctx.completion({
      messages: buildMessages(text, knownPeople),
      n_predict: N_PREDICT,
      temperature: 0,
      response_format: { type: 'json_schema', json_schema: { strict: true, schema: TAG_SCHEMA } },
    });
    return parseModelOutput(res.text) as Partial<TagFields> | null;
  };
  return {
    name: MODEL_NAME,
    tag(text, knownPeople) {
      const next = queue.then(() => run(text, knownPeople)).catch(() => null);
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
