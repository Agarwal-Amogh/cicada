// Cicada's fixed tag words. Synonyms are lower-case, already normalised
// (no apostrophes, Hinglish spellings as text.ts normalises them).

export type VocabWord = { word: string; mood: number; energy: number; synonyms: string[] };
export type TriggerWord = { word: string; synonyms: string[] };

export const EMOTIONS: VocabWord[] = [
  { word: 'happy', mood: 1.5, energy: 0.5, synonyms: ['happy', 'glad', 'good day', 'great day', 'khush', 'mast', 'maza aaya', 'mazaa aaya'] },
  { word: 'calm', mood: 1, energy: -0.5, synonyms: ['calm', 'peaceful', 'relaxed', 'chill', 'shanti'] },
  { word: 'relieved', mood: 1, energy: 0, synonyms: ['relieved', 'relief', 'finally done', 'sukoon'] },
  { word: 'proud', mood: 1.5, energy: 0.5, synonyms: ['proud', 'nailed it', 'garv'] },
  { word: 'grateful', mood: 1.5, energy: 0, synonyms: ['grateful', 'thankful', 'blessed', 'shukr'] },
  { word: 'hopeful', mood: 1, energy: 0.5, synonyms: ['hopeful', 'optimistic', 'looking forward', 'ummeed'] },
  { word: 'excited', mood: 1.5, energy: 1.5, synonyms: ['excited', 'cant wait', 'pumped', 'thrilled'] },
  { word: 'energetic', mood: 1, energy: 1.5, synonyms: ['energetic', 'energised', 'energized', 'full of energy', 'felt light', 'fresh'] },
  { word: 'motivated', mood: 1, energy: 1, synonyms: ['motivated', 'productive', 'josh'] },
  { word: 'focused', mood: 0.5, energy: 0.5, synonyms: ['focused', 'in the zone', 'deep work', 'concentrated'] },
  { word: 'loved', mood: 1.5, energy: 0, synonyms: ['loved', 'cared for', 'pyaar'] },
  { word: 'anxious', mood: -1, energy: 0.5, synonyms: ['anxious', 'nervous', 'worried', 'worry', 'tension', 'tense', 'ghabrahat', 'dar lag', 'panic', 'panicking'] },
  { word: 'stressed', mood: -1, energy: 0.5, synonyms: ['stressed', 'stress', 'pressure'] },
  { word: 'overwhelmed', mood: -1.5, energy: 0, synonyms: ['overwhelmed', 'too much', 'drowning', 'sab kuch ek saath'] },
  { word: 'sad', mood: -1.5, energy: -1, synonyms: ['sad', 'feeling low', 'felt low', 'feeling down', 'felt down', 'upset', 'cried', 'crying', 'dukhi', 'udaas', 'rona aaya'] },
  { word: 'lonely', mood: -1.5, energy: -0.5, synonyms: ['lonely', 'felt alone', 'all alone', 'left out', 'akela', 'akeli'] },
  { word: 'disappointed', mood: -1, energy: -0.5, synonyms: ['disappointed', 'let down', 'expected more'] },
  { word: 'frustrated', mood: -1, energy: 0.5, synonyms: ['frustrated', 'frustrating', 'stuck', 'fed up', 'pareshan'] },
  { word: 'irritated', mood: -1, energy: 0.5, synonyms: ['irritated', 'irritate', 'annoyed', 'snapped', 'short temper', 'chidchida', 'chid'] },
  { word: 'angry', mood: -1.5, energy: 1, synonyms: ['angry', 'furious', 'mad at', 'gussa', 'shouted', 'yelled'] },
  { word: 'guilty', mood: -1, energy: -0.5, synonyms: ['guilty', 'guilt', 'regret', 'shouldnt have', 'should not have'] },
  { word: 'tired', mood: -0.5, energy: -1, synonyms: ['tired', 'sleepy', 'thak', 'thaka', 'thaki', 'neend', 'drained'] },
  { word: 'exhausted', mood: -1, energy: -2, synonyms: ['exhausted', 'burnt out', 'burned out', 'dead tired', 'wiped out', 'bahut thak'] },
  { word: 'bored', mood: -0.5, energy: -1, synonyms: ['bored', 'boring', 'bore', 'nothing to do'] },
];

export const TRIGGERS: TriggerWord[] = [
  { word: 'deadline', synonyms: ['deadline', 'deadlines', 'due tomorrow', 'due today', 'submission', 'assignment', 'assignments'] },
  { word: 'exam', synonyms: ['exam', 'exams', 'quiz', 'midsem', 'midsems', 'endsem', 'endsems', 'viva', 'finals'] },
  { word: 'late night', synonyms: ['late night', 'till 2', 'till 3', 'till 4', '2 am', '3 am', '2am', '3am', 'couldnt sleep', 'could not sleep', 'raat bhar'] },
  { word: 'family', synonyms: ['family', 'parents', 'ghar wale', 'gharwale', 'relatives'] },
  { word: 'placements', synonyms: ['placement', 'placements', 'interview', 'interviews', 'internship', 'resume', 'offer letter'] },
  { word: 'noise', synonyms: ['noise', 'noisy', 'loud', 'shor'] },
  { word: 'disagreement', synonyms: ['argument', 'argued', 'fight', 'fought', 'disagreement', 'jhagda', 'ladai'] },
  { word: 'money', synonyms: ['money', 'broke', 'rent', 'fees', 'paisa', 'paise', 'salary', 'expenses'] },
  { word: 'health', synonyms: ['sick', 'fever', 'headache', 'doctor', 'bimaar'] },
  { word: 'social media', synonyms: ['instagram', 'insta', 'reels', 'twitter', 'youtube', 'social media', 'doomscrolling', 'scrolling', 'scrolled'] },
  { word: 'relationship', synonyms: ['boyfriend', 'girlfriend', 'breakup', 'broke up', 'crush', 'relationship'] },
  { word: 'work', synonyms: ['work', 'office', 'meeting', 'meetings', 'shift', 'manager'] },
  { word: 'commute', synonyms: ['traffic', 'metro', 'commute', 'bus'] },
  { word: 'comparison', synonyms: ['compared', 'comparing', 'everyone else', 'sharma ji', 'behind everyone'] },
  { word: 'travel', synonyms: ['travel', 'trip', 'flight', 'train', 'journey', 'packing'] },
];

export const EMOTION_WORDS = EMOTIONS.map((e) => e.word);
export const TRIGGER_WORDS = TRIGGERS.map((t) => t.word);

const clean = (s: string) => s.toLowerCase().replace(/'/g, '').replace(/\s+/g, ' ').trim();
const emotionBySynonym = new Map(EMOTIONS.flatMap((e) => [[e.word, e.word], ...e.synonyms.map((s) => [s, e.word])] as [string, string][]));
const triggerBySynonym = new Map(TRIGGERS.flatMap((t) => [[t.word, t.word], ...t.synonyms.map((s) => [s, t.word])] as [string, string][]));

/** The canonical emotion for a word or synonym, or null. */
export function toEmotion(s: string): string | null {
  return emotionBySynonym.get(clean(s)) ?? null;
}

/** The canonical trigger for a word or synonym, or null. */
export function toTrigger(s: string): string | null {
  return triggerBySynonym.get(clean(s)) ?? null;
}
