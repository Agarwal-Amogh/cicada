import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import { PressableScale } from '@/components/PressableScale';
import type { MapNode, MindMap } from '@/insights/explore/mindMap';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { feelingColor, KIND_COLOR, look } from './look';

const HEIGHT = 340;
const MAX_NODES = 14;
const KINDS = [
  { kind: 'person', label: 'People' },
  { kind: 'emotion', label: 'Feelings' },
  { kind: 'trigger', label: 'Situations' },
  { kind: 'habit', label: 'Habits' },
] as const;
/** Where each kind gathers: people left, feelings top, situations right, habits bottom. */
const HOME = { person: [0.2, 0.5], emotion: [0.5, 0.2], trigger: [0.8, 0.5], habit: [0.5, 0.82] } as const;

const colorOf = (n: MapNode) => (n.kind === 'emotion' ? feelingColor(n.label) : KIND_COLOR[n.kind as 'person' | 'trigger' | 'habit']);

// Your world: people, feelings, situations and habits that come up together,
// each kind in its own part of the map. Lines join things written on the same
// days (thicker = more days); they show what appears together, not what causes
// what. Tap anything to see only its connections.
export function WorldMap({ map }: { map: MindMap }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const { nodes, links, pos, labelAt, short } = useMemo(() => {
    const nodes = [...map.nodes].sort((a, b) => b.days - a.days).slice(0, MAX_NODES);
    const ids = new Set(nodes.map((n) => n.id));
    const links = map.links.filter((l) => ids.has(l.a) && ids.has(l.b));
    const pos = new Map<string, { x: number; y: number; r: number }>();
    const maxDays = Math.max(1, ...nodes.map((n) => n.days));
    for (const k of KINDS) {
      const group = nodes.filter((n) => n.kind === k.kind);
      const [hx, hy] = HOME[k.kind];
      group.forEach((n, i) => {
        // A small spiral around the kind's home, so its members sit together without overlapping.
        const a = i * 2.4;
        const d = i === 0 ? 0 : 34 + i * 9;
        pos.set(n.id, { x: hx * width + Math.cos(a) * d, y: hy * HEIGHT + Math.sin(a) * d * 0.8, r: 9 + (n.days / maxDays) * 11 });
      });
    }
    // Labels: below the circle, or above if that would overlap a label already placed, or
    // hidden (it shows when tapped) if both would overlap. Biggest nodes get their place first.
    const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const labelAt = new Map<string, number | null>();
    const short = (s: string) => (s.length > 13 ? `${s.slice(0, 12)}…` : s);
    for (const n of nodes) {
      const p = pos.get(n.id)!;
      const w = short(n.label).length * 6.2 + 6;
      const tries = [p.y + p.r + 13, p.y - p.r - 6];
      const fits = (y: number) => !boxes.some((b) => p.x - w / 2 < b.x1 && p.x + w / 2 > b.x0 && y - 11 < b.y1 && y + 2 > b.y0);
      const y = tries.find(fits) ?? null;
      if (y !== null) boxes.push({ x0: p.x - w / 2, x1: p.x + w / 2, y0: y - 11, y1: y + 2 });
      labelAt.set(n.id, y);
    }
    return { nodes, links, pos, labelAt, short };
  }, [map, width]);

  const near = picked ? new Set([picked, ...links.filter((l) => l.a === picked || l.b === picked).flatMap((l) => [l.a, l.b])]) : null;
  const pickedNode = nodes.find((n) => n.id === picked);
  const pickedLinks = picked ? links.filter((l) => l.a === picked || l.b === picked).sort((a, b) => b.days - a.days) : [];
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[look.bigTitle, { color: colors.text }]}>Your world.</Text>
      <Text style={[look.italic, { color: colors.textSecondary }]}>People, feelings, situations and habits that come up together.</Text>
      <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {links.map((l) => {
              const a = pos.get(l.a)!;
              const b = pos.get(l.b)!;
              const on = !near || (near.has(l.a) && near.has(l.b) && (l.a === picked || l.b === picked));
              return (
                <Line
                  key={`${l.a}-${l.b}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={on && picked ? colors.accent : colors.textSecondary}
                  strokeOpacity={on ? (picked ? 0.8 : 0.25) : 0.05}
                  strokeWidth={1 + Math.min(3, l.days / 2)}
                />
              );
            })}
            {nodes.map((n) => {
              const p = pos.get(n.id)!;
              const dim = near && !near.has(n.id);
              const shape = {
                fill: colorOf(n),
                opacity: dim ? 0.18 : 1,
                stroke: picked === n.id ? colors.accent : 'none',
                strokeWidth: 2.5,
                onPress: () => setPicked(picked === n.id ? null : n.id),
              };
              // Situations are squares, so they never read as a feeling even when the colours are close.
              return n.kind === 'trigger' ? (
                <Rect key={n.id} x={p.x - p.r * 0.9} y={p.y - p.r * 0.9} width={p.r * 1.8} height={p.r * 1.8} rx={4} {...shape} />
              ) : (
                <Circle key={n.id} cx={p.x} cy={p.y} r={p.r} {...shape} />
              );
            })}
            {nodes.map((n) => {
              const p = pos.get(n.id)!;
              const dim = near && !near.has(n.id);
              const y = picked === n.id ? (labelAt.get(n.id) ?? p.y + p.r + 13) : labelAt.get(n.id);
              if (y === null || y === undefined) return null;
              return (
                <SvgText
                  key={`t-${n.id}`}
                  x={p.x}
                  y={y}
                  fontSize={11}
                  fontFamily={fonts.medium}
                  fill={colors.text}
                  opacity={dim ? 0.2 : 1}
                  textAnchor="middle"
                  onPress={() => setPicked(picked === n.id ? null : n.id)}>
                  {short(n.label)}
                </SvgText>
              );
            })}
          </Svg>
        )}
      </View>
      <View style={styles.legend}>
        {KINDS.map((k) => (
          <View key={k.kind} style={styles.legendItem}>
            <View style={[styles.legendDot, k.kind === 'trigger' && styles.square, { backgroundColor: k.kind === 'emotion' ? feelingColor('calm') : KIND_COLOR[k.kind] }]} />
            <Text style={[type.caption, { color: colors.textSecondary }]}>{k.label}</Text>
          </View>
        ))}
      </View>
      {pickedNode ? (
        <View style={[styles.picked, { backgroundColor: colors.elevated }]}>
          <Text style={[type.headline, { color: colors.text }]}>
            {pickedNode.label} · {pickedNode.days} days
          </Text>
          <Text style={[type.caption, { color: colors.text }]}>
            {pickedLinks.length
              ? `Comes up with ${pickedLinks.slice(0, 5).map((l) => `${name(l.a === picked ? l.b : l.a)} (${l.days} days)`).join(', ')}.`
              : 'Nothing else comes up with it often yet.'}
          </Text>
          <PressableScale onPress={() => setPicked(null)} accessibilityRole="button">
            <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>Show everything</Text>
          </PressableScale>
        </View>
      ) : (
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          Bigger circle: more days. Thicker line: written about together more often. Tap a circle to see only its links.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.xs + 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  square: { borderRadius: 2 },
  picked: { borderRadius: radius.md, padding: space.md, gap: space.xs },
});
