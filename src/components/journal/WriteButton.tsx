import { router } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOCK_SIDE, TAB_BAR_HEIGHT, tabBarBottom } from '@/components/dock';
import { openFrom, type ViewRef } from '@/components/morph/origin';
import { requestAddHabit } from '@/habits/addHabitRequest';
import { PressableScale } from '@/components/PressableScale';
import { plusTurn } from '@/theme/motionCurves';
import { radius, useColors } from '@/theme/tokens';

const PLUS = 18;

// The +, a round accent button on the same line as the tab pill, at the
// right edge (Decision 0009). On Journal it writes: the writing page grows
// out of it (MorphScreen). On Habits it adds a habit. It shrinks away as the
// pages move to You, and grows back on the way out.
export function WriteButton({ progress, page }: { progress: SharedValue<number>; page: number }) {
  const hidden = page === 2;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const ref = useRef<ViewRef>(null);
  const shrink = useAnimatedStyle(() => {
    const v = progress.get();
    return {
      opacity: interpolate(v, [1.5, 2], [1, 0], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(v, [1, 2], [1, 0], Extrapolation.CLAMP) }],
    };
  });
  // On Habits the + turns a quarter-turn and a half into a ✕, the mark that
  // ticks a habit. It follows the swipe, so it turns as far as the page has moved.
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(progress.get(), [0, 1], [0, plusTurn], Extrapolation.CLAMP)}deg` }],
  }));
  const write = () =>
    page === 1
      ? requestAddHabit()
      : openFrom(
      ref.current,
      {
        radius: TAB_BAR_HEIGHT / 2,
        color: colors.accent,
        shape: 'circle',
        // The + mark, so the circle shrinking home lands as the + itself.
        face: (
          <View style={styles.button}>
            <PlusMark color={colors.onAccent} />
          </View>
        ),
      },
      () => router.push('/write'),
    );

  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      pointerEvents={hidden ? 'none' : 'auto'}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={hidden}
      style={[styles.spot, { bottom: tabBarBottom(insets.bottom), right: DOCK_SIDE + insets.right }, shrink]}>
      <PressableScale
        onPress={write}
        accessibilityRole="button"
        accessibilityLabel={page === 1 ? 'Add a habit' : 'Write an entry'}
        style={[styles.button, { backgroundColor: colors.accent }]}>
        <Animated.View style={turn}>
          <PlusMark color={colors.onAccent} />
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
}

/** A still copy of the + in its place, for a growing entry to land under. */
export function PlusFace() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.spot, { bottom: tabBarBottom(insets.bottom), right: DOCK_SIDE + insets.right }]}>
      <View style={[styles.button, { backgroundColor: colors.accent }]}>
        <PlusMark color={colors.onAccent} />
      </View>
    </View>
  );
}

/** The + drawn as two bars, so it turns about its true centre. */
function PlusMark({ color }: { color: string }) {
  return (
    <View style={styles.mark}>
      <View style={[styles.bar, { backgroundColor: color }]} />
      <View style={[styles.bar, styles.upright, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT },
  button: {
    width: TAB_BAR_HEIGHT,
    height: TAB_BAR_HEIGHT,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { width: PLUS, height: PLUS, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', width: PLUS, height: 2, borderRadius: 1 },
  upright: { transform: [{ rotate: '90deg' }] },
});
