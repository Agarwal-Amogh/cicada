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

export function repeatedThemes(entries: EntryWithTags[], from: DayKey, to: DayKey): Theme[] {
  const inRange = entries.filter((e) => e.day >= from && e.day <= to).sort((a, b) => a.day.localeCompare(b.day));
  const people = new Set(inRange.flatMap((e) => e.tags?.people ?? []).flatMap((p) => p.toLowerCase().split(' ')));
  const seen = new Map<string, { days: Set<DayKey>; entryIds: string[] }>();
  for (const e of inRange) {
    for (const p of phrasesOf([e.title, e.body].filter(Boolean).join('. '), people)) {
      const s = seen.get(p) ?? { days: new Set<DayKey>(), entryIds: [] };
      s.days.add(e.day);
      s.entryIds.push(e.id);
      seen.set(p, s);
    }
  }
  const strong = [...seen].filter(([, s]) => s.days.size >= MIN_DAYS);
  const pairs = strong.filter(([p]) => p.includes(' '));
  // A word is dropped when a phrase containing it comes up almost as often ("hostel" inside "hostel food").
  const themes = strong.filter(([p, s]) => p.includes(' ') || !pairs.some(([q, t]) => q.split(' ').includes(p) && t.days.size >= 0.7 * s.days.size));
  const recentFrom = addDays(to, -6);
  return themes
    .map(([phrase, s]) => {
      const days = [...s.days].sort();
      return { phrase, days: days.length, entryIds: s.entryIds, firstDay: days[0], lastDay: days[days.length - 1], recent: days[days.length - 1] >= recentFrom };
    })
    .sort((a, b) => b.days - a.days || Number(b.phrase.includes(' ')) - Number(a.phrase.includes(' ')) || a.phrase.localeCompare(b.phrase))
    .slice(0, MAX);
}
