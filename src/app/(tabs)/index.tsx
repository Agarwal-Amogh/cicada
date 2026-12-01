import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT, tabBarBottom } from '@/components/AppTabs';
import { TodayHabits } from '@/components/habits/TodayHabits';
import { EntryCard } from '@/components/journal/EntryCard';
import { InsightNote } from '@/components/journal/InsightNote';
import { SupportCard } from '@/components/journal/SupportCard';
import { WeekStrip } from '@/components/journal/WeekStrip';
import { WriteButton } from '@/components/journal/WriteButton';
import { PressableScale } from '@/components/PressableScale';
import { useData, useDays, useDeletedEntries, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey } from '@/domain/dates';
import { journalSections, weekStrip } from '@/domain/journalSections';
import { entryNeedingSupport } from '@/insights/safety';
import { PATTERN_WINDOW_DAYS, weekNote } from '@/insights/weekNote';
import { space, type, useColors } from '@/theme/tokens';

const SUPPORT_DISMISSED = 'support-dismissed';

// The Journal screen (Decision 0009): the title, this week's strip, one
// insight note when there is something real to say, past entries, and the +.
export default function JournalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { error, store, changed } = useData();
  const entries = useEntries();
  const deleted = useDeletedEntries();
  // Today is read once per mount; good enough for a journal opened daily.
  const today = useMemo(() => dayKey(new Date()), []);
  const days = useDays(addDays(today, -(PATTERN_WINDOW_DAYS - 1)), today);
  // Habit ticks for the pattern window and the letter's (about two months).
  const habits = useHabits(addDays(today, -60), today);
  const doneToday = useMemo(
    () => new Set((habits?.checks ?? []).filter((c) => c.day === today).map((c) => c.habitId)),
    [habits, today],
  );

  const sections = useMemo(() => (entries ? journalSections(entries, today) : []), [entries, today]);
  const strip = useMemo(() => weekStrip(entries ?? [], today), [entries, today]);
  // Entries the user said "not now" to on the support card.
  const [dismissed, setDismissed] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (!store) return;
    let live = true;
    store.getMeta(SUPPORT_DISMISSED).then((v) => live && setDismissed(new Set(v ? (JSON.parse(v) as string[]) : [])));
    return () => {
      live = false;
    };
  }, [store]);
  const support = useMemo(
    () => (entries && dismissed ? entryNeedingSupport(entries, today, dismissed) : null),
    [entries, dismissed, today],
  );
  const dismissSupport = async () => {
    if (!store || !support || !dismissed) return;
    const next = new Set(dismissed).add(support.id);
    setDismissed(next);
    await store.setMeta(SUPPORT_DISMISSED, JSON.stringify([...next]));
  };

  const note = useMemo(
    () => (entries && days && habits ? weekNote(entries, days, today, habits) : null),
    [entries, days, habits, today],
  );

  const header = (
    <View style={styles.header}>
      <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
        Journal
      </Text>
      <Text style={[type.caption, { color: colors.textSecondary }]}>
        {error ? `Couldn't open your journal: ${error}` : entries ? `${entries.length} entries` : ' '}
      </Text>
      <WeekStrip days={strip} />
      {habits && (
        <TodayHabits
          habits={habits.habits}
          done={doneToday}
          onToggle={async (id, done) => {
            await store?.setHabitCheck(id, today, done);
            changed();
          }}
          onManage={() => router.push('/habits')}
        />
      )}
      {/* One card at a time (Decision 0007): support comes before any insight. */}
      {support ? (
        <SupportCard onDismiss={dismissSupport} />
      ) : (
        note && <InsightNote note={note} onSeeWhy={() => router.navigate('/you')} />
      )}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => (
          <Text style={[type.headline, styles.sectionTitle, { color: colors.text, backgroundColor: colors.background }]}>
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => <EntryCard entry={item} onPress={() => router.push({ pathname: '/entry/[id]', params: { id: item.id } })} />}
        ListFooterComponent={
          deleted && deleted.length > 0 ? (
            <PressableScale
              onPress={() => router.push('/deleted')}
              accessibilityRole="button"
              style={[styles.deleted, { borderColor: colors.line }]}>
              <Text style={[type.callout, { color: colors.textSecondary, flex: 1 }]}>Recently Deleted</Text>
              <Text style={[type.callout, { color: colors.textSecondary }]}>{deleted.length} ›</Text>
            </PressableScale>
          ) : undefined
        }
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{
          paddingTop: insets.top + space.xl,
          paddingBottom: tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl,
          paddingHorizontal: space.lg,
        }}
      />
      {/* Keeps scrolled entries from running under the status bar. */}
      <View
        pointerEvents="none"
        style={[styles.statusBar, { height: insets.top, backgroundColor: colors.background }]}
      />
      <WriteButton onPress={() => router.push('/write')} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  deleted: { flexDirection: 'row', marginTop: space.xl, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  header: { gap: space.sm, paddingBottom: space.sm },
  sectionTitle: { paddingTop: space.xl, paddingBottom: space.sm },
});
