// Cicada's fixed tag words. Synonyms are lower-case, already normalised
// (no apostrophes, Hinglish spellings as text.ts normalises them).

export type VocabWord = { word: string; mood: number; energy: number; synonyms: string[] };
export type TriggerWord = { word: string; synonyms: string[] };

// The 32 emotions: Cicada's 24 student-journal words plus 8 families from the
// team's emotion taxonomy (jealous, scared, confident, ashamed, confused,
// surprised, hurt, nostalgic). The taxonomy's finer words are synonyms of the
// closest tag, so patterns still have enough days to compare. Words that
// misfire in everyday writing ("alarm", "interest", "wonder", "doubt") are left out.
export const EMOTIONS: VocabWord[] = [
  { word: 'happy', mood: 1.5, energy: 0.5, synonyms: ['happy', 'glad', 'good day', 'great day', 'khush', 'khushi', 'mast', 'maza aaya', 'mazaa aaya', 'joy', 'joyful', 'delight', 'delighted', 'amused', 'cheerful', 'bliss', 'blissful', 'euphoric', 'elated', 'jubilant', 'enjoyed', 'satisfied', 'triumphant', 'went well', 'so much fun', 'fun', 'laughed', 'smiling', 'full heart', 'best day', 'best night', 'paisa vasool', 'mazaa'] },
  { word: 'calm', mood: 1, energy: -0.5, synonyms: ['calm', 'peaceful', 'relaxed', 'chill', 'shanti', 'serene', 'tranquil', 'content', 'at peace', 'sukoon', 'sukoon mila', 'sab theek', 'sorted'] },
  { word: 'relieved', mood: 1, energy: 0, synonyms: ['relieved', 'relief', 'finally done', 'can breathe again', 'finally finished', 'khatam'] },
  { word: 'proud', mood: 1.5, energy: 0.5, synonyms: ['proud', 'nailed it', 'garv', 'accomplished', 'i did it'] },
  { word: 'grateful', mood: 1.5, energy: 0, synonyms: ['grateful', 'thankful', 'blessed', 'shukr', 'gratitude', 'appreciative', 'lifesaver', 'so sweet'] },
  { word: 'hopeful', mood: 1, energy: 0.5, synonyms: ['hopeful', 'optimistic', 'looking forward', 'ummeed', 'fingers crossed', 'hopefully'] },
  { word: 'excited', mood: 1.5, energy: 1.5, synonyms: ['excited', 'cant wait', 'pumped', 'thrilled', 'eager', 'enthusiastic', 'exhilarated'] },
  { word: 'energetic', mood: 1, energy: 1.5, synonyms: ['energetic', 'energised', 'energized', 'full of energy', 'felt light', 'fresh', 'unstoppable'] },
  { word: 'motivated', mood: 1, energy: 1, synonyms: ['motivated', 'josh', 'determined', 'inspired', 'driven'] },
  { word: 'focused', mood: 0.5, energy: 0.5, synonyms: ['focused', 'in the zone', 'deep work', 'concentrated', 'productive', 'straight padha'] },
  { word: 'loved', mood: 1.5, energy: 0, synonyms: ['loved', 'cared for', 'pyaar', 'affection', 'adored', 'cherished'] },
  { word: 'confident', mood: 1, energy: 0.5, synonyms: ['confident', 'confidence', 'brave', 'empowered', 'self assured'] },
  { word: 'surprised', mood: 0.5, energy: 1, synonyms: ['surprised', 'astonished', 'amazed', 'shocked', 'cant believe', 'hairaan'] },
  { word: 'nostalgic', mood: 0, energy: -0.5, synonyms: ['nostalgic', 'nostalgia', 'purane din', 'old days', 'miss those days'] },
  { word: 'anxious', mood: -1, energy: 0.5, synonyms: ['anxious', 'nervous', 'worried', 'worry', 'tension', 'tense', 'ghabrahat', 'panic', 'panicking', 'anxiety', 'apprehensive', 'insecure', 'uneasy', 'overthinking', 'mind wont stop', 'cant stop thinking'] },
  { word: 'scared', mood: -1.5, energy: 1, synonyms: ['scared', 'afraid', 'fear', 'terrified', 'frightened', 'dread', 'dreading', 'horrified', 'darr', 'dar lag', 'dar gaya', 'dar gayi'] },
  { word: 'stressed', mood: -1, energy: 0.5, synonyms: ['stressed', 'stress', 'pressure'] },
  { word: 'overwhelmed', mood: -1.5, energy: 0, synonyms: ['overwhelmed', 'too much', 'drowning', 'sab kuch ek saath', 'helpless', 'powerless'] },
  { word: 'sad', mood: -1.5, energy: -1, synonyms: ['sad', 'feeling low', 'felt low', 'feeling down', 'felt down', 'upset', 'cried', 'crying', 'dukhi', 'udaas', 'rona aaya', 'sorrow', 'grief', 'grieving', 'melancholy', 'miserable', 'heartache', 'dejected', 'despair', 'hopeless', 'gloomy', 'discouraged', 'mood off', 'feel like garbage', 'heavy heart'] },
  { word: 'hurt', mood: -1.5, energy: -0.5, synonyms: ['hurt', 'betrayed', 'heartbroken', 'heartbreak', 'bura laga', 'dil toot'] },
  { word: 'lonely', mood: -1.5, energy: -0.5, synonyms: ['lonely', 'felt alone', 'all alone', 'left out', 'akela', 'akeli', 'isolated', 'abandoned', 'alienated', 'homesick', 'missing home', 'disconnected'] },
  { word: 'disappointed', mood: -1, energy: -0.5, synonyms: ['disappointed', 'disappointment', 'let down', 'expected more', 'disillusioned', 'dismayed', 'went badly', 'bura gaya', 'rejected', 'got rejected'] },
  { word: 'confused', mood: -0.5, energy: 0, synonyms: ['confused', 'confusing', 'unsure', 'uncertain', 'puzzled', 'samajh nahi aa raha'] },
  { word: 'jealous', mood: -1, energy: 0.5, synonyms: ['jealous', 'jealousy', 'envy', 'envious', 'jalan', 'jal raha', 'jal rahi', 'possessive'] },
  { word: 'ashamed', mood: -1.5, energy: -0.5, synonyms: ['ashamed', 'shame', 'embarrassed', 'embarrassing', 'humiliated', 'sharam', 'sharminda', 'useless', 'worthless', 'not good enough'] },
  { word: 'frustrated', mood: -1, energy: 0.5, synonyms: ['frustrated', 'frustrating', 'frustration', 'stuck', 'fed up', 'pareshan', 'pagal ho', 'what a day', 'there goes'] },
  { word: 'irritated', mood: -1, energy: 0.5, synonyms: ['irritated', 'irritate', 'irritation', 'annoyed', 'annoyance', 'snapped', 'short temper', 'chidchida', 'chid', 'exasperated', 'aggravated', 'kill me', 'drama'] },
  { word: 'angry', mood: -1.5, energy: 1, synonyms: ['angry', 'furious', 'fury', 'rage', 'mad at', 'gussa', 'shouted', 'yelled', 'resentful', 'resentment', 'hostile', 'outraged', 'bitter', 'hate', 'hatred'] },
  { word: 'guilty', mood: -1, energy: -0.5, synonyms: ['guilty', 'guilt', 'regret', 'shouldnt have', 'should not have', 'remorse', 'my fault', 'feel awful', 'instead of studying'] },
  { word: 'tired', mood: -0.5, energy: -1, synonyms: ['tired', 'sleepy', 'thak', 'thaka', 'thaki', 'neend', 'drained', 'weary', 'no sleep', 'need sleep', 'neend nahi aa rahi', 'sleepless'] },
  { word: 'exhausted', mood: -1, energy: -2, synonyms: ['exhausted', 'burnt out', 'burned out', 'burnout', 'dead tired', 'wiped out', 'bahut thak', 'brain fried', 'fried', 'killing me'] },
  { word: 'bored', mood: -0.5, energy: -1, synonyms: ['bored', 'boring', 'bore', 'nothing to do', 'apathetic', 'indifferent', 'listless'] },
];

