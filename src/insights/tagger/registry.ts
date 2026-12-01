import { loadModelTagger } from './model';
import { rulesTagger } from './rules';
import type { Tagger } from './types';

let cached: Promise<Tagger[]> | null = null;

/** Rules always; the model too when it loads. Loaded once per app run. */
export function getTaggers(): Promise<Tagger[]> {
  cached ??= loadModelTagger()
    .catch(() => null)
    .then((m) => (m ? [rulesTagger, m] : [rulesTagger]));
  return cached;
}
