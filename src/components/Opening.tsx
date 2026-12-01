import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, useColorScheme } from 'react-native';
import Animated, {
  makeMutable,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { curves, opening, reduceFade } from '@/theme/motionCurves';
import { fonts, type, useColors } from '@/theme/tokens';

const MARK = 120; // the splash's imageWidth in app.json
const WORDMARK_GAP = 14;
const WORDMARK_LINE = 48;
const TAGLINE_GAP = 4;
const TAGLINE_LINE = 22;
// The name and tagline hang under the mark; at the start the group sits low
// by half their height, so the mark is exactly where the native splash had it.
const START_OFFSET = (WORDMARK_GAP + WORDMARK_LINE + TAGLINE_GAP + TAGLINE_LINE) / 2;

/** 1 once the opening starts to fade, so the first page builds itself as it is revealed. */
export const appOpened = makeMutable(0);

// The opening screen, every cold start (Decision 0015). It takes over from the
// native splash frame for frame (same ground, same mark, same size), then the
// mark lifts and "Cicada" and "A journal that notices." rise in under it, and
// the whole screen fades away into Journal. It never takes touches once fading.
export function Opening() {
  const colors = useColors();
  const dark = useColorScheme() === 'dark';
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  const [fading, setFading] = useState(false);
  const lift = useSharedValue(0);
  const word = useSharedValue(0);
  const tag = useSharedValue(0);
  const shown = useSharedValue(1);

  const start = () => {
    // The opening's first frame matches the splash, so hiding it now is unseen.
    SplashScreen.hideAsync();
    const textIn = { duration: opening.textIn, easing: curves.out };
    if (reduced) {
      word.set(withTiming(1, reduceFade.in));
      tag.set(withTiming(1, reduceFade.in));
    } else {
      lift.set(withDelay(opening.liftDelay, withTiming(1, { ...opening.lift, easing: curves.out })));
      word.set(withDelay(opening.wordmarkDelay, withTiming(1, textIn)));
      tag.set(withDelay(opening.taglineDelay, withTiming(1, textIn)));
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setFading(true);
      appOpened.set(1);
      const finish = () => {
        'worklet';
        scheduleOnRN(setDone, true);
      };
      shown.set(withTiming(0, { duration: opening.fadeOut, easing: curves.out }, finish));
    }, opening.fadeAt);
    return () => clearTimeout(t);
  }, [shown]);

  const screen = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const group = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - lift.get()) * START_OFFSET }] }));
  const wordmark = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: (1 - word.get()) * opening.rise }],
  }));
  const tagline = useAnimatedStyle(() => ({
    opacity: tag.get(),
    transform: [{ translateY: (1 - tag.get()) * opening.rise }],
  }));

  if (done) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: colors.background }, screen]}
      pointerEvents={fading ? 'none' : 'auto'}
      accessibilityLabel="Cicada. A journal that notices."
      accessibilityElementsHidden={fading}
      importantForAccessibility={fading ? 'no-hide-descendants' : 'auto'}>
      <Animated.View style={[styles.group, group]}>
        <Image
          source={
            dark
              ? require('../../assets/images/splash-icon-dark.png')
              : require('../../assets/images/splash-icon.png')
          }
          style={styles.mark}
          onLoadEnd={start}
          accessibilityIgnoresInvertColors
        />
        <Animated.View style={wordmark}>
          <Text style={[styles.wordmark, { color: colors.text }]}>Cicada</Text>
        </Animated.View>
        <Animated.View style={tagline}>
          <Text style={[type.callout, styles.tagline, { color: colors.textSecondary }]}>A journal that notices.</Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  group: { alignItems: 'center' },
  mark: { width: MARK, height: MARK },
  wordmark: { fontFamily: fonts.wordmark, fontSize: 40, lineHeight: WORDMARK_LINE, letterSpacing: -0.4, marginTop: WORDMARK_GAP },
  tagline: { lineHeight: TAGLINE_LINE, marginTop: TAGLINE_GAP },
});
