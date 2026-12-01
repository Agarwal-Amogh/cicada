import { StyleSheet, Text, View } from 'react-native';

import { hoursMinutes, offUsual, type Usual } from '@/domain/dayStats';
import type { DaySignals, Habit } from '@/domain/types';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Props = {
  signals: DaySignals | null;
  usual: Usual;
  habits: Habit[];
  /** Ids of the habits ticked that day. */
  done: Set<string>;
};

// One day's body and phone data at a glance (Decision 0013): sleep, steps,
// screen time and resting heart rate, each set against the usual, then the
// day's habits. Used in the reader's day dock and on the calendar page.
export function DayStats({ signals, usual, habits, done }: Props) {
  const colors = useColors();
  const tiles = [
    {
      key: 'Sleep',
      value: signals?.sleepMinutes ?? null,
      usual: usual.sleepMinutes,
      max: 600,
      show: (v: number) => hoursMinutes(v),
    },
    {
      key: 'Steps',
      value: signals?.steps ?? null,
      usual: usual.steps,
      max: 14000,
      show: (v: number) => Math.round(v).toLocaleString('en-IN'),
    },
    {
      key: 'Screen time',
      value: signals?.screenMinutes ?? null,
      usual: usual.screenMinutes,
      max: 600,
      show: (v: number) => hoursMinutes(v),
    },
    {
      key: 'Resting heart rate',
      value: signals?.restingHeartRate ?? null,
      usual: usual.restingHeartRate,
      max: 100,
      show: (v: number) => `${Math.round(v)} bpm`,
    },
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {tiles
          .filter((t) => t.value !== null || t.usual !== null)
          .map((t) => {
          const off = t.value !== null && offUsual(t.value, t.usual);
          return (
            <View
              key={t.key}
              style={[styles.tile, { backgroundColor: colors.elevated }]}
              accessible
              accessibilityLabel={`${t.key}: ${t.value === null ? 'no data' : t.show(t.value)}${t.usual !== null ? `, usually ${t.show(t.usual)}` : ''}`}>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{t.key}</Text>
              <Text style={[styles.value, { color: colors.text }]}>{t.value === null ? '–' : t.show(t.value)}</Text>
              <Text style={[styles.usual, { color: off ? colors.text : colors.textSecondary, fontFamily: off ? fonts.semibold : fonts.regular }]}>
                {t.usual === null ? ' ' : `usual ${t.show(t.usual)}`}
              </Text>
              <View style={[styles.track, { backgroundColor: colors.line }]}>
                {t.value !== null && (
                  <View style={[styles.fill, { backgroundColor: colors.text, width: `${Math.min(100, (t.value / t.max) * 100)}%` }]} />
                )}
                {t.usual !== null && (
                  <View style={[styles.mark, { backgroundColor: colors.accent, left: `${Math.min(100, (t.usual / t.max) * 100)}%` }]} />
                )}
              </View>
            </View>
          );
        })}
      </View>
      {habits.length > 0 && (
        <View style={[styles.tile, { backgroundColor: colors.elevated }]}>
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            Habits · {habits.filter((h) => done.has(h.id)).length} of {habits.length}
          </Text>
          <View style={styles.chips}>
            {habits.map((h) => {
              const on = done.has(h.id);
              return (
                <View key={h.id} style={[styles.chip, { backgroundColor: on ? colors.accentTint : colors.surface }]}>
                  <Text style={[type.caption, { color: on ? colors.text : colors.textSecondary, fontFamily: on ? fonts.semibold : fonts.regular }]}>
                    {on ? '✓ ' : ''}
                    {h.name}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: '45%', borderRadius: radius.md + 2, padding: space.md, gap: 2 },
  value: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  usual: { fontSize: 12, lineHeight: 16 },
  track: { height: 4, borderRadius: 2, marginTop: space.sm },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2 },
  mark: { position: 'absolute', top: -3, width: 2, height: 10, borderRadius: 1, marginLeft: -1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2, marginTop: space.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 1 },
});
