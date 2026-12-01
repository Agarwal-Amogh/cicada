/** ElevenLabs' character alignment: one start and end time per character of the text. */
export type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

/** A word of the text: where it sits (character offsets) and when the voice reaches it. */
export type WordTiming = { from: number; to: number; start: number };

/**
 * Splits the text into words and gives each the time its first character
 * is spoken, so the reader can light up the word being read. Whitespace is
 * kept out of the words. Times are clamped to never go backwards.
 */
export function wordTimings(text: string, alignment: Alignment | null): WordTiming[] {
  const words: WordTiming[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  let last = 0;
  while ((m = re.exec(text))) {
    const t = alignment?.character_start_times_seconds[m.index];
    const start = Math.max(last, t ?? last);
    words.push({ from: m.index, to: m.index + m[0].length, start });
    last = start;
  }
  return words;
}

/** The index of the word being spoken at a moment, or -1 before the first. */
export function wordAt(words: WordTiming[], seconds: number): number {
  let lo = 0;
  let hi = words.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].start <= seconds) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}
