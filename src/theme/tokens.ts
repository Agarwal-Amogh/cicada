import { useColorScheme } from 'react-native';

// Cicada's design tokens. Screens take colours, type, spacing and radii from
// here, never raw values. Colour base from vault Decision 0014: Cream
// #EEE8DF, Beige #C4BCB0 and Deep Ocean #2C365A. Mood is one green in five
// shades (moodColor below), darker for a better day.

const light = {
  /** The cream ground. */
  background: '#EEE8DF',
  /** Reading and writing pages: a lighter cream. */
  page: '#F4F0E9',
  /** Cards: near-white cream, so each card stands off the ground. */
  surface: '#FFFDF9',
  /** Small boxes inside cards, quiet buttons, days not kept. */
  elevated: '#E4DDD2',
  text: '#1F2744',
  textSecondary: '#645F57',
  line: '#DDD5C9',
  /** Deep Ocean: +, ✓, the dock, insights. */
  accent: '#2C365A',
  onAccent: '#EEE8DF',
  accentTint: 'rgba(44, 54, 90, 0.07)',
  /** The floating dock and its sliding knob. */
  dock: '#2C365A',
  onDock: '#EEE8DF',
  onDockSecondary: '#A9B0C8',
  knob: '#EEE8DF',
  onKnob: '#2C365A',
  /** The soft wash behind the You header. */
  wash: '#E2D9CA',
  wash2: '#D9DDE9',
  /** A faint ring that keeps the palest mood dot visible. */
  moodRing: 'rgba(31, 39, 68, 0.10)',
  scrim: 'rgba(20, 24, 38, 0.32)',
  shadow: '#141826',
  /** Only for actions that destroy something for good. */
  danger: '#B3362B',
  onDanger: '#FFFFFF',
  /** Mind map circles (Decision 0020). Emotion uses a mood shade; these two sit beside it. */
  mindCognition: '#CDD3E4',
  mindRhythm: '#DCCDB4',
};

const dark: typeof light = {
  // Three clear steps (the first dark version "felt the same colour"):
  // near-black ground, lifted navy cards, lighter boxes inside them.
  background: '#0B0F1C',
  page: '#0F1424',
  surface: '#1C2339',
  elevated: '#2A3250',
  text: '#EEE8DF',
  textSecondary: '#AAA599',
  line: '#2D3553',
  accent: '#EEE8DF',
  onAccent: '#2C365A',
  accentTint: 'rgba(238, 232, 223, 0.09)',
  // The dock flips to cream: the mirror of light mode.
  dock: '#EEE8DF',
  onDock: '#2C365A',
  onDockSecondary: '#7C8096',
  knob: '#2C365A',
  onKnob: '#EEE8DF',
  wash: '#1C2440',
  wash2: '#23263A',
  moodRing: 'rgba(238, 232, 223, 0.12)',
  scrim: 'rgba(0, 0, 0, 0.50)',
  shadow: '#000000',
  danger: '#FF8A7F',
  onDanger: '#1A0503',
  mindCognition: '#2E3756',
  mindRhythm: '#3A3528',
};

export const palettes = { dark, light } as const;
export type Palette = typeof light;

export function useColors(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Mood shades, Rough (index 0) to Great (index 4): one green, darker for a better day. */
export const moodShades = {
  light: ['#D3DCCF', '#AEC3AD', '#86A68C', '#5C8666', '#36603F'],
  dark: ['#33413A', '#4D6754', '#6D9077', '#93B79E', '#BFDCC6'],
} as const;

export const MOOD_LABELS = ['Rough', 'Low', 'Okay', 'Good', 'Great'] as const;

/** A mood on the tag scale (-2..2, may be fractional) to its shade index, 0..4. */
export function moodLevel(mood: number): number {
  return Math.max(0, Math.min(4, Math.round(mood + 2)));
}

/** The shade for a mood on the tag scale (-2..2). */
export function useMoodColor(): (mood: number) => string {
  const shades = moodShades[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (mood: number) => shades[moodLevel(mood)];
}

// Fonts loaded in app/_layout.tsx. Android needs one family per weight.
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  read: 'Newsreader_400Regular',
  readMedium: 'Newsreader_500Medium',
  // The brand's display face (Decision 0015): big titles only, never body text.
  display: 'Fraunces_600SemiBold',
  // The "Cicada" wordmark.
  wordmark: 'Fraunces_500Medium_Italic',
} as const;

// Type scale, after Apple's text styles. Entry text uses the reading face.
export const type = {
  /** Every page's title (Journal, Habits, a You section, Recently Deleted…): one size everywhere. */
  // Fraunces' g, p and y reach about 1.23× the size below the top of the line, so
  // a tighter line height cuts their tails off on Android.
  largeTitle: { fontFamily: fonts.display, fontSize: 38, lineHeight: 48, letterSpacing: -0.2 },
  /** The one short line under a page title. */
  subtitle: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  /** A card's title ("Then & now.", "Your energy balance."). */
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  headline: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  entry: { fontFamily: fonts.read, fontSize: 18, lineHeight: 27 },
  entrySmall: { fontFamily: fonts.read, fontSize: 16, lineHeight: 23 },
  /** Words on a home card (the "kept" look): the UI face, not the reading face. */
  cardText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20 },
  callout: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.6 },
  /** The big date on the calendar page. */
  bigDate: { fontFamily: fonts.display, fontSize: 76, lineHeight: 80, letterSpacing: -1.5 },
  /** Big numbers on You. */
  stat: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;

export const motion = {
  pressScale: 0.97, // the press squish
  pressDelay: 130, // ms a touch waits before squishing, so a scroll never squishes a card
} as const;
