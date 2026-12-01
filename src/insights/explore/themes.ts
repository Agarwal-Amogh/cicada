// Repeated thoughts: words and two-word phrases that come back on several
// different days ("viva", "hostel food", "gym"). Plain counting, English and
// Hinglish; feelings and people are left out because other views cover them.
// Also used for recurring dream themes.
import { addDays } from '@/domain/dates';
import type { DayKey, EntryWithTags } from '@/domain/types';

import { BOUNDARY, normalise } from '../tagger/rules/text';
import { EMOTIONS } from '../tagger/vocabulary';

const STOP = new Set(
  (
    'the a an and or but so to of in on at for with from by about as is am are was were be been being it its this that these those ' +
    'i me my mine we our you your he him his she her they them their what which who whom when where why how all any both each ' +
    'few more most other some such no not only own same than too very can will just should now then there here also again ' +
    'today yesterday tomorrow day days week night morning evening time really still even much many lot lots got get gets getting ' +
    'did does doing done have has had having would could feel feeling felt like went going goes come came make made thing things ' +
    'want wanted know think thought because after before into over under while around back down out off yeah okay ' +
    'till until bit fine little good bad nice well kind sort pretty quite almost though although anyway literally basically ' +
    'actually ever never always sometimes someone something nothing everything maybe probably didnt couldnt wasnt isnt ' +
    'first last next another every one two three ' +
    'hai hain tha thi the ho hua hui hue ka ki ke ko se me mein main mai mera meri mere hum aur bhi toh to na nahi kya kuch ' +
    'ye yeh wo woh is us ek kar karna kiya liye wala wali wale ab phir bas bahut abhi aaj kal raha rahi rahe gaya gayi diya'
  ).split(' '),
);
const FEELING_WORDS = new Set(EMOTIONS.flatMap((e) => [e.word, ...e.synonyms]).flatMap((w) => w.split(' ')));
const MIN_DAYS = 3;
const MAX = 10;

export type Theme = {
  phrase: string;
  /** Different days it came up on. */
  days: number;
  entryIds: string[];
  firstDay: DayKey;
  lastDay: DayKey;
  /** Mentioned in the last 7 days of the range. */
  recent: boolean;
};

const keep = (w: string, people: Set<string>) => w.length >= 3 && !/^\d+$/.test(w) && !STOP.has(w) && !FEELING_WORDS.has(w) && !people.has(w);

/** Content words and two-word phrases in a text, each once. */
export function phrasesOf(text: string, people: Set<string> = new Set()): Set<string> {
  const tokens = normalise(text);
  const out = new Set<string>();
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    if (w === BOUNDARY || !keep(w, people)) continue;
    out.add(w);
    const next = tokens[i + 1];
    if (next && next !== BOUNDARY && keep(next, people)) out.add(`${w} ${next}`);
  }
  return out;
}

const IRREGULAR: Record<string, string> = { ran: 'run', slept: 'sleep', went: 'go', gone: 'go', ate: 'eat', wrote: 'write', written: 'write', studied: 'study', studies: 'study' };

/** Folds forms of one word together ("ran", "runs", "running" -> "run"), so a topic is counted once. */
export function stem(word: string): string {
  if (IRREGULAR[word]) return IRREGULAR[word];
  let w = word;
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) w = w.slice(0, -1);
  if (w !== word && /([b-df-hj-np-tv-z])\1$/.test(w)) w = w.slice(0, -1); // running -> runn -> run
  return w;
}
const keyOf = (phrase: string) => phrase.split(' ').map(stem).join(' ');

export function repeatedThemes(entries: EntryWithTags[], from: DayKey, to: DayKey): Theme[] {
  const inRange = entries.filter((e) => e.day >= from && e.day <= to).sort((a, b) => a.day.localeCompare(b.day));
  const people = new Set(inRange.flatMap((e) => e.tags?.people ?? []).flatMap((p) => p.toLowerCase().split(' ')));
  const seen = new Map<string, { days: Set<DayKey>; entryIds: string[] }>();
  // Each folded key remembers how it was actually written, so the most used spelling is shown.
  const spellings = new Map<string, Map<string, number>>();
  for (const e of inRange) {
    const keys = new Set<string>();
    for (const p of phrasesOf([e.title, e.body].filter(Boolean).join('. '), people)) {
      const k = keyOf(p);
      const sp = spellings.get(k) ?? new Map<string, number>();
      sp.set(p, (sp.get(p) ?? 0) + 1);
      spellings.set(k, sp);
      keys.add(k);
    }
    for (const k of keys) {
      const s = seen.get(k) ?? { days: new Set<DayKey>(), entryIds: [] };
      s.days.add(e.day);
      s.entryIds.push(e.id);
      seen.set(k, s);
    }
  }
  const shown = (k: string) => [...(spellings.get(k) ?? new Map([[k, 1]]))].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0];
  const strong = [...seen].filter(([, s]) => s.days.size >= MIN_DAYS);
  const pairs = strong.filter(([p]) => p.includes(' '));
  // A word is dropped when a phrase containing it comes up almost as often ("hostel" inside "hostel food").
  const themes = strong.filter(([p, s]) => p.includes(' ') || !pairs.some(([q, t]) => q.split(' ').includes(p) && t.days.size >= 0.7 * s.days.size));
  const recentFrom = addDays(to, -6);
  return themes
    .map(([key, s]) => {
      const days = [...s.days].sort();
      return { phrase: shown(key), days: days.length, entryIds: s.entryIds, firstDay: days[0], lastDay: days[days.length - 1], recent: days[days.length - 1] >= recentFrom };
    })
    .sort((a, b) => b.days - a.days || Number(b.phrase.includes(' ')) - Number(a.phrase.includes(' ')) || a.phrase.localeCompare(b.phrase))
    .slice(0, MAX);
}
