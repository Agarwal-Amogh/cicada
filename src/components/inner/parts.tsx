import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { fonts, radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

// Small building blocks for the "inner world" page, in the You page's style:
// cream cards, a small-caps label, the reading face for sentences, green mood dots.

export function Card({ label, title, children, tint }: { label: string; title?: string; children: ReactNode; tint?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: tint ? colors.accentTint : colors.surface }]}>
      <Text style={[type.label, { color: tint ? colors.accent : colors.textSecondary }]}>{label}</Text>
      {title ? <Text style={[type.headline, { color: colors.text }]}>{title}</Text> : null}
      {children}
    </View>
  );
}

/** A sentence in the reading face. */
export function Say({ children, quiet }: { children: ReactNode; quiet?: boolean }) {
  const colors = useColors();
  return <Text style={[type.entrySmall, { color: quiet ? colors.textSecondary : colors.text }]}>{children}</Text>;
}

/** "Still learning" text for a section that needs more writing. */
export function Learning({ children }: { children: ReactNode }) {
  return <Say quiet>{children}</Say>;
}

export function MoodDot({ mood, size = 9 }: { mood: number | null; size?: number }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.moodRing,
        backgroundColor: mood === null ? colors.elevated : moodColor(mood),
      }}
    />
  );
}

/** A row with a label on the left and a quiet note on the right. */
export function Row({ left, right, dot, first }: { left: ReactNode; right?: ReactNode; dot?: number | null; first?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
      {dot !== undefined && <MoodDot mood={dot} />}
      <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{left}</Text>
      {right !== undefined && <Text style={[type.caption, { color: colors.textSecondary }]}>{right}</Text>}
    </View>
  );
}

export function Chips({ items }: { items: string[] }) {
  const colors = useColors();
  return (
    <View style={styles.chips}>
      {items.map((t) => (
        <View key={t} style={[styles.chip, { backgroundColor: colors.elevated }]}>
          <Text style={[type.caption, { color: colors.text }]}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

/** A horizontal share bar (0..1) with a label and an optional mood dot. */
export function ShareBar({ label, share, mood, note }: { label: string; share: number; mood?: number | null; note?: string }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  return (
    <View style={styles.bar}>
      <View style={styles.barHead}>
        <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{label}</Text>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{note ?? `${Math.round(share * 100)}%`}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.elevated }]}>
        <View
          style={[
            styles.fill,
            { width: `${Math.max(2, Math.round(share * 100))}%`, backgroundColor: mood === undefined || mood === null ? colors.accent : moodColor(mood) },
          ]}
        />
      </View>
    </View>
  );
}

/** One "receipt": the day and a line of the entry, opening the entry when tapped. */
export function Receipt({ entryId, day, text, mood }: { entryId: string; day: string; text?: string; mood?: number | null }) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/entry/[id]', params: { id: entryId } })}
      accessibilityRole="button"
      accessibilityHint="Opens this entry"
      style={[styles.receipt, { borderColor: colors.line }]}>
      {mood !== undefined && <MoodDot mood={mood} size={8} />}
      <View style={{ flex: 1 }}>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{formatDay(day)}</Text>
        {text ? (
          <Text style={[type.entrySmall, { color: colors.text }]} numberOfLines={2}>
            {text}
          </Text>
        ) : null}
      </View>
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

export const innerStyles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
});

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, paddingVertical: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 1 },
  bar: { gap: space.xs, paddingVertical: space.xs },
  barHead: { flexDirection: 'row', alignItems: 'baseline' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  receipt: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  button: { borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm + 2 },
});
