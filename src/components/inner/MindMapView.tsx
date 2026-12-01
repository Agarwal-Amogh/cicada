import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';

import type { MindMap } from '@/insights/explore/mindMap';
import { fonts, space, type, useColors, useMoodColor } from '@/theme/tokens';

const MAX_NODES = 10;
const HEIGHT = 300;

// The personal mind map: "You" in the middle, the people, feelings, situations
// and habits that come up most around it, and lines between the ones that come
// up on the same days. Bigger circle = more days; colour = the mood of those days.
// Tap a circle to see what it connects with.
export function MindMapView({ map }: { map: MindMap }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const nodes = [...map.nodes].sort((a, b) => b.days - a.days).slice(0, MAX_NODES);
  const ids = new Set(nodes.map((n) => n.id));
  const links = map.links.filter((l) => ids.has(l.a) && ids.has(l.b));
  const maxDays = Math.max(1, ...nodes.map((n) => n.days));
  const cx = width / 2;
  const cy = HEIGHT / 2;
  const ring = Math.min(width, HEIGHT) / 2 - 34;
  const pos = new Map(
    nodes.map((n, i) => {
      const a = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
      return [n.id, { x: cx + ring * Math.cos(a), y: cy + ring * Math.sin(a) }];
    }),
  );
  const pickedLinks = picked ? links.filter((l) => l.a === picked || l.b === picked) : [];
  const label = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {nodes.map((n) => {
            const p = pos.get(n.id)!;
            return <Line key={`c-${n.id}`} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={colors.line} strokeWidth={1} strokeDasharray="3 4" />;
          })}
          {links.map((l) => {
            const a = pos.get(l.a)!;
            const b = pos.get(l.b)!;
            const on = picked && (l.a === picked || l.b === picked);
            return (
              <Line
                key={`${l.a}-${l.b}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={on ? colors.accent : colors.textSecondary}
                strokeOpacity={on ? 0.9 : picked ? 0.12 : 0.35}
                strokeWidth={on ? 2 : 1 + Math.min(2, l.days / 3)}
              />
            );
          })}
          <Circle cx={cx} cy={cy} r={26} fill={colors.accent} />
          <SvgText x={cx} y={cy + 5} fontSize={14} fontFamily={fonts.semibold} fill={colors.onAccent} textAnchor="middle">
            You
          </SvgText>
          {nodes.map((n) => {
            const p = pos.get(n.id)!;
            const r = 9 + (n.days / maxDays) * 9;
            return (
              <Circle
                key={n.id}
                cx={p.x}
                cy={p.y}
                r={r}
                fill={n.mood === null ? colors.elevated : moodColor(n.mood)}
                stroke={picked === n.id ? colors.accent : colors.moodRing}
                strokeWidth={picked === n.id ? 3 : 1}
                onPress={() => setPicked(picked === n.id ? null : n.id)}
              />
            );
          })}
          {nodes.map((n) => {
            const p = pos.get(n.id)!;
            const below = p.y >= cy;
            return (
              <SvgText
                key={`t-${n.id}`}
                x={p.x}
                y={below ? p.y + 30 : p.y - 22}
                fontSize={11}
                fontFamily={fonts.medium}
                fill={colors.text}
                textAnchor="middle"
                onPress={() => setPicked(picked === n.id ? null : n.id)}>
                {n.label.length > 14 ? `${n.label.slice(0, 13)}…` : n.label}
              </SvgText>
            );
          })}
        </Svg>
      )}
      <View style={styles.legend}>
        {picked ? (
          <Text style={[type.caption, { color: colors.text }]}>
            {label(picked)} comes up with{' '}
            {pickedLinks.length
              ? pickedLinks
                  .sort((a, b) => b.days - a.days)
                  .map((l) => `${label(l.a === picked ? l.b : l.a)} (${l.days} days)`)
                  .join(', ')
              : 'nothing else often yet'}
            .
          </Text>
        ) : (
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            Bigger circle: more days. Darker green: better days. Tap a circle to see its links.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { paddingTop: space.xs },
});
