import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { PatternChart } from '@/components/you/PatternChart';
import { useDays, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey, formatDay } from '@/domain/dates';
import { chartSpec } from '@/insights/chartData';
import { dailyRows } from '@/insights/dailyRows';
import { findPatterns } from '@/insights/patterns';
import { PATTERN_WINDOW_DAYS } from '@/insights/weekNote';
import { fonts, radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

/** How many of a pattern's days to list under its graph. */
const RECEIPTS_SHOWN = 4;

// The detailed graphs, opened from the patterns card on You (Decision 0013).
// Every graph answers one question, said in words above it (Decision 0009),
// and lists the days behind it: Cicada's receipts. Tap a bar to read its day.
export default function PatternsScreen() {
  const colors = useColors();
  const moodColor = useMoodColor();
  const insets = useSafeAreaInsets();
  const entries = useEntries();
  const today = useMemo(() => dayKey(new Date()), []);
  const from = addDays(today, -(PATTERN_WINDOW_DAYS - 1));
  const days = useDays(from, today);
  const habits = useHabits(addDays(today, -60), today);

  const { patterns, rows } = useMemo(() => {
    if (!entries || !days || !habits) return { patterns: [], rows: [] };
    return { patterns: findPatterns(entries, days, from, today, habits), rows: dailyRows(entries, days, habits) };
  }, [entries, days, habits, from, today]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xxl, paddingHorizontal: space.md + 2, gap: space.sm + 2 }}>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={[styles.round, { backgroundColor: colors.surface }]}>
          <Icon name="back" color={colors.text} />
        </PressableScale>
        <View style={styles.header}>
          <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
            Patterns
          </Text>
          <Text style={[type.subtitle, { color: colors.textSecondary }]}>
            From the last four weeks of entries, sleep, steps and screen time. All worked out on this phone.
          </Text>
        </View>

        {entries && patterns.length === 0 && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[type.entry, { color: colors.text }]}>Nothing solid yet. Patterns show up here once they hold on enough days.</Text>
          </View>
        )}

        {patterns.map((p) => {
          const chart = chartSpec(p, rows, from, today);
          return (
            <View key={p.id} style={[styles.card, { backgroundColor: colors.surface }]}>
              <View style={styles.head}>
                <View style={[styles.dot, { backgroundColor: p.direction === 'good' ? moodColor(2) : moodColor(-1), borderColor: colors.moodRing }]} />
                <Text style={[type.headline, { color: colors.text, flex: 1 }]}>{p.title}</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  held {p.held} of {p.of}
                </Text>
              </View>
              <Text style={[type.entrySmall, { color: colors.text }]}>{p.sentence}</Text>
              {chart && <PatternChart spec={chart} />}
              <Text style={[type.label, { color: colors.textSecondary, marginTop: space.sm }]}>THE DAYS BEHIND IT</Text>
              {p.receipts.slice(0, RECEIPTS_SHOWN).map((r) => (
                <View key={r.day} style={[styles.receipt, { borderColor: colors.line }]}>
                  {r.mood !== null && <View style={[styles.small, { backgroundColor: moodColor(r.mood), borderColor: colors.moodRing }]} />}
                  <View style={{ flex: 1 }}>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>{formatDay(r.day)}</Text>
                    {r.excerpt && (
                      <Text style={[type.entrySmall, { color: colors.text }]} numberOfLines={2}>
                        {r.excerpt}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
              <View style={[styles.tryBox, { backgroundColor: colors.accentTint }]}>
                <Text style={[type.label, { color: colors.accent }]}>ONE THING TO TRY</Text>
                <Text style={[type.callout, { color: colors.text, fontFamily: fonts.regular }]}>{p.experiment}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  header: { gap: space.xs, paddingHorizontal: space.xs, paddingBottom: space.sm },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: StyleSheet.hairlineWidth },
  receipt: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  small: { width: 8, height: 8, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth, marginTop: 5 },
  tryBox: { borderRadius: radius.md, padding: space.md, gap: space.xs, marginTop: space.sm },
});
