import { StyleSheet } from 'react-native';

import { fonts } from '@/theme/tokens';

// Shared look for the You sections (after the "editorial" mockups): a small-caps
// label, a big title ending in a full stop, an italic line under it, and one
// muted colour per feeling, so a feeling looks the same in every card.

const FEELING: Record<string, string> = {
  happy: '#D9BE85', calm: '#A9BFA6', relieved: '#B7CDB4', proud: '#C9B27A', grateful: '#D4B48C', hopeful: '#B9C79A',
  excited: '#E0B07A', energetic: '#D6A36A', motivated: '#BFA46E', focused: '#9FB5A9', loved: '#D9A8A0', confident: '#B5B98A',
  surprised: '#C9C08E', nostalgic: '#C4B0C9',
  anxious: '#AEB8CC', scared: '#A3AEC6', stressed: '#B9A7C4', overwhelmed: '#B3A1BE', sad: '#9FB0C8', hurt: '#C99D9A',
  lonely: '#A8B3C4', disappointed: '#B8A9A0', confused: '#BBB4C9', jealous: '#B9B28F', ashamed: '#C2A7A9',
  frustrated: '#C9A094', irritated: '#C9A99A', angry: '#C48F86', guilty: '#BBA3B8', tired: '#C1AFC6', exhausted: '#B49FBC',
  bored: '#BDB8AE',
};

/** Ink that reads on every feeling colour, in light and dark mode. */
export const ON_FEELING = '#1F2744';
export const KIND_COLOR = { person: '#A3B8D2', trigger: '#D8C3A0', habit: '#A9BFA6' } as const;
export const GOOD = '#5C8666';
export const HARD = '#B0705F';

export const feelingColor = (emotion: string) => FEELING[emotion] ?? '#C8C0B4';
export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const look = StyleSheet.create({
  // A card's title: the same as type.title, so every card heading matches.
  bigTitle: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  italic: { fontFamily: fonts.read, fontSize: 16, lineHeight: 23, fontStyle: 'italic' },
});