export const TRIGGERS: TriggerWord[] = [
  { word: 'deadline', synonyms: ['deadline', 'deadlines', 'due tomorrow', 'due today', 'submission', 'assignment', 'assignments', 'eod', 'due'] },
  { word: 'exam', synonyms: ['exam', 'exams', 'quiz', 'midsem', 'midsems', 'endsem', 'endsems', 'viva', 'finals', 'mock test', 'result', 'cgpa'] },
  { word: 'late night', synonyms: ['late night', 'till 2', 'till 3', 'till 4', '2 am', '3 am', '2am', '3am', 'couldnt sleep', 'could not sleep', 'raat bhar', 'no sleep', 'sleepless', 'neend nahi', '1am', '4am', '1 baje', '2 baje', '3 baje', 'midnight'] },
  { word: 'family', synonyms: ['family', 'parents', 'ghar wale', 'gharwale', 'relatives', 'ghar pe', 'ghar se', 'ghar mein', 'mummy', 'papa', 'maa', 'shaadi'] },
  { word: 'placements', synonyms: ['placement', 'placements', 'interview', 'interviews', 'resume', 'offer letter', 'placed', 'shortlist', 'final round'] },
  { word: 'noise', synonyms: ['noise', 'noisy', 'loud', 'shor', 'snores', 'snoring', 'blasting'] },
  { word: 'disagreement', synonyms: ['argument', 'argued', 'fight', 'fought', 'disagreement', 'jhagda', 'ladai', 'fighting', 'behes', 'heated'] },
  { word: 'money', synonyms: ['money', 'broke', 'rent', 'fees', 'paisa', 'paise', 'salary', 'expenses', 'cash', 'wallet', 'budget'] },
  { word: 'health', synonyms: ['sick', 'fever', 'headache', 'doctor', 'bimaar', 'gym', 'surgery', 'diet', 'dentist', 'pain', 'dard', 'stomach'] },
  { word: 'social media', synonyms: ['instagram', 'insta', 'reels', 'twitter', 'youtube', 'social media', 'doomscrolling', 'scrolling', 'scrolled', 'linkedin', 'group chat'] },
  { word: 'relationship', synonyms: ['boyfriend', 'girlfriend', 'breakup', 'broke up', 'crush', 'relationship'] },
  { word: 'work', synonyms: ['work', 'office', 'meeting', 'meetings', 'shift', 'manager', 'internship', 'job'] },
  { word: 'commute', synonyms: ['traffic', 'metro', 'commute', 'bus', 'broke down'] },
  { word: 'comparison', synonyms: ['compared', 'comparing', 'everyone else', 'sharma ji', 'behind everyone', 'behind', 'peeche', 'sab placed'] },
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
