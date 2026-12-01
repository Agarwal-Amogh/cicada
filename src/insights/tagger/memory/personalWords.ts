// The user's personal word list, learned from their corrections. When the same
// word keeps getting the same correction ("tension": anxious -> stressed, three
// times or more, and two thirds of the time), the rules use the user's meaning
// from then on. Each rule keeps its vote count so it can be explained:
// "tension -> stressed (learned from 3 of your corrections)".
import type { Correction } from '@/domain/types';

export type PersonalRule = {
  kind: 'emotion' | 'trigger';
  /** The normalised words, as the rules match them ("tension", "bahut thak"). */
  phrase: string;
  /** The user's tag for it, or null to ignore it. */
  target: string | null;
  /** Corrections agreeing, out of all corrections that touched this phrase. */
  votes: number;
  of: number;
};
/** Keyed by `${kind}:${phrase}`. */
export type PersonalWords = Map<string, PersonalRule>;

const MIN_VOTES = 3;
const MIN_SHARE = 2 / 3;

export function learnPersonalWords(corrections: Correction[]): PersonalWords {
  const tally = new Map<string, Map<string | null, number>>();
  const vote = (key: string, target: string | null) => {
    const t = tally.get(key) ?? new Map<string | null, number>();
    t.set(target, (t.get(target) ?? 0) + 1);
    tally.set(key, t);
  };

  for (const c of corrections) {
    for (const kind of ['emotion', 'trigger'] as const) {
      const field = kind === 'emotion' ? 'emotions' : 'triggers';
      const removed = c.before[field].filter((x) => !c.after[field].includes(x));
      const added = c.after[field].filter((x) => !c.before[field].includes(x));
      for (const r of removed) {
        const phrases = [...new Set(c.evidence.filter((ev) => ev.tag === r).map((ev) => ev.words))];
        for (const phrase of phrases) {
          const key = `${kind}:${phrase}`;
          if (added.length) for (const a of added) vote(key, a);
          else vote(key, null);
        }
      }
    }
  }

  const rules: PersonalWords = new Map();
  for (const [key, targets] of tally) {
    const of = [...targets.values()].reduce((a, b) => a + b, 0);
    const [target, votes] = [...targets].sort((x, y) => y[1] - x[1])[0];
    if (votes >= MIN_VOTES && votes / of >= MIN_SHARE) {
      const kind = key.slice(0, key.indexOf(':')) as PersonalRule['kind'];
      rules.set(key, { kind, phrase: key.slice(key.indexOf(':') + 1), target, votes, of });
    }
  }
  return rules;
}
