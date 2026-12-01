import type { Tags } from '@/domain/types';

import type { TagMemory } from './memory';

/** The fields a tagger fills; `tagger` is set by the combiner. */
export type TagFields = Omit<Tags, 'tagger'>;

export interface Tagger {
  /** 'rules' or a model name such as 'gemma-3-1b'. */
  name: string;
  /** Any subset of fields, or null when this tagger can't answer. Must never throw on purpose. */
  tag(text: string, knownPeople: string[], memory?: TagMemory): Promise<Partial<TagFields> | null>;
}

/** One tagger's answer for one entry. */
export type TaggerResult = { name: string; fields: Partial<TagFields> | null };

/** Per field, which tagger's answer wins when both answered. */
export type FieldSource = Record<keyof TagFields, string>;
