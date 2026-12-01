import { type Href, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import { openFrom, type ViewRef } from '@/components/morph/origin';
import { PressableScale } from '@/components/PressableScale';
import type { System, SystemId, Tie } from '@/mindMap/types';
import { drift } from '@/theme/motionCurves';
import { fonts, type, useColors, useMoodColor } from '@/theme/tokens';

const HEIGHT = 250;
// Where each system sits, as a share of the width and in points down.
const SPOT: Record<SystemId, { x: number; y: number; phase: number }> = {
  emotion: { x: 0.26, y: 74, phase: 0 },
  cognition: { x: 0.74, y: 80, phase: 0.37 },
  rhythm: { x: 0.5, y: 184, phase: 0.71 },
};

// Your three systems (Board 7, 1A), straight on the page (founder,
// 2026-12-02): a circle each, bigger the more you write about it, with a line
// between two systems as thick as their tie. The circles drift very slowly
// (Motion: `drift`). Tap one and its page grows out of it.
export function SystemsMap({ systems, ties, active }: { systems: System[]; ties: Tie[]; active: boolean }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const clock = useSharedValue(0);

  // The drift holds still while a page is open over You, and carries on from
  // the same spot after, so a page shrinks back onto the circle it came from.
  useEffect(() => {
    if (reduced || !active) {
      cancelAnimation(clock);
      return;
    }
    const from = clock.get() % 1;
    clock.set(from);
    clock.set(withRepeat(withTiming(from + 1, { duration: drift.period, easing: Easing.linear }), -1, false));
  }, [clock, reduced, active]);

  const scale = Math.min(1, width / 320);
  const fill: Record<SystemId, string> = { emotion: moodColor(-1), cognition: colors.mindCognition, rhythm: colors.mindRhythm };
  const place = (id: SystemId) => ({ x: SPOT[id].x * width, y: SPOT[id].y });
  const size = (s: System) => Math.round((60 + s.weight * 40) * Math.max(0.8, scale));

  return (
    <View style={{ height: HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <>
          <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
            {ties.map((t) => {
              const a = place(t.a);
              const b = place(t.b);
              return (
                <Line
                  key={`${t.a}-${t.b}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={colors.accent}
                  strokeOpacity={0.4}
                  strokeWidth={1 + t.strength * 3}
                  strokeLinecap="round"
                />
              );
            })}
          </Svg>
          {systems.map((s) => (
            <Node key={s.id} system={s} size={size(s)} at={place(s.id)} color={fill[s.id]} clock={clock} phase={SPOT[s.id].phase} />
          ))}
        </>
      )}
    </View>
  );
}

function Node({
  system,
  size,
  at,
  color,
  clock,
  phase,
}: {
  system: System;
  size: number;
  at: { x: number; y: number };
  color: string;
  clock: SharedValue<number>;
  phase: number;
}) {
  const ref = useRef<ViewRef>(null);
  const anim = useAnimatedStyle(() => {
    const a = (clock.get() + phase) * Math.PI * 2;
    return { transform: [{ translateX: Math.cos(a) * drift.reach }, { translateY: Math.sin(a) * drift.reach }] };
  });
  const to = { pathname: '/mind/[page]', params: { page: 'system', sys: system.id } } as unknown as Href;
  // The page grows out of this circle and shrinks back into it carrying the
  // circle's words, so it lands as the circle itself (as a Journal card does).
  const open = () =>
    openFrom(ref.current, { radius: size / 2, color, shape: 'card', face: <Face system={system} size={size} /> }, () => router.push(to));
  return (
    <Animated.View style={[styles.node, { left: at.x - size / 2, top: at.y - size / 2, width: size, height: size }, anim]}>
      <View ref={ref} collapsable={false}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${system.name}: ${system.covers}`}
          accessibilityHint="Opens what moves it"
          onPress={open}
          style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
          <Face system={system} size={size} />
        </PressableScale>
      </View>
    </Animated.View>
  );
}

/** A circle's words, centred in a box the circle's size. */
function Face({ system, size }: { system: System; size: number }) {
  const colors = useColors();
  return (
    <View style={[styles.face, { width: size, height: size }]}>
      <Text style={[styles.name, { color: colors.text }]}>{system.name}</Text>
      <Text style={[type.caption, styles.covers, { color: colors.text }]}>{system.covers}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  node: { position: 'absolute' },
  circle: { alignItems: 'center', justifyContent: 'center' },
  face: { alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  covers: { fontSize: 11, lineHeight: 14, opacity: 0.7 },
});
