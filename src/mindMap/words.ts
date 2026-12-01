// Numbers into words for the Mind map (vault Decision 0020: no decimals on
// the surface). Scores are on the tag scale, -2..2.

/** How strong a link is, in a word. */
export function strength(effect: number): 'strong' | 'clear' | 'small' {
  const a = Math.abs(effect);
  if (a >= 0.5) return 'strong';
  if (a >= 0.25) return 'clear';
  return 'small';
}

const LEVELS = {
  mood: ['rough', 'low', 'okay', 'good', 'great'],
  energy: ['very low', 'low', 'usual', 'high', 'very high'],
  stress: ['very low', 'low', 'usual', 'high', 'very high'],
  focus: ['very low', 'low', 'usual', 'high', 'very high'],
} as const;

export type Scale = keyof typeof LEVELS;

/** A score as a word on its scale ("good", "high"). */
export function level(scale: Scale, score: number): string {
  const i = Math.max(0, Math.min(4, Math.round(score + 2)));
  return LEVELS[scale][i];
}

/** A likely range in words: "likely good to great", or "likely low" when both ends agree. */
export function likely(scale: Scale, low: number, high: number): string {
  const a = level(scale, low);
  const b = level(scale, high);
  return a === b ? `likely ${a}` : `likely ${a} to ${b}`;
}

/** A share of days as a plain ratio: "1 in 4", "3 in 4", "about half". */
export function ratio(share: number): string {
  if (share >= 0.95) return 'almost always';
  if (share > 0.45 && share < 0.55) return 'about half';
  for (const d of [2, 3, 4, 5]) {
    const n = Math.round(share * d);
    if (n > 0 && n < d && Math.abs(share - n / d) < 0.04) return `${n} in ${d}`;
  }
  return `${Math.round(share * 10)} in 10`;
}

/** How much closer the model gets than the better of two simple guesses, in whole percent. */
export function closer(model: number, ...guesses: number[]): number {
  const best = Math.min(...guesses);
  return best > 0 ? Math.round((1 - model / best) * 100) : 0;
}

/** Minutes after midnight as "07:00". */
export function clock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** A length of time as "8 h" or "1 h 30 min". */
export function hours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!m) return `${h} h`;
  return h ? `${h} h ${m} min` : `${m} min`;
}
