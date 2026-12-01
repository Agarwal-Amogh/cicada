import { router } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Extrapolation, interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOCK_SIDE, TAB_BAR_HEIGHT, tabBarBottom } from '@/components/dock';
import { openFrom, type ViewRef } from '@/components/morph/origin';
import { requestAddHabit } from '@/habits/addHabitRequest';
import { PressableScale } from '@/components/PressableScale';
import { fonts, radius, useColors } from '@/theme/tokens';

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
            <Text style={[styles.plus, { color: colors.onAccent }]}>+</Text>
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
        <Text style={[styles.plus, { color: colors.onAccent }]}>+</Text>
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
        <Text style={[styles.plus, { color: colors.onAccent }]}>+</Text>
      </View>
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
  plus: { fontFamily: fonts.regular, fontSize: 28, lineHeight: 32, marginTop: -2 },
});
