import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT, tabBarBottom } from '@/components/AppTabs';
import { PressableScale } from '@/components/PressableScale';
import { HabitGrid } from '@/components/habits/HabitGrid';
import { MoodGrid } from '@/components/you/MoodGrid';
import { PatternCard } from '@/components/you/PatternCard';
import { useData, useDays, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey, monthTitle, shortDate } from '@/domain/dates';
import { habitMonth } from '@/habits/habitMonth';
import { monthStart } from '@/insights/moodGrid';
import { chartSpec } from '@/insights/chartData';
import { dailyRows } from '@/insights/dailyRows';
import { findPatterns } from '@/insights/patterns';
import { PATTERN_WINDOW_DAYS } from '@/insights/weekNote';
import { lastFullWeek, weeklyLetter } from '@/insights/weeklyLetter';
import { radius, space, type, useColors } from '@/theme/tokens';

/** Days of writing before Cicada expects to have seen enough (the learning period). */
const LEARNING_DAYS = 14;

// The You screen (Decision 0009): the month's mood at a glance, then one card
// per solid pattern, each chart tied to what it shows. Until patterns exist,
// a quiet first-person note says Cicada is still learning.
export default function YouScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const entries = useEntries();
  const { mode } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const from = addDays(today, -(PATTERN_WINDOW_DAYS - 1));
  const days = useDays(from, today);
  const habits = useHabits(addDays(today, -60), today);

  const { patterns, rows } = useMemo(() => {
    if (!entries || !days || !habits) return { patterns: [], rows: [] };
    return { patterns: findPatterns(entries, days, from, today, habits), rows: dailyRows(entries, days, habits) };
  }, [entries, days, habits, from, today]);
  const letter = useMemo(
    () => (entries && days && habits ? weeklyLetter(entries, days, today, habits) : null),
    [entries, days, habits, today],
  );
  const habitRows = useMemo(
    () => (habits ? habitMonth(monthStart(today), habits.habits, habits.checks, today) : []),
    [habits, today],
  );
  const week = lastFullWeek(today);
  const daysWritten = useMemo(
    () => new Set((entries ?? []).filter((e) => e.day >= from).map((e) => e.day)).size,
    [entries, from],
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.xl,
          paddingBottom: tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl,
          paddingHorizontal: space.lg,
          gap: space.md,
        }}>
        <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
          You
        </Text>

        {entries && patterns.length === 0 && (
          <View style={[styles.note, { backgroundColor: colors.accentTint }]}>
            <Text style={[type.label, { color: colors.accent }]}>LEARNING</Text>
            <Text style={[type.entry, { color: colors.text }]}>
              {"I'm learning your patterns. I'll tell you when I notice something real."}
            </Text>
            <View style={[styles.track, { backgroundColor: colors.surface }]}>
              <View
                style={[
                  styles.fill,
                  { backgroundColor: colors.accent, width: `${Math.min(1, daysWritten / LEARNING_DAYS) * 100}%` },
                ]}
              />
            </View>
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {Math.min(daysWritten, LEARNING_DAYS)} of {LEARNING_DAYS} days written
            </Text>
          </View>
        )}

        {letter && letter.paragraphs.length > 0 && (
          <PressableScale
            onPress={() => router.push('/report')}
            accessibilityRole="button"
            accessibilityHint="Opens this week's letter"
            style={[styles.note, { backgroundColor: colors.accentTint }]}>
            <Text style={[type.label, { color: colors.accent }]}>
              YOUR WEEK · {shortDate(week.from).toUpperCase()} – {shortDate(week.to).toUpperCase()}
            </Text>
            <Text style={[type.entry, { color: colors.text }]} numberOfLines={3}>
              {letter.paragraphs[0]}
            </Text>
            <Text style={[type.callout, { color: colors.accent }]}>Read the letter ›</Text>
          </PressableScale>
        )}

        {entries && <MoodGrid entries={entries} today={today} />}

        {habits && (
          <PressableScale
            onPress={() => router.push('/habits')}
            accessibilityRole="button"
            accessibilityHint="Opens your habits"
            style={[styles.habits, { backgroundColor: colors.surface }]}>
            <View style={styles.habitsHead}>
              <Text style={[type.headline, { color: colors.text, flex: 1 }]}>Habits · {monthTitle(today)}</Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{habits.habits.length ? 'Edit ›' : 'Add ›'}</Text>
            </View>
            {habits.habits.length ? (
              <HabitGrid rows={habitRows} />
            ) : (
              <Text style={[type.entrySmall, { color: colors.textSecondary }]}>
                Track a few daily habits, and Cicada will tell you which ones really change your days.
              </Text>
            )}
          </PressableScale>
        )}

        {patterns.length > 0 && (
          <Text style={[type.caption, styles.section, { color: colors.textSecondary }]}>
            PATTERNS FROM THE LAST FOUR WEEKS
          </Text>
        )}
        {patterns.map((p) => (
          <PatternCard key={p.id} pattern={p} chart={chartSpec(p, rows, from, today)} />
        ))}

        <PressableScale
          onPress={() => router.push('/sources')}
          accessibilityRole="button"
          style={[styles.sources, { backgroundColor: colors.surface }]}>
          <Text style={[type.headline, { color: colors.text, flex: 1 }]}>Your data</Text>
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            {mode === 'sample' ? 'Sample month' : 'This phone'} ›
          </Text>
        </PressableScale>
      </ScrollView>
      <View
        pointerEvents="none"
        style={[styles.statusBar, { height: insets.top, backgroundColor: colors.background }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  note: { padding: space.lg, borderRadius: radius.lg, gap: space.sm },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: space.xs },
  fill: { height: 4, borderRadius: 2 },
  section: { marginTop: space.md, letterSpacing: 0.6 },
  habits: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  habitsHead: { flexDirection: 'row', alignItems: 'baseline' },
  sources: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.lg, padding: space.lg, marginTop: space.md },
});
