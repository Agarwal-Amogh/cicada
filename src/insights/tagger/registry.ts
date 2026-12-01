import { loadModelTaggerWithReason, type ModelLoad } from './model';
import { rulesTagger } from './rules';
import type { Tagger } from './types';

// The model is about 1 GB in memory, so the app holds one copy per run and everything that
// needs it (saving, backfill, the dev eval screen) shares it. Loading a second copy got the
// app killed by Android during QA (1 Dec 2026).
let model: Promise<ModelLoad> | null = null;
let cached: Promise<Tagger[]> | null = null;

/** The shared model load, with the reason when there is no model. Loaded once per app run. */
export function getModel(): Promise<ModelLoad> {
  model ??= loadModelTaggerWithReason().catch((e) => ({ tagger: null, reason: `load failed: ${String(e)}` }));
  return model;
}

/** Rules always; the model too when it loads. */
export function getTaggers(): Promise<Tagger[]> {
  cached ??= getModel().then(({ tagger }) => (tagger ? [rulesTagger, tagger] : [rulesTagger]));
  return cached;
}
