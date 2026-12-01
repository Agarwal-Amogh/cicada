import { usePreventRemove } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { push, reduceFade } from '@/theme/motionCurves';
import { useColors } from '@/theme/tokens';

// A screen that slides in from the right over the one below (Motion: `push`),
// and slides back out on any way of leaving (Back, a back button), then goes.
// Only transform and opacity move (rule 16). The page below dims as this one
// covers it, following the same progress (rule 8).
//
// The route needs `presentation: 'transparentModal'` and `animation: 'none'`,
// like MorphScreen, so the screen below stays visible.
export function SlideScreen({ children }: { children: ReactNode }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  const [leaving, setLeaving] = useState(false);
  const repeatRef = useRef<(() => void) | null>(null);
  const release = () => {
    const repeat = repeatRef.current;
    repeatRef.current = null;
    repeat?.();
  };

  useEffect(() => {
    p.set(withTiming(1, reduced ? reduceFade.in : push.in));
  }, [p, reduced]);

  usePreventRemove(!leaving, ({ repeat }) => {
    repeatRef.current = repeat;
    setLeaving(true);
    Keyboard.dismiss();
    const done = () => {
      'worklet';
      scheduleOnRN(release);
    };
    p.set(withTiming(0, reduced ? reduceFade.out : push.out, done));
  });

  const page = useAnimatedStyle(() => (reduced ? { opacity: p.get() } : { transform: [{ translateX: (1 - p.get()) * width }] }));
  const dim = useAnimatedStyle(() => ({ opacity: p.get() * push.dim }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, dim]} />
      <Animated.View
        style={[StyleSheet.absoluteFill, page]}
        pointerEvents={leaving ? 'none' : 'auto'}
        importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={leaving}>
        {children}
      </Animated.View>
    </View>
  );
}
