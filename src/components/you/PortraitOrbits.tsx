import { type ReactNode, useEffect, useState } from 'react';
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
import Svg, { Ellipse } from 'react-native-svg';

import { cap, feelingColor, ON_FEELING } from '@/components/inner/look';
import { RevealView } from '@/components/reveal/Reveal';
import { orbit } from '@/theme/motionCurves';
import { fonts, useColors } from '@/theme/tokens';

const HEIGHT = 340;
// Room for the 96 pt portrait at the centre.
const AVATAR = 104;

type Feeling = { emotion: string; share: number };

// Your emotional portrait as orbits around your initial (Board 6, 1B): the
// three feelings on the most days sit on the inner ring, the next three on
// the outer one, sized by how often they came up. They drift slowly round
// their rings and bob a little, on one UI-thread clock (Motion: `orbit`),
// which stops while the portrait is out of view.
export function PortraitOrbits({
  avatar,
  feelings,
  active,
}: {
  /** Your initial in its circle, drawn at the centre. */
  avatar: ReactNode;
  feelings: Feeling[];
  /** Whether the portrait is on screen; the drift pauses when it isn't. */
  active: boolean;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const clock = useSharedValue(0);

  useEffect(() => {
    if (reduced || !active) {
      cancelAnimation(clock);
      return;
    }
    // Carry on from where it paused (nothing jumps when You comes back):
    // finish this lap, then loop whole laps.
    const from = clock.get() % 1;
    const linear = Easing.linear;
    clock.set(from);
    clock.set(
      withTiming(1, { duration: orbit.period * (1 - from), easing: linear }, (done) => {
        'worklet';
        if (!done) return;
        clock.set(0);
        clock.set(withRepeat(withTiming(1, { duration: orbit.period, easing: linear }), -1, false));
      }),
    );
    return () => cancelAnimation(clock);
  }, [active, reduced, clock]);

  const cx = width / 2;
  const cy = HEIGHT / 2;
  const inner = { rx: Math.min(108, width * 0.28), ry: 96 };
  const outer = { rx: Math.min(158, width * 0.41), ry: 138 };
  const top = feelings.slice(0, 6);

  return (
    <View
      style={styles.wrap}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Your feelings: ${top.map((f) => `${f.emotion} on ${Math.round(f.share * 100)} percent of days`).join(', ')}`}>
      {width > 0 && (
        <>
          <Svg style={StyleSheet.absoluteFill} width={width} height={HEIGHT}>
            <Ellipse cx={cx} cy={cy} rx={inner.rx} ry={inner.ry} stroke={colors.line} strokeWidth={1} strokeDasharray="2 5" fill="none" />
            <Ellipse cx={cx} cy={cy} rx={outer.rx} ry={outer.ry} stroke={colors.line} strokeWidth={1} strokeDasharray="2 5" fill="none" />
          </Svg>
          {top.map((f, i) => {
            const onInner = i < 3;
            const ring = onInner ? inner : outer;
            // Even spacing on each ring; the outer ring sits half a step round.
            const base = ((onInner ? i : i - 3) / 3) * Math.PI * 2 + (onInner ? -Math.PI / 2 : -Math.PI / 6);
            return (
              <Floating key={f.emotion} clock={clock} cx={cx} cy={cy} ring={ring} base={base} dir={onInner ? 1 : -1} phase={i * 1.3}>
                <RevealView variant="dot" index={i}>
                  <Bubble feeling={f} showShare={i < 3} />
                </RevealView>
              </Floating>
            );
          })}
          <View style={[styles.center, { left: cx - AVATAR / 2, top: cy - AVATAR / 2 }]}>{avatar}</View>
        </>
      )}
    </View>
  );
}

function size(share: number) {
  // The biggest feeling stays well under the portrait's size.
  return 16 + Math.sqrt(share) * 22;
}

function Floating({
  clock,
  cx,
  cy,
  ring,
  base,
  dir,
  phase,
  children,
}: {
  clock: SharedValue<number>;
  cx: number;
  cy: number;
  ring: { rx: number; ry: number };
  base: number;
  dir: number;
  phase: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const t = clock.get();
    const a = base + dir * t * Math.PI * 2;
    const bob = Math.sin(t * Math.PI * 2 * orbit.bobCycles + phase) * orbit.bob;
    return {
      transform: [
        { translateX: cx + Math.cos(a) * (ring.rx + bob) },
        { translateY: cy + Math.sin(a) * (ring.ry + bob) },
      ],
    };
  });
  return <Animated.View style={[styles.floating, style]}>{children}</Animated.View>;
}

function Bubble({ feeling, showShare }: { feeling: Feeling; showShare: boolean }) {
  const r = size(feeling.share);
  return (
    <View
      style={[
        styles.bubble,
        { width: r * 2, height: r * 2, borderRadius: r, left: -r, top: -r, backgroundColor: feelingColor(feeling.emotion) },
      ]}>
      <Text style={[styles.label, { fontSize: r > 27 ? 11.5 : 10 }]} numberOfLines={1}>
        {cap(feeling.emotion)}
      </Text>
      {showShare && <Text style={[styles.share, { fontSize: r > 27 ? 11.5 : 10 }]}>{Math.round(feeling.share * 100)}%</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: HEIGHT, marginHorizontal: -8 },
  center: { position: 'absolute', width: AVATAR, height: AVATAR, alignItems: 'center', justifyContent: 'center' },
  floating: { position: 'absolute', left: 0, top: 0 },
  bubble: { position: 'absolute', alignItems: 'center', justifyContent: 'center', padding: 3 },
  label: { color: ON_FEELING, fontFamily: fonts.medium, textAlign: 'center' },
  share: { color: ON_FEELING, fontFamily: fonts.semibold, textAlign: 'center' },
});
