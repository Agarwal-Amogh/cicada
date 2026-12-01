import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { dayOfMonth } from '@/domain/dates';
import type { HabitMonthRow } from '@/habits/habitMonth';
import { space, type, useColors } from '@/theme/tokens';

const GAP = 2;

type Props = {
  rows: HabitMonthRow[];
  /** When given, tapping a past or today's cell ticks or unticks it. */
  onToggle?: (habitId: string, day: string, done: boolean) => void;
};

// The month as a paper habit tracker (vault Decision 0011): a row of small
// cells per habit, one per day. Filled sage = done, outline = missed, faint =
// not tracked yet or still to come. Today has a ring.
export function HabitGrid({ rows, onToggle }: Props) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const n = rows[0]?.cells.length ?? 31;
  const cell = width ? Math.floor((width - GAP * (n - 1)) / n) : 0;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={styles.wrap}>
      {cell > 0 && rows.length > 0 && (
        <View style={styles.numbers}>
          {rows[0].cells.map((c) => {
            const d = dayOfMonth(c.day);
            return (
              <Text key={c.day} style={[styles.num, { width: cell, color: colors.textSecondary }]}>
                {d === 1 || d % 5 === 0 ? String(d) : ''}
              </Text>
            );
          })}
        </View>
      )}
      {cell > 0 &&
        rows.map((r) => (
          <View key={r.habit.id} style={styles.habit}>
            <View style={styles.head}>
              <Text style={[type.callout, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                {r.habit.name}
              </Text>
              <Text style={[type.caption, styles.count, { color: colors.textSecondary }]}>
                {r.streak >= 2 ? `${r.streak}-day streak · ` : ''}
                {r.done} of {r.tracked}
              </Text>
            </View>
            <View style={styles.cells} accessible accessibilityLabel={`${r.habit.name}: done ${r.done} of ${r.tracked} days this month`}>
              {r.cells.map((c) => {
                const canTap = !!onToggle && (c.state === 'done' || c.state === 'missed');
                const box = (
                  <View
                    style={[
                      { width: cell, height: cell + 4, borderRadius: Math.min(4, cell / 2) },
                      c.state === 'done' && { backgroundColor: colors.accent },
                      c.state === 'missed' && { borderWidth: 1, borderColor: colors.line },
                      (c.state === 'untracked' || c.state === 'future') && { backgroundColor: colors.elevated, opacity: 0.35 },
                      c.isToday && { borderWidth: 1.5, borderColor: colors.text },
                    ]}
                  />
                );
                return canTap ? (
                  <Pressable
                    key={c.day}
                    hitSlop={{ top: 6, bottom: 6 }}
                    onPress={() => onToggle!(r.habit.id, c.day, c.state !== 'done')}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: c.state === 'done' }}
                    accessibilityLabel={`${r.habit.name}, day ${dayOfMonth(c.day)}`}>
                    {box}
                  </Pressable>
                ) : (
                  <View key={c.day}>{box}</View>
                );
              })}
            </View>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  numbers: { flexDirection: 'row', gap: GAP },
  num: { fontSize: 9, textAlign: 'center', fontVariant: ['tabular-nums'] },
  habit: { gap: space.xs },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  count: { fontVariant: ['tabular-nums'] },
  cells: { flexDirection: 'row', gap: GAP },
});
