// Turns an entry into comparable tokens and finds vocabulary phrases in them.

const SPELLINGS: Record<string, string> = {
  bohot: 'bahut', bhot: 'bahut', bht: 'bahut', bhut: 'bahut', bahot: 'bahut',
  nhi: 'nahi', nahin: 'nahi', nai: 'nahi',
  thk: 'thak', gya: 'gaya', gyi: 'gayi',
};

/** Lower-case word tokens (letters and digits only), Hinglish spellings unified. */
export function normalise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/'/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((t) => SPELLINGS[t] ?? t);
}

export type Match = { value: string; start: number; end: number };

/** Every phrase (keys of `phrases`, space-separated) found in `tokens`; longest first wins, no overlaps. */
export function findPhrases(tokens: string[], phrases: Map<string, string>): Match[] {
  const found: Match[] = [];
  for (const [phrase, value] of phrases) {
    const words = phrase.split(' ');
    for (let i = 0; i + words.length <= tokens.length; i++) {
      if (words.every((w, k) => tokens[i + k] === w)) found.push({ value, start: i, end: i + words.length });
    }
  }
  found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const taken = new Set<number>();
  const kept: Match[] = [];
  for (const m of found) {
    let free = true;
    for (let i = m.start; i < m.end; i++) if (taken.has(i)) free = false;
    if (!free) continue;
    for (let i = m.start; i < m.end; i++) taken.add(i);
    kept.push(m);
  }
  return kept.sort((a, b) => a.start - b.start);
}
