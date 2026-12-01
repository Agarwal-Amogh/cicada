import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { dayOfMonth } from '@/domain/dates';
import type { DayKey } from '@/domain/types';
import type { HabitMonthRow } from '@/habits/habitMonth';
import { fonts, space, useColors } from '@/theme/tokens';

const ROW = 24;
const DAY_W = 26;
const MOOD_W = 76;
// Habit names stand slanted above their columns, so a whole name fits over a
// narrow column. The header is tall enough for the longest name allowed.
const SLANT = -55;
const HEAD_H = 104;
const NAME_W = 132;
/** A column needs this much room for its ✕ and its slanted name. */
const MIN_COLUMN = 30;

/** Longest habit name: it must fit the slanted header without being cut off. */
export const MAX_HABIT_NAME = 18;

/**
 * How many habits fit side by side in a rhythm `width` points wide, each
 * column still wide enough to tap (3 to 8).
 */
export function habitLimit(width: number) {
  return Math.max(3, Math.min(8, Math.floor((width - DAY_W - MOOD_W) / MIN_COLUMN)));
}

/** One colour per habit, in the order they were added (eight habits at most). */
const HABIT_COLORS = {
  light: ['#4F7A55', '#B5763A', '#5E7CA6', '#8E6FA0', '#B4574A', '#3F8686', '#9C8530', '#A65E7A'],
  dark: ['#93B79E', '#E0A86E', '#9DB7DC', '#C3A6D4', '#E39A8D', '#7FC4C4', '#D8C374', '#DDA0B9'],
};

type Props = {
  rows: HabitMonthRow[];
  /** Each day's mood (-2..2) for the line on the right; days without entries leave a gap. */
  moods: Map<DayKey, number>;
  onToggle?: (habitId: string, day: string, done: boolean) => void;
  /** A long press on a habit's name asks to stop tracking it. */
  onRemove?: (habitId: string) => void;
};

