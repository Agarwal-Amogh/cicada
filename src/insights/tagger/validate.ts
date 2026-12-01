import { roundAway } from './rules/feelings';
import { RELATIONS } from './rules/people';
import type { TagFields } from './types';
import { toEmotion, toTrigger } from './vocabulary';

const MAX = 5;
const score = (x: unknown) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(-2, Math.min(2, roundAway(x))) : undefined;

function words(x: unknown, map: (s: string) => string | null): string[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out: string[] = [];
  for (const s of x) {
    const w = typeof s === 'string' ? map(s) : null;
    if (w && !out.includes(w) && out.length < MAX) out.push(w);
  }
  return out;
}

/** Treats any tagger's output as untrusted: keeps only what fits Cicada's tags. */
export function validateFields(raw: unknown, text: string): Partial<TagFields> | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const lowerText = ` ${text.toLowerCase().replace(/[^a-z]+/g, ' ')} `;
  const out: Partial<TagFields> = {};

  const mood = score(r.mood);
  if (mood !== undefined) out.mood = mood;
  const energy = score(r.energy);
  if (energy !== undefined) out.energy = energy;
  const emotions = words(r.emotions, toEmotion);
  if (emotions) out.emotions = emotions;
  const triggers = words(r.triggers, toTrigger);
  if (triggers) out.triggers = triggers;
  const people = words(r.people, (s) => {
    const name = s.trim();
    if (!/^[A-Za-z][A-Za-z ]{0,30}$/.test(name)) return null;
    const relation = RELATIONS[name.toLowerCase()];
    if (relation) {
      const forms = Object.keys(RELATIONS).filter((k) => RELATIONS[k] === relation);
      return forms.some((f) => lowerText.includes(` ${f} `)) ? relation : null;
    }
    return lowerText.includes(` ${name.toLowerCase()} `) ? name : null;
  });
  if (people) out.people = people.filter((p, i) => people.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i);
  return out;
}
