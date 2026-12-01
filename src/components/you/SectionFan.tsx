import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { keepRightEdge, releaseRightEdge } from '../../../modules/cicada-edge';
import { Icon, type IconName } from '@/components/Icon';
import { fan, reduceFade } from '@/theme/motionCurves';
import { fonts, radius, useColors } from '@/theme/tokens';

const PILL = 40;
const GAP = 8;
const STEP = PILL + GAP;
// The strip of the right edge that opens the fan, and the part of it kept
// from Android's Back gesture (CicadaEdge). Back works everywhere else.
const ZONE_WIDTH = 18;
const ZONE_HEIGHT = 150;
const KEEP_WIDTH = 24;

export type Section<T extends string> = { id: T; label: string; icon: IconName };

// The You sections on the right edge (Board 6, 2B, after Camera Control). At
// rest only a slim navy tab shows. Swipe in from it, or press it and slide,
// and the four sections fan out beside your thumb; slide to one and let go.
// A tap opens the fan and keeps it open to tap a section. Back or a tap
// outside closes it. One `open` progress and one `hover` drive it all.
export function SectionFan<T extends string>({
  sections,
  value,
  onChange,
  active,
}: {
  sections: Section<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Whether You is on screen; the edge goes back to Android when it isn't. */
  active: boolean;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const { height } = useWindowDimensions();
  const centerY = Math.round(height * 0.46);
  const firstCenter = centerY - ((sections.length - 1) * STEP) / 2;
  const at = Math.max(0, sections.findIndex((s) => s.id === value));
  const open = useSharedValue(0);
  const hover = useSharedValue(at);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (!active) return;
    keepRightEdge(centerY - ZONE_HEIGHT / 2, ZONE_HEIGHT, KEEP_WIDTH);
    return () => releaseRightEdge();
  }, [active, centerY]);

  const choose = (i: number) => {
    setPinned(false);
    const s = sections[i];
    if (s && s.id !== value) onChange(s.id);
  };
  // Opens or closes the fan. `then` (a section's index) is picked only once
  // the fan has fully closed, so building the new section never competes
  // with the fan's last frames.
  const show = (to: number, then?: number) => {
    'worklet';
    const done = (finished?: boolean) => {
      'worklet';
      if (finished && then !== undefined) scheduleOnRN(choose, then);
    };
    open.set(
      reduced
        ? withTiming(to, to ? reduceFade.in : reduceFade.out, done)
        : withSpring(to, to ? fan.open : fan.close, done),
    );
  };
  const pickAt = (i: number) => {
    'worklet';
    const n = sections.length - 1;
    return Math.min(n, Math.max(0, Math.round(i)));
  };
  const close = () => {
    setPinned(false);
    show(0);
  };

  // Back closes the open fan before leaving You (Motion rule 14).
  useEffect(() => {
    if (!pinned) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  });

  const pan = usePanGesture({
    // A swipe in from the edge, or a press that slides up or down.
    activeOffsetX: [-6, 6],
    activeOffsetY: [-8, 8],
    onActivate: (e) => {
      'worklet';
      hover.set(pickAt((e.absoluteY - firstCenter) / STEP));
      show(1);
    },
    onUpdate: (e) => {
      'worklet';
      hover.set(pickAt((e.absoluteY - firstCenter) / STEP));
    },
    onDeactivate: (e) => {
      'worklet';
      show(0, e.canceled ? undefined : hover.get());
    },
  });
  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      hover.set(at);
      show(1);
      scheduleOnRN(setPinned, true);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  const tab = useAnimatedStyle(() => ({ opacity: 1 - open.get() }));

  return (
    <>
      {pinned && <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close sections" />}
      {sections.map((s, i) => (
        <Pill
          key={s.id}
          section={s}
          index={i}
          top={firstCenter + i * STEP - PILL / 2}
          open={open}
          hover={hover}
          pinned={pinned}
          onPress={() => {
            setPinned(false);
            show(0, i);
          }}
        />
      ))}
      <GestureDetector gesture={gesture}>
        <View
          style={[styles.zone, { top: centerY - ZONE_HEIGHT / 2 }]}
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Sections. Now ${sections[at]?.label ?? ''}`}
          accessibilityHint="Opens Overview, Patterns, People and Growth"
          onAccessibilityTap={() => {
            hover.set(at);
            show(1);
            setPinned(true);
          }}>
          <Animated.View style={[styles.tab, { backgroundColor: colors.dock }, tab]} />
        </View>
      </GestureDetector>
    </>
  );
}

function Pill<T extends string>({
  section,
  index,
  top,
  open,
  hover,
  pinned,
  onPress,
}: {
  section: Section<T>;
  index: number;
  top: number;
  open: SharedValue<number>;
  hover: SharedValue<number>;
  pinned: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  // How much this pill is the one under the thumb, eased so the highlight glides.
  const on = useDerivedValue(() => withTiming(hover.get() === index ? 1 : 0, { duration: 160 }));
  const wrap = useAnimatedStyle(() => {
    const v = open.get();
    return {
      opacity: v,
      transform: [{ translateX: (1 - v) * (fan.travel + index * fan.stagger) - on.get() * 10 }],
    };
  });
  const lit = useAnimatedStyle(() => ({ opacity: on.get() }));

  return (
    <Animated.View
      style={[styles.pillWrap, { top }, wrap]}
      pointerEvents={pinned ? 'auto' : 'none'}
      importantForAccessibility={pinned ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!pinned}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={section.label}>
        <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Icon name={section.icon} size={16} color={colors.textSecondary} />
          <Text style={[styles.label, { color: colors.textSecondary }]}>{section.label}</Text>
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.pill, { backgroundColor: colors.dock, borderColor: colors.dock }, lit]}>
          <Icon name={section.icon} size={16} color={colors.onDock} />
          <Text style={[styles.label, { color: colors.onDock }]}>{section.label}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', right: 0, width: ZONE_WIDTH, height: ZONE_HEIGHT, alignItems: 'flex-end', justifyContent: 'center' },
  tab: { width: 5, height: 56, borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  pillWrap: { position: 'absolute', right: 20 },
  pill: {
    height: PILL,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    // Flat, with a hairline edge: an Android shadow is drawn apart from the
    // pill and lingers while it fades (Motion rule 17).
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: { fontFamily: fonts.semibold, fontSize: 14 },
});
