// Keyword similarity between journal entries, on the phone, with no model:
// meaningful words (Hinglish spellings unified, filler dropped), weighted so
// rare words count more than common ones (TF-IDF), compared by cosine. Used to
// find a user's past entries most like a new one. An embedding model can
// replace this later behind the same functions.
import { BOUNDARY, normalise } from '../rules/text';

const STOP = new Set([
  // English filler
  'a', 'an', 'the', 'and', 'or', 'but', 'so', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'about',
  'is', 'am', 'are', 'was', 'were', 'be', 'been', 'it', 'its', 'this', 'that', 'there', 'then', 'than',
  'i', 'im', 'me', 'my', 'we', 'our', 'you', 'he', 'she', 'they', 'them', 'his', 'her', 'their',
  'do', 'did', 'does', 'have', 'has', 'had', 'just', 'also', 'very', 'really', 'too', 'again', 'all', 'some',
  'today', 'day', 'got', 'get', 'went', 'go', 'like', 'up', 'out', 'what', 'when', 'how', 'if', 'no', 'not',
  // Hinglish filler
  'hai', 'hain', 'tha', 'thi', 'the', 'ho', 'hua', 'hui', 'ki', 'ka', 'ke', 'ko', 'se', 'ne', 'pe', 'par', 'mein',
  'main', 'mai', 'mujhe', 'mera', 'meri', 'aur', 'bhi', 'toh', 'to', 'kya', 'yeh', 'ye', 'woh', 'wo', 'aaj', 'kuch',
  'raha', 'rahi', 'rahe', 'gaya', 'gayi', 'kar', 'kiya', 'ek', 'yaar', 'nahi', 'na',
]);

/** The meaningful words of an entry, in order. */
export function terms(text: string): string[] {
  return normalise(text).filter((t) => t !== BOUNDARY && !STOP.has(t) && !/^\d+$/.test(t));
}

type Vector = Map<string, number>;
export type Doc = { id: string; text: string };
export type SimilarityIndex = { size: number; df: Map<string, number>; docs: { id: string; vec: Vector; norm: number }[] };

const idf = (index: Pick<SimilarityIndex, 'size' | 'df'>, term: string) =>
  Math.log((index.size + 1) / ((index.df.get(term) ?? 0) + 1)) + 1;

function vectorOf(words: string[], index: Pick<SimilarityIndex, 'size' | 'df'>): { vec: Vector; norm: number } {
  const tf = new Map<string, number>();
  for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
  const vec: Vector = new Map([...tf].map(([w, n]) => [w, n * idf(index, w)]));
  return { vec, norm: Math.sqrt([...vec.values()].reduce((a, x) => a + x * x, 0)) };
}

/** Indexes a set of entries; rebuild it whenever the set changes (a few thousand entries take milliseconds). */
export function buildIndex(docs: Doc[]): SimilarityIndex {
  const words = docs.map((d) => terms(d.text));
  const df = new Map<string, number>();
  for (const ws of words) for (const w of new Set(ws)) df.set(w, (df.get(w) ?? 0) + 1);
  const base = { size: docs.length, df };
  return { ...base, docs: docs.map((d, i) => ({ id: d.id, ...vectorOf(words[i], base) })) };
}

/** Entries most like `text`, best first: at most `k`, each scoring at least `minScore` (0..1). */
export function similar(index: SimilarityIndex, text: string, k = 5, minScore = 0.05): { id: string; score: number }[] {
  const q = vectorOf(terms(text), index);
  if (!q.norm) return [];
  return index.docs
    .map((d) => {
      let dot = 0;
      for (const [w, x] of q.vec) dot += x * (d.vec.get(w) ?? 0);
      return { id: d.id, score: d.norm ? dot / (q.norm * d.norm) : 0 };
    })
    .filter((r) => r.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
