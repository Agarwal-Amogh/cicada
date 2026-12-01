import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';

import { shortDate } from '@/domain/dates';
import type { Relationship } from '@/insights/explore/relationships';
import { fonts, radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

import { cap, feelingColor, look, ON_FEELING } from './look';

const POINTS = 6;
const H = 96;

// One person in your world: how often they come up, a timeline of those
// entries (each dot coloured by its main feeling), the feelings that come up
// with them, and one gentle line. It describes the writer's entries, never the
// person, and never scores or labels them.
export function PersonCard({ person }: { person: Relationship }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const [w, setW] = useState(0);
  const pts = person.points.slice(-POINTS);
  const x = (i: number) => (pts.length === 1 ? w / 2 : 16 + (i * (w - 32)) / (pts.length - 1));
  const mid = H / 2;
  const line =
    person.mood >= (person.otherMood ?? 0) + 0.5
      ? `Your writing is often brighter when ${person.person} is mentioned.`
      : person.trend === 'warmer'
        ? `Entries mentioning ${person.person} have been lighter lately.`
        : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.head}>
        <View style={[styles.avatar, { backgroundColor: colors.elevated }]}>
          <Text style={[styles.initial, { color: colors.text }]}>{person.person[0]?.toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[look.bigTitle, { color: colors.text, fontSize: 24, lineHeight: 30 }]}>{person.person}.</Text>
          <Text style={[type.callout, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
            Mentioned in {person.entries} entries · since {shortDate(person.firstDay)}
          </Text>
        </View>
      </View>
      <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
        {w > 0 && (
          <Svg width={w} height={H}>
            <Line x1={x(0)} x2={x(pts.length - 1)} y1={mid} y2={mid} stroke={colors.line} strokeWidth={2} />
            {pts.map((p, i) => {
              const feeling = p.emotions[0];
              const label = feeling ? cap(feeling) : shortDate(p.day);
              return (
                <SvgText key={`t${p.entryId}`} x={x(i)} y={i % 2 ? mid + 30 : mid - 20} fontSize={11} fontFamily={fonts.regular} fill={colors.textSecondary} textAnchor="middle">
                  {label}
                </SvgText>
              );
            })}
            {pts.map((p) => (
              <Circle
                key={p.entryId}
                cx={x(pts.indexOf(p))}
                cy={mid}
                r={9}
                fill={p.emotions[0] ? feelingColor(p.emotions[0]) : moodColor(p.mood)}
                stroke={colors.surface}
                strokeWidth={2}
              />
            ))}
          </Svg>
        )}
      </View>
      {person.feelings.length > 0 && (
        <>
          <View style={[styles.rule, { backgroundColor: colors.line }]} />
          <Text style={[type.label, { color: colors.textSecondary }]}>FEELINGS THAT OFTEN COME UP</Text>
          <View style={styles.chips}>
            {person.feelings.map((f) => (
              <View key={f.emotion} style={[styles.chip, { backgroundColor: feelingColor(f.emotion) }]}>
                <Text style={styles.chipText}>{cap(f.emotion)}</Text>
              </View>
            ))}
          </View>
        </>
      )}
      {line && <Text style={[look.italic, { color: colors.textSecondary }]}>{line}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.bold, fontSize: 22 },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2 },
  chipText: { color: ON_FEELING, fontFamily: fonts.medium, fontSize: 14 },
});
