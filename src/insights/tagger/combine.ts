import type { Tags } from '@/domain/types';
import type { FieldSource, TagFields, TaggerResult } from './types';

/** Which tagger wins each field. Set from the dev-set scores (see eval/). */
export const FIELD_SOURCE: FieldSource = {
  mood: 'rules', energy: 'rules', emotions: 'rules', triggers: 'rules', people: 'rules',
};

const FIELDS: (keyof TagFields)[] = ['mood', 'energy', 'emotions', 'triggers', 'people'];
const EMPTY: TagFields = { mood: 0, energy: 0, emotions: [], triggers: [], people: [] };

/** One `Tags` from several taggers' answers: the preferred source per field, else any that answered. */
export function combine(results: TaggerResult[], fieldSource: FieldSource, tappedMood: number | null): Tags {
  const out = { ...EMPTY } as Record<keyof TagFields, unknown>;
  const used = new Set<string>();
  for (const f of FIELDS) {
    const ordered = [...results].sort((a, b) => Number(b.name === fieldSource[f]) - Number(a.name === fieldSource[f]));
    const hit = ordered.find((r) => r.fields && r.fields[f] !== undefined);
    if (hit) {
      out[f] = hit.fields![f];
      used.add(hit.name);
    }
  }
  const tags = out as TagFields;
  if (tappedMood !== null && tappedMood >= 1 && tappedMood <= 5) tags.mood = tappedMood - 3;
  return { ...tags, tagger: used.size ? [...used].sort().join('+') : 'none' };
}