// The month as a rhythm (a paper bullet-journal page): days run down the page,
// one coloured ✕ per habit done, a faint dot for a day missed, and the day's
// mood drawn as a line beside them, so ticks and good days can be seen side by
// side. Tap a cell to tick or untick it; hold a habit's name to stop
// tracking it.
export function HabitRhythm({ rows, moods, onToggle, onRemove }: Props) {
  const colors = useColors();
  const palette = HABIT_COLORS[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [moodWidth, setMoodWidth] = useState(MOOD_W);
  if (!rows.length) return null;
  const days = rows[0].cells.map((c) => c.day);
  const colorOf = (i: number) => palette[i % palette.length];

  // Mood line: x from -2 (left) to +2 (right); a gap wherever a day has no mood.
  const x = (m: number) => 8 + ((m + 2) / 4) * (moodWidth - 16);
  const y = (i: number) => i * ROW + ROW / 2;
  const segments: string[] = [];
  let run: string[] = [];
  days.forEach((d, i) => {
    const m = moods.get(d);
    if (m === undefined) {
      if (run.length) segments.push(run.join(' '));
      run = [];
    } else run.push(`${x(m)},${y(i)}`);
  });
  if (run.length) segments.push(run.join(' '));

  return (
    <View>
      <View style={styles.slantRow}>
        <View style={{ width: DAY_W }} />
        {rows.map((r, i) => (
          <Pressable
            key={r.habit.id}
            onLongPress={() => onRemove?.(r.habit.id)}
            delayLongPress={450}
            accessibilityRole="button"
            accessibilityLabel={r.habit.name}
            accessibilityHint="Hold to stop tracking this habit"
            style={styles.slantCell}>
            <Text numberOfLines={1} style={[styles.slantName, { color: colorOf(i) }]}>
              {r.habit.name}
            </Text>
          </Pressable>
        ))}
        <View style={[styles.slantCell, styles.moodHead]}>
          <Text style={[styles.slantName, { color: colors.textSecondary }]}>Mood</Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={{ flex: 1 }}>
          {days.map((day, di) => {
            const dom = dayOfMonth(day);
            return (
              <View
                key={day}
                style={[
                  styles.row,
                  { borderColor: colors.line, borderTopWidth: dom > 1 && (dom - 1) % 7 === 0 ? 1 : StyleSheet.hairlineWidth },
                ]}>
                <Text style={[styles.day, { color: colors.textSecondary }]}>{String(dom).padStart(2, '0')}</Text>
                {rows.map((r, hi) => {
                  const c = r.cells[di];
                  const tappable = !!onToggle && (c.state === 'done' || c.state === 'missed');
                  return (
                    <Pressable
                      key={r.habit.id}
                      disabled={!tappable}
                      onPress={() => onToggle?.(r.habit.id, c.day, c.state !== 'done')}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: c.state === 'done', disabled: !tappable }}
                      accessibilityLabel={`${r.habit.name}, ${dom}`}
                      style={styles.cell}>
                      {c.state === 'done' ? (
                        <Text style={[styles.mark, { color: colorOf(hi) }]}>✕</Text>
                      ) : c.state === 'missed' ? (
                        <View style={[styles.miss, { backgroundColor: colors.textSecondary }]} />
                      ) : null}
                      {c.isToday && <View pointerEvents="none" style={[styles.today, { borderColor: colors.accent }]} />}
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </View>
        <View
          onLayout={(e: LayoutChangeEvent) => setMoodWidth(e.nativeEvent.layout.width)}
          style={[styles.moodCol, { borderColor: colors.line }]}
          accessible
          accessibilityLabel="Your mood each day of the month">
          <Svg width={moodWidth} height={days.length * ROW}>
            {[-2, -1, 0, 1, 2].map((m) => (
              <Line key={m} x1={x(m)} x2={x(m)} y1={0} y2={days.length * ROW} stroke={colors.line} strokeWidth={1} />
            ))}
            {segments.map((pts) => (
              <Polyline key={pts} points={pts} fill="none" stroke={colors.accent} strokeWidth={1.6} strokeLinejoin="round" />
            ))}
            {days.map((d, i) => {
              const m = moods.get(d);
              return m === undefined ? null : <Circle key={d} cx={x(m)} cy={y(i)} r={2.4} fill={colors.accent} />;
            })}
          </Svg>
        </View>
      </View>

      <View style={[styles.headRow, styles.foot, { borderColor: colors.line }]}>
        <View style={{ width: DAY_W }} />
        {rows.map((r, i) => (
          <Text key={r.habit.id} style={[styles.count, { color: colorOf(i) }]}>
            {r.done}/{r.tracked}
          </Text>
        ))}
        <View style={{ width: MOOD_W }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: space.sm },
  slantRow: { flexDirection: 'row', height: HEAD_H, marginBottom: space.xs },
  slantCell: { flex: 1, height: HEAD_H },
  // The name starts at the foot of its column and rises to the right.
  slantName: {
    position: 'absolute',
    left: '50%',
    bottom: 2,
    width: NAME_W,
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 15,
    transform: [{ rotate: `${SLANT}deg` }],
    transformOrigin: 'left bottom',
  },
  moodHead: { flex: 0, width: MOOD_W },
  body: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center', height: ROW },
  day: { width: DAY_W, fontFamily: fonts.regular, fontSize: 11 },
  cell: { flex: 1, height: ROW, alignItems: 'center', justifyContent: 'center' },
  mark: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 18 },
  miss: { width: 3, height: 3, borderRadius: 1.5, opacity: 0.5 },
  today: { position: 'absolute', top: 2, bottom: 2, left: 4, right: 4, borderRadius: 6, borderWidth: 1.5 },
  moodCol: { width: MOOD_W, borderLeftWidth: StyleSheet.hairlineWidth },
  foot: { paddingTop: space.sm, paddingBottom: 0, borderTopWidth: StyleSheet.hairlineWidth, marginTop: space.xs },
  count: { flex: 1, textAlign: 'center', fontFamily: fonts.medium, fontSize: 12 },
});
