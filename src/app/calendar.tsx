import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigDate } from '@/components/BigDate';
import { DayStats } from '@/components/DayStats';
import { Icon } from '@/components/Icon';
import { JournalCard } from '@/components/journal/JournalCard';
import { PressableScale } from '@/components/PressableScale';
import { useDayStats } from '@/components/useDayStats';
import { useEntries } from '@/data/DataProvider';
import { dayKey, dayOfMonth, startOfDay } from '@/domain/dates';
import type { DayKey } from '@/domain/types';
import { monthStart, moodGrid, shiftMonth } from '@/insights/moodGrid';
import { riseIn } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, MOOD_LABELS, moodLevel, radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// The calendar page (Decision 0013), opened from the button on Journal. The
// big date on top rolls to whichever day you tap. Days wear their mood's
// shade of green (darker is better); days not kept stay beige. Below: that
// day's entries and its body and phone data.
export default function CalendarScreen() {
  const colors = useColors();
  const moodColor = useMoodColor();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const entries = useEntries();
  const today = useMemo(() => dayKey(new Date()), []);
  const [selected, setSelected] = useState<DayKey>(today);
  const [month, setMonth] = useState<DayKey>(monthStart(today));
  const weeks = useMemo(() => (entries ? moodGrid(month, entries, today) : []), [entries, month, today]);
  const kept = weeks.flat().filter((c) => c.inMonth && c.mood !== null).length;
  const dayEntries = useMemo(() => (entries ?? []).filter((e) => e.day === selected), [entries, selected]);
  const stats = useDayStats(selected);
  const sel = startOfDay(selected);
  const m = startOfDay(month);

  const pick = (day: DayKey) => {
    setSelected(day);
    if (monthStart(day) !== month) setMonth(monthStart(day));
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xxl }}>
        <View style={styles.bar}>
          <PressableScale
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={[styles.round, { backgroundColor: colors.surface }]}>
            <Icon name="back" color={colors.text} />
          </PressableScale>
          <PressableScale
            onPress={() => pick(today)}
            accessibilityRole="button"
            style={[styles.today, { backgroundColor: colors.surface }]}>
            <Text style={[type.callout, { color: colors.text }]}>Today</Text>
          </PressableScale>
        </View>

        <View style={styles.dateRow}>
          <BigDate day={dayOfMonth(selected)} />
          <View style={styles.monthCol}>
            <Text style={[styles.monthName, { color: colors.text }]}>{MONTHS[sel.getMonth()].toUpperCase()}</Text>
            <Text style={[type.caption, { color: colors.textSecondary }]}>{sel.getFullYear()}</Text>
          </View>
          <Text style={[type.caption, styles.weekday, { color: colors.textSecondary }]}>{WEEKDAYS[sel.getDay()]}</Text>
        </View>

        <View style={styles.nav}>
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            {MONTHS[m.getMonth()]} · {kept} {kept === 1 ? 'day' : 'days'} kept
          </Text>
          <View style={styles.arrows}>
            <PressableScale
              onPress={() => setMonth(shiftMonth(month, -1))}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              style={[styles.arrow, { backgroundColor: colors.surface }]}>
              <Icon name="back" size={16} color={colors.text} />
            </PressableScale>
            <PressableScale
              onPress={() => setMonth(shiftMonth(month, 1))}
              disabled={month >= monthStart(today)}
              accessibilityRole="button"
              accessibilityLabel="Next month"
              style={[styles.arrow, { backgroundColor: colors.surface, opacity: month >= monthStart(today) ? 0.35 : 1 }]}>
              <Icon name="next" size={16} color={colors.text} />
            </PressableScale>
          </View>
        </View>

        <View style={styles.grid}>
          <View style={styles.week}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <Text key={i} style={[styles.head, { color: colors.textSecondary }]}>
                {d}
              </Text>
            ))}
          </View>
          {weeks.map((w) => (
            <View key={w[0].day} style={styles.week}>
              {w.map((c) => {
                if (!c.inMonth) return <View key={c.day} style={styles.cell} />;
                const isSel = c.day === selected;
                return (
                  <PressableScale
                    key={c.day}
                    onPress={() => pick(c.day)}
                    disabled={c.isFuture}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSel }}
                    accessibilityLabel={`${dayOfMonth(c.day)} ${MONTHS[m.getMonth()]}${c.mood !== null ? `, ${MOOD_LABELS[moodLevel(c.mood)]}` : ', not kept'}`}
                    style={styles.cell}>
                    <View
                      style={[
                        styles.dot,
                        c.mood !== null
                          ? { backgroundColor: moodColor(c.mood), borderColor: colors.moodRing }
                          : c.isFuture
                            ? { borderColor: colors.line }
                            : { backgroundColor: colors.elevated, borderColor: c.isToday ? colors.accent : 'transparent' },
                        isSel && { borderColor: colors.text, borderWidth: 2.5 },
                      ]}>
                      {c.mood === null && (
                        <Text style={[styles.num, { color: colors.textSecondary }]}>{dayOfMonth(c.day)}</Text>
                      )}
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          ))}
        </View>

        <View style={styles.legend}>
          {[4, 3, 2, 1, 0].map((lvl) => (
            <View key={lvl} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: moodColor(lvl - 2), borderColor: colors.moodRing }]} />
              <Text style={[type.caption, { color: colors.textSecondary }]}>{MOOD_LABELS[lvl]}</Text>
            </View>
          ))}
        </View>

        <Text style={[type.headline, styles.dayTitle, { color: colors.text }]}>
          {WEEKDAYS[sel.getDay()]}, {sel.getDate()} {MONTHS[sel.getMonth()]}
        </Text>
        <Animated.View key={selected} entering={reduceMotion ? undefined : riseIn()} style={styles.day}>
          {dayEntries.length > 0 ? (
            dayEntries.map((e) => (
              <JournalCard key={e.id} entry={e} onPress={() => router.push({ pathname: '/entry/[id]', params: { id: e.id } })} />
            ))
          ) : (
            <View style={[styles.empty, { backgroundColor: colors.surface }]}>
              <Text style={[type.entrySmall, { color: colors.textSecondary }]}>Nothing kept this day.</Text>
            </View>
          )}
          <Text style={[type.label, { color: colors.textSecondary, marginTop: space.sm }]}>THAT DAY</Text>
          {stats && <DayStats {...stats} />}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.lg },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  today: { height: 44, borderRadius: radius.pill, paddingHorizontal: space.lg, justifyContent: 'center' },
  dateRow: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: space.xl, marginTop: space.md, gap: space.md },
  monthCol: { flex: 1, paddingBottom: space.sm },
  monthName: { fontFamily: fonts.bold, fontSize: 17, letterSpacing: 0.3 },
  weekday: { paddingBottom: space.sm },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, marginTop: space.lg },
  arrows: { flexDirection: 'row', gap: space.sm },
  arrow: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  grid: { paddingHorizontal: space.lg, marginTop: space.sm, gap: space.sm },
  week: { flexDirection: 'row', gap: space.sm },
  head: { flex: 1, textAlign: 'center', fontFamily: fonts.medium, fontSize: 12 },
  cell: { flex: 1, aspectRatio: 1 },
  dot: { flex: 1, borderRadius: radius.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: fonts.semibold, fontSize: 12, fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: space.xl, marginTop: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  legendDot: { width: 10, height: 10, borderRadius: 5, borderWidth: StyleSheet.hairlineWidth },
  dayTitle: { paddingHorizontal: space.xl, marginTop: space.xl, marginBottom: space.sm },
  day: { paddingHorizontal: space.lg, gap: space.sm },
  empty: { borderRadius: radius.lg, padding: space.lg },
});
