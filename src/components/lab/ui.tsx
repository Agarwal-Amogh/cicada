import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { ActivityIndicator, ScrollView, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { look } from '@/components/inner/look';
import { PressableScale } from '@/components/PressableScale';
import type { Status } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

// Shared pieces for the Self Lab screens: the editorial look of You (small-caps
// label, big title with a full stop, an italic line), plus the honesty parts
// every result needs: a status, the sample size, and "Why am I seeing this?".

export function LabScreen({ label, title, line, children }: { label: string; title: string; line?: string; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + 60, paddingHorizontal: space.md + 2, gap: space.md }}>
        <PressableScale onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={[s.round, { backgroundColor: colors.surface }]}>
          <Icon name="back" color={colors.text} />
        </PressableScale>
        <View style={{ gap: 2, paddingHorizontal: space.xs }}>
          <Text style={[type.label, { color: colors.textSecondary }]}>{label.toUpperCase()}</Text>
          <Text style={[look.bigTitle, { color: colors.text }]} accessibilityRole="header">{title}</Text>
          {line ? <Text style={[look.italic, { color: colors.textSecondary }]}>{line}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[s.card, { backgroundColor: colors.surface }, style]}>{children}</View>;
}

export function Label({ children }: { children: string }) {
  const colors = useColors();
  return <Text style={[type.label, { color: colors.textSecondary }]}>{children.toUpperCase()}</Text>;
}

export function Body({ children, dim, style }: { children: ReactNode; dim?: boolean; style?: object }) {
  const colors = useColors();
  return <Text style={[type.callout, { color: dim ? colors.textSecondary : colors.text, fontFamily: fonts.regular }, style]}>{children}</Text>;
}

const STATUS: Record<Status, { text: string; tone: string }> = {
  validated: { text: 'Tested', tone: '#5C8666' },
  exploratory: { text: 'Early pattern', tone: '#B08A3E' },
  insufficient_data: { text: 'Not enough yet', tone: '#8A8478' },
};

export function StatusPill({ status, n }: { status: Status; n?: number }) {
  const t = STATUS[status];
  return (
    <View style={[s.pill, { borderColor: t.tone, flexShrink: 1 }]}>
      <View style={[s.dot, { backgroundColor: t.tone }]} />
      <Text numberOfLines={1} style={[type.caption, { color: t.tone, fontFamily: fonts.medium, flexShrink: 1 }]}>
        {t.text}
        {n !== undefined ? ` · n=${n}` : ''}
      </Text>
    </View>
  );
}

/** "Why am I seeing this?": sample size, version and every limitation, folded away until asked. */
export function Why({ n, version, limitations, extra }: { n?: number; version?: string; limitations: string[]; extra?: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <PressableScale onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>{open ? 'Hide' : 'Why am I seeing this?'}</Text>
      </PressableScale>
      {open && (
        <View style={[s.why, { backgroundColor: colors.elevated }]}>
          {n !== undefined && <Text style={[type.caption, { color: colors.text }]}>Based on {n} {n === 1 ? 'item' : 'items'} from your journal.</Text>}
          {extra}
          {limitations.map((l) => (
            <Text key={l} style={[type.caption, { color: colors.textSecondary }]}>• {l}</Text>
          ))}
          {version && <Text style={[type.caption, { color: colors.textSecondary }]}>Model {version}. Worked out on this phone.</Text>}
        </View>
      )}
    </View>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  const colors = useColors();
  return (
    <Card>
      <Text style={[type.headline, { color: colors.text }]}>{title}</Text>
      <Text style={[type.entrySmall, { color: colors.textSecondary }]}>{text}</Text>
    </Card>
  );
}

export function Loading({ text = 'Fitting your model…' }: { text?: string }) {
  const colors = useColors();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <ActivityIndicator color={colors.accent} />
      <Text style={[type.caption, { color: colors.textSecondary }]}>{text}</Text>
    </Card>
  );
}

export function Stepper({ value, onChange, min, max, step = 1, format = String }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string }) {
  const colors = useColors();
  const btn = (d: number, label: string) => (
    <PressableScale
      onPress={() => onChange(Math.min(max, Math.max(min, Math.round((value + d) * 100) / 100)))}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[s.step, { backgroundColor: colors.elevated, opacity: (d < 0 ? value <= min : value >= max) ? 0.4 : 1 }]}>
      <Text style={[type.headline, { color: colors.text }]}>{d < 0 ? '−' : '+'}</Text>
    </PressableScale>
  );
  return (
    <View style={s.stepper}>
      {btn(-step, 'Less')}
      <Text style={[type.callout, { color: colors.text, minWidth: 56, textAlign: 'center' }]}>{format(value)}</Text>
      {btn(step, 'More')}
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const colors = useColors();
  return (
    <View style={s.chips}>
      {options.map((o) => (
        <PressableScale
          key={o.id}
          onPress={() => onChange(o.id)}
          accessibilityRole="button"
          accessibilityState={{ selected: value === o.id }}
          style={[s.chip, { backgroundColor: value === o.id ? colors.accent : colors.elevated }]}>
          <Text style={[type.caption, { color: value === o.id ? colors.onAccent : colors.text, fontFamily: fonts.medium }]}>{o.label}</Text>
        </PressableScale>
      ))}
    </View>
  );
}

