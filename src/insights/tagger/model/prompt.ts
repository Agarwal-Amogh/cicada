import type { MemoryExample } from '../memory';
import type { TagFields } from '../types';
import { EMOTION_WORDS, TRIGGER_WORDS } from '../vocabulary';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

/** Entries longer than this are cut so the prompt fits the model's context window. */
export const MAX_ENTRY_CHARS = 2000;

/**
 * Worked examples, copied word for word from eval/gold.dev.json (dev set only,
 * never the held-out test set; prompt.test.ts checks both).
 */
export const EXAMPLES: { id: string; text: string; knownPeople: string[]; expected: TagFields }[] = [
  {
    id: 'd007',
    text: 'mock test mein 42/100 aaye, Aarav got 78. why am I like this',
    knownPeople: [],
    expected: { mood: -2, energy: -1, emotions: ['disappointed', 'sad', 'jealous'], triggers: ['exam', 'comparison'], people: ['Aarav'] },
  },
  {
    id: 'd008',
    text: "honestly not nervous about tomorrow's interview. prepared enough, whatever happens happens",
    knownPeople: [],
    expected: { mood: 1, energy: 0, emotions: ['calm', 'confident'], triggers: ['placements'], people: [] },
  },
  {
    id: 'd020',
    text: 'Dad and I argued about my career again. he wants govt job, I want design. dinner was silent',
    knownPeople: [],
    expected: { mood: -1, energy: -1, emotions: ['sad', 'frustrated'], triggers: ['family', 'disagreement'], people: ['Dad'] },
  },
  {
    id: 'd005',
    text: 'Library till 6. Dinner at mess.',
    knownPeople: [],
    expected: { mood: 0, energy: 0, emotions: [], triggers: [], people: [] },
  },
];

const INSTRUCTIONS = [
  'You tag short journal entries (English or Hinglish). Return JSON only, with exactly these keys:',
  'mood and energy: integers from -2 to 2 (0 when the entry is neutral or unclear).',
  `emotions: up to 5, only from: ${EMOTION_WORDS.join(', ')}.`,
  `triggers: up to 5, only from: ${TRIGGER_WORDS.join(', ')}.`,
  'people: names or relations (Mum, Dad, Didi, roommate...) written in the entry. Never invent a name.',
  'A negated feeling ("not nervous", "stressed nahi") does not count. Use empty lists when nothing fits.',
].join('\n');

function userTurn(text: string, knownPeople: string[]): string {
  const entry = text.length > MAX_ENTRY_CHARS ? `${text.slice(0, MAX_ENTRY_CHARS)}…` : text;
  const hint = knownPeople.length ? `People the writer has mentioned before: ${knownPeople.join(', ')}.\n` : '';
  return `${hint}Entry:\n${entry}`;
}

/**
 * The chat sent to the model: instructions, the worked examples, then the entry. The user's own
 * similar corrected entries (correction memory) come first; the fixed examples fill the rest. Past
 * entries are the user's text, so they stay in user turns, never in the system instructions.
 */
export function buildMessages(text: string, knownPeople: string[], memory: MemoryExample[] = []): ChatMessage[] {
  const examples = [
    ...memory.map((m) => ({ text: m.text, knownPeople: [] as string[], expected: m.expected })),
    ...EXAMPLES.slice(0, Math.max(0, EXAMPLES.length - memory.length)),
  ];
  return [
    { role: 'system', content: INSTRUCTIONS },
    ...examples.flatMap((ex): ChatMessage[] => [
      { role: 'user', content: userTurn(ex.text, ex.knownPeople) },
      { role: 'assistant', content: JSON.stringify(ex.expected) },
    ]),
    { role: 'user', content: userTurn(text, knownPeople) },
  ];
}

const list = (words: string[]) => ({ type: 'array', items: { type: 'string', enum: words }, maxItems: 5 });

/** JSON schema handed to llama.rn, which turns it into a grammar the output must follow. */
export const TAG_SCHEMA: object = {
  type: 'object',
  properties: {
    mood: { type: 'integer', minimum: -2, maximum: 2 },
    energy: { type: 'integer', minimum: -2, maximum: 2 },
    emotions: list(EMOTION_WORDS),
    triggers: list(TRIGGER_WORDS),
    people: { type: 'array', items: { type: 'string' }, maxItems: 5 },
  },
  required: ['mood', 'energy', 'emotions', 'triggers', 'people'],
  additionalProperties: false,
};

/** The first JSON object in the model's text, or null. The result is still untrusted (runOne validates it). */
export function parseModelOutput(text: string): Record<string, unknown> | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const v: unknown = JSON.parse(text.slice(start, end + 1));
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
