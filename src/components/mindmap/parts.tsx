import { router } from 'expo-router';
import { Children, type ReactNode, useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { MoodDot } from '@/components/inner/parts';
import { PressableScale } from '@/components/PressableScale';
import { RevealView } from '@/components/reveal/Reveal';
import { formatDay } from '@/domain/dates';
import type { Link, Quote } from '@/mindMap/types';
import { strength } from '@/mindMap/words';
import { breathe, curves } from '@/theme/motionCurves';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

// Building blocks for the Mind map pages (vault Decision 0020, Board 7):
// cream cards, one heading scale (Decision 0018), words instead of decimals.

/** Each child rises in after the one before (Motion: `reveal.block`). For pages of the stack, which have no page count. */
export function Steps({ children, from = 0 }: { children: ReactNode; from?: number }) {
  return (
    <>
      {Children.toArray(children).map((child, i) => (
        <RevealView key={i} index={from + i}>
          {child}
        </RevealView>
      ))}
    </>
  );
}

/** A Mind map page: scrolls under the status bar, with a back button, the title and its one line. */
export function MindPage({
  title,
  blurb,
  onBack,
  top,
  children,
}: {
  title: string;
  blurb: string;
  onBack?: () => void;
  /** Something between the back button and the title (the section knob). */
  top?: ReactNode;
  children: ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: insets.top + space.md,
        paddingBottom: insets.bottom + space.xxl,
        paddingHorizontal: space.md + 2,
        gap: space.sm + 2,
      }}>
      <View style={styles.topRow}>
        <PressableScale
          onPress={onBack ?? (() => router.back())}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={[styles.back, { backgroundColor: colors.surface }]}>
          <Icon name="back" size={18} color={colors.text} />
        </PressableScale>
      </View>
      {top}
      <View>
        <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={[type.subtitle, { color: colors.textSecondary }]}>{blurb}</Text>
      </View>
      {children}
    </ScrollView>
  );
}

export function MCard({ children, tint, style }: { children: ReactNode; tint?: boolean; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: tint ? colors.accentTint : colors.surface }, style]}>{children}</View>;
}

export function CardTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.titleRow}>
      <Text style={[type.title, { color: colors.text, flex: 1 }]}>{children}</Text>
      {right}
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <Text style={[type.label, { color: colors.textSecondary }]}>{children}</Text>;
}

export function Note({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <View style={style}>
      <Text style={[type.caption, { color: colors.textSecondary }]}>{children}</Text>
    </View>
  );
}

/** A sentence in the reading face. */
export function Said({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <Text style={[type.entrySmall, { color: colors.text }]}>{children}</Text>;
}

/** "Early pattern": the one badge, for something still forming. */
export function Early() {
  const colors = useColors();
  return (
    <View style={[styles.chip, { backgroundColor: colors.elevated }]}>
      <View style={[styles.ring, { borderColor: colors.textSecondary }]} />
      <Text style={[styles.chipText, { color: colors.textSecondary }]}>Early pattern</Text>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  const colors = useColors();
  const body = (
    <Text style={[styles.chipText, { color: on ? colors.onAccent : colors.text }]} numberOfLines={1}>
      {label}
    </Text>
  );
  const style = [styles.pill, { backgroundColor: on ? colors.accent : colors.elevated }];
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={style}>
      {body}
    </PressableScale>
  );
}

export function Button({ label, onPress, quiet }: { label: string; onPress: () => void; quiet?: boolean }) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.button, { backgroundColor: quiet ? colors.elevated : colors.accent }]}>
      <Text style={[type.callout, { color: quiet ? colors.text : colors.onAccent, fontFamily: fonts.semibold }]}>{label}</Text>
    </PressableScale>
  );
}

/**
 * A value on a line from `min` to `max`, with its likely range as a faint
 * band and a tick at the middle. `was` adds a hollow dot for an earlier value.
 */
export function Track({
  value,
  low,
  high,
  min = -1,
  max = 1,
  was,
  index = 0,
}: {
  value: number;
  low?: number;
  high?: number;
  min?: number;
  max?: number;
  was?: number;
  index?: number;
}) {
  const colors = useColors();
  const at = (v: number) => `${((Math.max(min, Math.min(max, v)) - min) / (max - min)) * 100}%` as const;
  return (
    <View style={styles.track}>
      <View style={[styles.line, { backgroundColor: colors.line }]} />
      <View style={[styles.mid, { backgroundColor: colors.textSecondary }]} />
      {low !== undefined && high !== undefined && (
        <View
          style={[
            styles.band,
            { left: at(low), width: `${((Math.min(max, high) - Math.max(min, low)) / (max - min)) * 100}%`, backgroundColor: colors.elevated },
          ]}
        />
      )}
      {was !== undefined && <View style={[styles.dot, styles.hollow, { left: at(was), borderColor: colors.textSecondary, backgroundColor: colors.surface }]} />}
      <RevealView variant="dot" index={index} style={[styles.dot, { left: at(value), backgroundColor: colors.accent }]} />
    </View>
  );
}