/** What kind of statement this is: something you wrote, something the model estimates, or a what-if. */
export function Kind({ kind }: { kind: 'observed' | 'estimate' | 'simulation' | 'demo' }) {
  const colors = useColors();
  const t = { observed: ['From your entries', '#5C8666'], estimate: ['Model estimate', '#9DB0CF'], simulation: ['Simulation', '#B08A3E'], demo: ['Demonstration data', '#B0705F'] }[kind];
  return (
    <View style={[s.kind, { backgroundColor: colors.elevated }]}>
      <View style={[s.dot, { backgroundColor: t[1] }]} />
      <Text style={[type.caption, { color: colors.textSecondary, fontFamily: fonts.medium, fontSize: 11 }]}>{t[0]}</Text>
    </View>
  );
}

/** The maths behind a finding, folded away until asked for. */
export function Maths({ children, title = 'Show the maths' }: { children: ReactNode; title?: string }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <PressableScale onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>{open ? 'Hide the maths' : title}</Text>
      </PressableScale>
      {open && <View style={[s.why, { backgroundColor: colors.elevated }]}>{children}</View>}
    </View>
  );
}

export function Mono({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <Text style={{ fontFamily: 'monospace', fontSize: 12, lineHeight: 17, color: colors.text }}>{children}</Text>;
}

/** A small line chart of values on -2..2 (or a given range), oldest left. */
export function Sparkline({ values, width = 300, height = 56, min = -2, max = 2, color = '#9DB0CF' }: { values: number[]; width?: number; height?: number; min?: number; max?: number; color?: string }) {
  const colors = useColors();
  if (values.length < 2) return null;
  const x = (i: number) => (i * (width - 4)) / (values.length - 1) + 2;
  const y = (v: number) => 4 + ((max - Math.min(max, Math.max(min, v))) / (max - min)) * (height - 8);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      {min < 0 && <Line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke={colors.line} strokeDasharray="3 4" />}
      <Path d={d} stroke={color} strokeWidth={2} fill="none" />
      <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={3.5} fill={color} />
    </Svg>
  );
}

/** A plain horizontal bar for shares (0..1). */
export function ShareBar({ label, share, note }: { label: string; share: number; note?: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 3 }}>
      <View style={s.row}>
        <Text style={[type.callout, { color: colors.text, fontFamily: fonts.regular }]}>{label}</Text>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{note ?? `${Math.round(share * 100)}%`}</Text>
      </View>
      <View style={[s.track, { backgroundColor: colors.elevated }]}>
        <View style={{ width: `${Math.round(share * 100)}%`, height: 10, borderRadius: 5, backgroundColor: '#9DB0CF' }} />
      </View>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.row, style]}>{children}</View>;
}

/** A value with its interval on a fixed scale (default -2..2), with zero marked. */
export function IntervalBar({ value, low, high, min = -2, max = 2, color }: { value: number; low?: number; high?: number; min?: number; max?: number; color?: string }) {
  const colors = useColors();
  const pct = (x: number) => `${((Math.min(max, Math.max(min, x)) - min) / (max - min)) * 100}%` as const;
  const c = color ?? (value >= 0 ? '#5C8666' : '#B0705F');
  return (
    <View style={[s.track, { backgroundColor: colors.elevated }]}>
      {min < 0 && <View style={[s.zero, { left: pct(0), backgroundColor: colors.textSecondary }]} />}
      {low !== undefined && high !== undefined && Number.isFinite(low) && Number.isFinite(high) && (
        <View style={[s.range, { left: pct(Math.min(low, high)), width: `${(Math.abs(high - low) / (max - min)) * 100}%`, backgroundColor: c }]} />
      )}
      <View style={[s.point, { left: pct(value), backgroundColor: c, borderColor: colors.surface }]} />
    </View>
  );
}

export const s = StyleSheet.create({
  kind: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  why: { borderRadius: radius.sm, padding: space.md, gap: 4, marginTop: space.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  step: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  track: { height: 10, borderRadius: 5, justifyContent: 'center' },
  zero: { position: 'absolute', width: 1, top: -3, bottom: -3, opacity: 0.5 },
  range: { position: 'absolute', height: 10, borderRadius: 5, opacity: 0.35 },
  point: { position: 'absolute', width: 14, height: 14, marginLeft: -7, borderRadius: 7, borderWidth: 2 },
});
