/** Where the model lives, relative to the app's private document folder (pushed there with adb; never bundled). */
export const MODEL_PATH = ['models', 'gemma-3-1b.gguf'] as const;

/**
 * SHA-256 of the exact GGUF we tested (lower-case hex). Empty means no model is
 * trusted yet, so loadModelTagger() returns null and the app uses rules only.
 */
export const MODEL_SHA256 = '';

export const MODEL_NAME = 'gemma-3-1b';

/** Context window: instructions + examples (~700 tokens) + a cut-down entry + the answer. */
export const N_CTX = 2048;
/** Enough tokens for the JSON answer. */
export const N_PREDICT = 150;
