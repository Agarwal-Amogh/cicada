import { type Href, usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/PressableScale';
import { slide } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, useColors } from '@/theme/tokens';

// The dock (Decisions 0013 and 0014, Board 3 4C): a Deep Ocean capsule at the
// bottom left with Journal and You, a cream knob sliding between them. The +
// sits at the right on the same line (WriteButton), where the thumb rests.
// The reader and the writing screen put their own bar in this same spot.
export const TAB_BAR_HEIGHT = 50;
export const TAB_WIDTH = 86;
const PAD = 4;
export const tabBarBottom = (insetBottom: number) => insetBottom + space.md;
/** Left edge of the dock, shared with the reader and writing bars. */
export const DOCK_SIDE = space.lg;

// "/" is the Journal tab at runtime; the generated route types leave it out.
export function AppTabs() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const onYou = usePathname().startsWith('/you');
  const x = useSharedValue(onYou ? TAB_WIDTH : 0);
  useEffect(() => {
    x.value = reduceMotion ? (onYou ? TAB_WIDTH : 0) : withTiming(onYou ? TAB_WIDTH : 0, slide);
  }, [onYou, reduceMotion, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <View
          // TabList's slot only takes a flat style object.
          style={StyleSheet.flatten([
            styles.bar,
            { bottom: tabBarBottom(insets.bottom), left: DOCK_SIDE + insets.left, backgroundColor: colors.dock },
          ])}
          accessibilityRole="tablist">
          <Animated.View style={[styles.knob, { backgroundColor: colors.knob }, knob]} />
          <TabTrigger name="index" href={'/' as Href} asChild>
            <TabButton label="Journal" />
          </TabTrigger>
          <TabTrigger name="you" href="/you" asChild>
            <TabButton label="You" />
          </TabTrigger>
        </View>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & { label: string };

function TabButton({ label, isFocused, onPress, onLongPress }: TabButtonProps) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      style={styles.tab}>
      <Text style={[styles.label, { color: isFocused ? colors.onKnob : colors.onDockSecondary }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    padding: PAD,
    borderRadius: radius.pill,
  },
  knob: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    width: TAB_WIDTH,
    height: TAB_BAR_HEIGHT - PAD * 2,
    borderRadius: radius.pill,
  },
  tab: { width: TAB_WIDTH, height: TAB_BAR_HEIGHT - PAD * 2, justifyContent: 'center', alignItems: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: 15 },
});
