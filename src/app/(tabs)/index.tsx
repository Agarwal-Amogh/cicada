import { type Href, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DockFace, TAB_BAR_HEIGHT, tabBarBottom } from '@/components/AppTabs';
import { BottomFade } from '@/components/BottomFade';
import { Icon } from '@/components/Icon';
import { JournalCard } from '@/components/journal/JournalCard';
import { InsightNote } from '@/components/journal/InsightNote';
import { SupportCard } from '@/components/journal/SupportCard';
import { PressableScale } from '@/components/PressableScale';
import { RevealView } from '@/components/reveal/Reveal';
import { useData, useDays, useDeletedEntries, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey } from '@/domain/dates';
import { journalColumns } from '@/domain/journalColumns';
import { entryNeedingSupport } from '@/insights/safety';
import { PATTERN_WINDOW_DAYS, weekNote } from '@/insights/weekNote';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const SUPPORT_DISMISSED = 'support-dismissed';

// The Journal screen (Decisions 0013 and 0014, the "kept" look): the big
// title with the count, a calendar button, one insight note
// when there is something real to say, then every entry as its own card in
// two columns. The + lives with the dock (AppTabs), so it can shrink away
// as the pages move to You.
export default function JournalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { error, store } = useData();
  const entries = useEntries();
  const deleted = useDeletedEntries();
  // Today is read once per mount; good enough for a journal opened daily.
  const today = useMemo(() => dayKey(new Date()), []);
  const days = useDays(addDays(today, -(PATTERN_WINDOW_DAYS - 1)), today);
  // Habit ticks for the pattern window and the letter's (about two months).
  const habits = useHabits(addDays(today, -60), today);

  const columns = useMemo(() => journalColumns(entries ?? []), [entries]);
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

  const open = (id: string) => router.push({ pathname: '/entry/[id]', params: { id } });
  const { height: windowHeight } = useWindowDimensions();
  const fadeHeight = tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl;
  // Where cards can be seen: below the status bar, above the dock.
  const visible = useMemo(
    () => ({ top: insets.top, bottom: windowHeight - tabBarBottom(insets.bottom) - TAB_BAR_HEIGHT }),
    [insets.top, insets.bottom, windowHeight],
  );
  // What lies over the cards here, for an entry shrinking home to land under.
  const cover = useMemo(
    () => (
      <>
        <BottomFade height={fadeHeight} />
        <DockFace />
      </>
    ),
    [fadeHeight],
  );

  const header = (
    <RevealView index={0} style={styles.header}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.titleLine}>
            <Text style={[type.largeTitle, styles.title, { color: colors.text }]} accessibilityRole="header">
              Journal
            </Text>
            {entries && (
              <Text style={[styles.count, { color: colors.accent }]} accessibilityLabel={`${entries.length} entries`}>
                {entries.length}
              </Text>
            )}
          </View>
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            {error ? `Couldn't open your journal: ${error}` : "Every day you've kept"}
          </Text>
        </View>
        <PressableScale
          onPress={() => router.push('/calendar' as Href)}
          accessibilityRole="button"
          accessibilityLabel="Calendar"
          style={[styles.round, { backgroundColor: colors.surface }]}>
          <Icon name="calendar" color={colors.text} />
        </PressableScale>
      </View>
      {/* One card at a time (Decision 0007): support comes before any insight. */}
      {support ? (
        <SupportCard onDismiss={dismissSupport} />
      ) : (
        note && <InsightNote note={note} onSeeWhy={() => router.navigate('/you')} />
      )}
    </RevealView>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.lg,
          paddingBottom: tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl,
          paddingHorizontal: space.md + 2,
        }}>
        {header}
        <View style={styles.columns}>
          {columns.map((col, i) => (
            <View key={i} style={styles.column}>
              {/* The page builds row by row, left then right (RevealPage). */}
              {col.map((e, j) => (
                <RevealView key={e.id} index={1 + j * 2 + i}>
                  <JournalCard entry={e} onPress={() => open(e.id)} cover={cover} visible={visible} />
                </RevealView>
              ))}
            </View>
          ))}
        </View>
        {deleted && deleted.length > 0 && (
            <PressableScale
              onPress={() => router.push('/deleted')}
              accessibilityRole="button"
              style={[styles.deleted, { borderColor: colors.line }]}>
              <Text style={[type.callout, { color: colors.textSecondary, flex: 1 }]}>Recently Deleted</Text>
              <Text style={[type.callout, { color: colors.textSecondary }]}>{deleted.length} ›</Text>
            </PressableScale>
        )}
      </ScrollView>
      {/* Keeps scrolled entries from running under the status bar. */}
      <View
        pointerEvents="none"
        style={[styles.statusBar, { height: insets.top, backgroundColor: colors.background }]}
      />
      <BottomFade height={fadeHeight} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  deleted: { flexDirection: 'row', marginTop: space.xl, marginHorizontal: space.xs, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  header: { gap: space.md, paddingBottom: space.md, paddingHorizontal: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  titleLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 3 },
  title: { fontSize: 38, lineHeight: 44, letterSpacing: -0.2 },
  count: { fontFamily: fonts.semibold, fontSize: 13, marginTop: 4 },
  round: { width: 46, height: 46, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: space.xs },
  columns: { flexDirection: 'row', gap: space.sm + 2 },
  column: { flex: 1, gap: space.sm + 2, minWidth: 0 },
});
