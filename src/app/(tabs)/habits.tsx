import * as Crypto from 'expo-crypto';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomFade } from '@/components/BottomFade';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { TAB_BAR_HEIGHT, tabBarBottom } from '@/components/dock';
import { HabitRhythm, habitLimit, rhythmRowTop } from '@/components/habits/HabitRhythm';
import { HabitSheet, type HabitSheetMode } from '@/components/habits/HabitSheet';
import { PressableScale } from '@/components/PressableScale';
import { RevealView } from '@/components/reveal/Reveal';
import { useData, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey, dayOfMonth, monthTitle } from '@/domain/dates';
import { onAddHabitRequest } from '@/habits/addHabitRequest';
import { habitMonth } from '@/habits/habitMonth';
import { dailyRows } from '@/insights/dailyRows';
import { monthStart, shiftMonth } from '@/insights/moodGrid';
import { radius, space, type, useColors } from '@/theme/tokens';

// Habits (vault Decision 0011), a tab in the dock beside Journal and You.
// Only the tracker: the month as a rhythm (days down the page, a ✕ for each
// habit kept, the mood line beside them). The + in the dock adds a habit;
// holding a habit's name renames it or stops tracking it. It opens on today.
// Every habit is still a signal
// the pattern finder checks against mood and sleep, shown on You.
export default function HabitsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { store, changed } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const [month, setMonth] = useState(() => monthStart(today));
  const monthEnd = addDays(shiftMonth(month, 1), -1);
  const data = useHabits(month, monthEnd);
  const rows = useMemo(() => (data ? habitMonth(month, data.habits, data.checks, today) : []), [data, month, today]);
  const entries = useEntries();
  // Each day's mood this month, for the rhythm's mood line.
  const moods = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of dailyRows(entries ?? [], [])) if (r.day >= month && r.day <= monthEnd && r.mood !== null) m.set(r.day, r.mood);
    return m;
  }, [entries, month, monthEnd]);

  // How many habits fit side by side on this phone without cutting a name.
  const limit = habitLimit(width - 2 * space.lg - 2 * space.lg);
  const habits = data?.habits ?? [];
  const [sheet, setSheet] = useState<HabitSheetMode | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const removingName = habits.find((h) => h.id === removing)?.name;

  // The + in the dock, while on Habits.
  useEffect(() => onAddHabitRequest(() => setSheet({ kind: 'add' })), []);

  const add = async (name: string) => {
    if (!store) return;
    await store.addHabit({ id: Crypto.randomUUID(), name, createdDay: today, sort: habits.length });
    setSheet(null);
    changed();
  };
  const rename = async (id: string, name: string) => {
    if (!store) return;
    await store.updateHabit(id, { name });
    setSheet(null);
    changed();
  };
  const remove = async () => {
    if (!store || !removing) return;
    await store.removeHabit(removing);
    setRemoving(null);
    changed();
  };
  const toggle = async (habitId: string, day: string, done: boolean) => {
    if (!store) return;
    // A tick on a day before the habit was added: it started that day, then.
    const habit = habits.find((h) => h.id === habitId);
    if (done && habit && day < habit.createdDay) await store.updateHabit(habitId, { createdDay: day });
    await store.setHabitCheck(habitId, day, done);
    changed();
  };

  // Open on today: in the second half of a month, today's row is below the
  // fold. Once per month shown, when the rhythm has its place on the page.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [cardY, setCardY] = useState<number | null>(null);
  const [rhythmY, setRhythmY] = useState<number | null>(null);
  const placedFor = useRef<string | null>(null);
  const thisMonth = month === monthStart(today);
  useEffect(() => {
    if (!thisMonth || cardY === null || rhythmY === null || placedFor.current === month) return;
    const first = placedFor.current === null;
    placedFor.current = month;
    const row = cardY + rhythmY + rhythmRowTop(dayOfMonth(today) - 1);
    // Today sits a little above the middle, with the days before it in view.
    const y = Math.max(0, row - height * 0.45);
    if (y > 0) scroll.current?.scrollTo({ y, animated: !first });
  }, [thisMonth, cardY, rhythmY, month, today, height]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl },
        ]}>
        {/* The page builds itself as it arrives, like Journal and You. */}
        <RevealView index={0}>
          <View style={styles.head}>
            <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
              Habits
            </Text>
            <Text style={[type.subtitle, { color: colors.textSecondary }]}>Tap a day to tick it. Hold a name to change it.</Text>
          </View>
        </RevealView>

        <RevealView index={1} onLayout={(e) => setCardY(e.nativeEvent.layout.y)}>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={styles.monthHead}>
              <Text style={[type.headline, { color: colors.text, flex: 1 }]}>{monthTitle(month)}</Text>
              <MonthButton glyph="‹" label="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} />
              <MonthButton
                glyph="›"
                label="Next month"
                disabled={month >= monthStart(today)}
                onPress={() => setMonth(shiftMonth(month, 1))}
              />
            </View>
            {habits.length === 0 ? (
              <Text style={[type.entrySmall, { color: colors.textSecondary }]}>
                No habits yet. Tap + to add one, like a morning walk or no phone in bed.
              </Text>
            ) : (
              <View onLayout={(e) => setRhythmY(e.nativeEvent.layout.y)}>
                <HabitRhythm
                  rows={rows}
                  moods={moods}
                  onToggle={toggle}
                  onHold={(id) => {
                    const h = habits.find((x) => x.id === id);
                    if (h) setSheet({ kind: 'edit', id: h.id, name: h.name });
                  }}
                />
              </View>
            )}
          </View>
        </RevealView>
      </ScrollView>
      {/* Keeps scrolled cards from running under the status bar. */}
      <View pointerEvents="none" style={[styles.statusBar, { height: insets.top, backgroundColor: colors.background }]} />
      <BottomFade height={tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl} />

      <HabitSheet
        mode={sheet}
        existing={habits.map((h) => h.name)}
        limit={limit}
        onAdd={add}
        onRename={rename}
        onStop={(id) => {
          setSheet(null);
          setRemoving(id);
        }}
        onClose={() => setSheet(null)}
      />
      {removing && (
        <ConfirmDialog
          title={`Stop tracking ${removingName ?? 'this habit'}?`}
          message="It leaves your rhythm and your patterns. Its past ticks are kept on this phone, out of sight."
          confirmLabel="Stop tracking"
          destructive
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </View>
  );
}

function MonthButton({ glyph, label, onPress, disabled }: { glyph: string; label: string; onPress: () => void; disabled?: boolean }) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.monthButton, { backgroundColor: colors.elevated, opacity: disabled ? 0.4 : 1 }]}>
      <Text style={[type.headline, { color: colors.text }]}>{glyph}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: space.lg, gap: space.md },
  head: { gap: 2 },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  monthHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  monthButton: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
