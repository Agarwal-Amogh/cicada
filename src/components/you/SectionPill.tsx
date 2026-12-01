import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { slide } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const PAD = 4;

// The pill that picks a section on You (Overview, Patterns, People, Growth):
// a cream knob slides under the chosen one on `slide`, like the dock's
// Journal and You, and each label turns as the knob passes under it.
export function SectionPill<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const [width, setWidth] = useState(0);
  const at = tabs.findIndex((t) => t.id === value);
  const x = useSharedValue(at);
  useEffect(() => {
    x.set(reduceMotion ? at : withTiming(at, slide));
  }, [at, reduceMotion, x]);

  const tabWidth = width > 0 ? (width - PAD * 2) / tabs.length : 0;
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * tabWidth }] }));

  return (
    <View
      style={[styles.pill, { backgroundColor: colors.dock }]}
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tabWidth > 0 && (
        <Animated.View style={[styles.knob, { width: tabWidth, backgroundColor: colors.knob }, knob]} />
      )}
      {tabs.map((t, i) => (
        <PressableScale
          key={t.id}
          onPress={() => onChange(t.id)}
          accessibilityRole="tab"
          accessibilityState={{ selected: t.id === value }}
          style={styles.tab}>
          <Label text={t.label} index={i} x={x} />
        </PressableScale>
      ))}
    </View>
  );
}

function Label({ text, index, x }: { text: string; index: number; x: SharedValue<number> }) {
  const colors = useColors();
  const tint = useAnimatedStyle(() => {
    const near = 1 - Math.min(1, Math.abs(x.get() - index));
    return { color: interpolateColor(near, [0, 1], [colors.onDock, colors.onKnob]) };
  });
  return <Animated.Text style={[type.callout, styles.label, tint]}>{text}</Animated.Text>;
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', borderRadius: radius.pill, padding: PAD, marginBottom: space.xs },
  knob: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: radius.pill },
  tab: { flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderRadius: radius.pill },
  label: { fontFamily: fonts.semibold },
});