/** Words under a track: "less" on the left, "more" on the right, optionally one in the middle. */
export function Ends({ left, mid, right }: { left: string; mid?: string; right: string }) {
  const colors = useColors();
  const t = [type.caption, { color: colors.textSecondary }];
  return (
    <View style={styles.ends}>
      <Text style={t}>{left}</Text>
      {mid ? <Text style={t}>{mid}</Text> : null}
      <Text style={t}>{right}</Text>
    </View>
  );
}

/** One link: "A heavy work day → more stress", how strong in a word, and where it sits. */
export function LinkRow({ link, index }: { link: Link; index: number }) {
  const colors = useColors();
  return (
    <View style={styles.link} accessible accessibilityLabel={`${link.cause}, ${link.outcome}. ${strength(link.effect)}.`}>
      <View style={styles.linkHead}>
        <Text style={[type.callout, { color: colors.text, flex: 1 }]}>
          {link.cause} <Text style={{ color: colors.textSecondary }}>→ {link.outcome}</Text>
        </Text>
        <Text style={[type.caption, { color: colors.text, fontFamily: fonts.semibold }]}>{strength(link.effect)}</Text>
      </View>
      <Track value={link.effect} low={link.low} high={link.high} index={index} />
    </View>
  );
}

/** A share bar (0..1) with a label and a note on the right. */
export function ShareRow({ label, share, note, index, quiet }: { label: string; share: number; note: string; index: number; quiet?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.share}>
      {(label || note) && (
        <View style={styles.linkHead}>
          <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{label}</Text>
          <Text style={[type.caption, { color: colors.textSecondary }]}>{note}</Text>
        </View>
      )}
      <View style={[styles.bar, { backgroundColor: colors.elevated }]}>
        <RevealView
          variant="bar"
          index={index}
          style={[styles.fill, { width: `${Math.max(2, Math.round(share * 100))}%`, backgroundColor: quiet ? colors.textSecondary : colors.accent, opacity: quiet ? 0.45 : 1 }]}
        />
      </View>
    </View>
  );
}

/** A line from an entry, with its day and mood dot. */
export function QuoteRow({ quote, first }: { quote: Quote; first?: boolean }) {
  const colors = useColors();
  const body = (
    <>
      <Text style={[type.entrySmall, { color: colors.text }]}>“{quote.text}”</Text>
      <View style={styles.meta}>
        <MoodDot mood={quote.mood} size={8} />
        <Text style={[type.caption, { color: colors.textSecondary }]}>{formatDay(quote.day)}</Text>
      </View>
    </>
  );
  const style = [styles.quote, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }];
  if (!quote.entryId) return <View style={style}>{body}</View>;
  return (
    <PressableScale
      style={style}
      accessibilityRole="button"
      accessibilityHint="Opens this entry"
      onPress={() => router.push({ pathname: '/entry/[id]', params: { id: quote.entryId! } })}>
      {body}
    </PressableScale>
  );
}

/** A grey card that breathes while the model is fitted (Motion: `breathe`). */
export function Breathing({ height }: { height: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    o.set(withRepeat(withTiming(breathe.low, { duration: breathe.period / 2, easing: curves.inOut }), -1, true));
  }, [o, reduced]);
  const anim = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={[styles.card, { height, backgroundColor: colors.surface }, anim]} />;
}

export const mindStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
});

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: space.sm + 2, paddingVertical: 4 },
  ring: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5 },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 3 },
  button: { borderRadius: radius.pill, paddingVertical: space.md, alignItems: 'center' },
  track: { height: 14, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth * 2, top: 6.5 },
  mid: { position: 'absolute', left: '50%', width: 1, height: 14, opacity: 0.5 },
  band: { position: 'absolute', height: 8, top: 3, borderRadius: 4 },
  dot: { position: 'absolute', width: 11, height: 11, marginLeft: -5.5, top: 1.5, borderRadius: 6 },
  hollow: { borderWidth: 1.5 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { gap: 4 },
  linkHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  share: { gap: 5 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  quote: { gap: 4, paddingVertical: space.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
