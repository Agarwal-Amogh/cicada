import type { Tagger } from '../types';

/** The on-device model tagger, or null when no model is installed. Track B replaces this stub. */
export async function loadModelTagger(): Promise<Tagger | null> {
  return null;
}
