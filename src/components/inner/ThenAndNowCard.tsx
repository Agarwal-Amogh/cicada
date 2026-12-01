import { router } from 'expo-router';
import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { PressableScale } from '@/components/PressableScale';
import type { Period, ThenAndNow } from '@/insights/explore/evolution';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { cap, feelingColor, GOOD, look } from './look';

const H = 110;

/** A smooth line through the points (cubic curves through midpoints). */
function smooth(points: { x: number; y: number }[]): string {
  if (!points.length) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    const mx = (p.x + q.x) / 2;
    d += ` C ${mx} ${p.y}, ${mx} ${q.y}, ${q.x} ${q.y}`;
  }
  return d;
}

function Side({ p, tint }: { p: Period; tint: string }) {
  const colors = useColors();
  return (
    <PressableScale
      disabled={!p.quote}
      onPress={() => p.quote && router.push({ pathname: '/entry/[id]', params: { id: p.quote.entryId } })}
      accessibilityRole="button"
      accessibilityHint="Opens the entry this line is from"
      style={[styles.side, { backgroundColor: tint }]}>
      <Text style={[type.label, { color: colors.textSecondary }]}>{p.label.toUpperCase()}</Text>
      <Text style={[look.bigTitle, { color: colors.text, fontSize: 22, lineHeight: 28 }]}>{p.feeling ? `${cap(p.feeling)}.` : 'Mixed.'}</Text>
      {p.quote && <Text style={[look.italic, { color: colors.textSecondary, fontSize: 15 }]}>“{p.quote.text}”</Text>}
    </PressableScale>
  );
}

// Then & now: two moments of your journal side by side, each with its main
// feeling and a real line you wrote then (tap it to open the entry), the mood
// line between them, and one sentence on what changed.
export function ThenAndNowCard({ data }: { data: ThenAndNow }) {
  const colors = useColors();
  const [w, setW] = useState(0);
  if (!data) {
    return (
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[type.label, { color: colors.textSecondary }]}>YOUR EVOLUTION</Text>
        <Text style={[look.bigTitle, { color: colors.text }]}>Then & now.</Text>
        <Text style={[look.italic, { color: colors.textSecondary }]}>After about two weeks of writing, this sets your earlier self beside your recent one.</Text>
      </View>
    );
  }
  const pts = data.line.map((l, i) => ({
    x: data.line.length === 1 ? w / 2 : (i * w) / (data.line.length - 1),
    y: 10 + ((2 - l.mood) / 4) * (H - 30),
  }));
  const path = smooth(pts);
  const area = pts.length ? `${path} L ${pts[pts.length - 1].x} ${H - 18} L ${pts[0].x} ${H - 18} Z` : '';
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[type.label, { color: colors.textSecondary }]}>YOUR EVOLUTION</Text>
      <Text style={[look.bigTitle, { color: colors.text }]}>Then & now.</Text>
      <View style={styles.sides}>
        <Side p={data.then} tint={colors.elevated} />
        <Side p={data.now} tint={data.now.feeling ? `${feelingColor(data.now.feeling)}55` : colors.elevated} />
      </View>
      <View style={[styles.rule, { backgroundColor: colors.line }]} />
      <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: H }} accessible accessibilityLabel="Your mood across both periods">
        {w > 0 && (
          <Svg width={w} height={H}>
            <Path d={area} fill={GOOD} fillOpacity={0.12} />
            <Path d={path} stroke={GOOD} strokeWidth={2} fill="none" />
            <SvgText x={0} y={H - 2} fontSize={11} fontFamily={fonts.regular} fill={colors.textSecondary}>
              {data.then.label}
            </SvgText>
            <SvgText x={w} y={H - 2} fontSize={11} fontFamily={fonts.regular} fill={colors.textSecondary} textAnchor="end">
              {data.now.label}
            </SvgText>
          </Svg>
        )}
      </View>
      {data.sentence && <Text style={[look.italic, { color: colors.text, fontSize: 17, lineHeight: 25 }]}>{data.sentence}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  sides: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  side: { flex: 1, borderRadius: radius.md, padding: space.md, gap: space.xs },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: space.xs },
});
