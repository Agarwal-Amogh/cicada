import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HabitGrid } from '@/components/habits/HabitGrid';
import { HabitRhythm } from '@/components/habits/HabitRhythm';
import { PressableScale } from '@/components/PressableScale';
import { useData, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey, monthTitle } from '@/domain/dates';
import { habitMonth } from '@/habits/habitMonth';
import { rhythmNote } from '@/habits/rhythmNote';
import { dailyRows } from '@/insights/dailyRows';
import { monthStart, shiftMonth } from '@/insights/moodGrid';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const MAX_HABITS = 8;
const MAX_NAME = 30;

// Habits (vault Decision 0011): the month as a paper tracker, add a habit,
// remove one, and fix a missed tick by tapping its day. Every habit becomes a
// signal the pattern finder can check against mood and sleep.
export default function HabitsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { store, changed } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const [month, setMonth] = useState(() => monthStart(today));
  const monthEnd = addDays(shiftMonth(month, 1), -1);
  const data = useHabits(month, monthEnd);
  const rows = useMemo(() => (data ? habitMonth(month, data.habits, data.checks, today) : []), [data, month, today]);
  const entries = useEntries();
  const [view, setView] = useState<'grid' | 'rhythm'>('rhythm');
  // Each day's mood this month, for the rhythm's mood line.
  const moods = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of dailyRows(entries ?? [], [])) if (r.day >= month && r.day <= monthEnd && r.mood !== null) m.set(r.day, r.mood);
    return m;
  }, [entries, month, monthEnd]);
  const note = useMemo(() => rhythmNote(rows, moods), [rows, moods]);

  const [name, setName] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const count = data?.habits.length ?? 0;
  const trimmed = name.trim();
  const duplicate = !!data?.habits.some((h) => h.name.toLowerCase() === trimmed.toLowerCase());
  const canAdd = !!store && trimmed.length > 0 && !duplicate && count < MAX_HABITS;

  const add = async () => {
    if (!canAdd || !store) return;
    await store.addHabit({ id: Crypto.randomUUID(), name: trimmed, createdDay: today, sort: count });
    setName('');
    changed();
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={[styles.round, { backgroundColor: colors.elevated }]}>
          <Text style={[styles.glyph, { color: colors.text }]}>‹</Text>
        </PressableScale>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
          Habits
        </Text>
        <Text style={[type.body, { color: colors.textSecondary }]}>
          Tick them off each day. Cicada checks each habit against your mood and sleep, and tells you when one really matters.
        </Text>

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
          {count === 0 ? (
            <Text style={[type.entrySmall, { color: colors.textSecondary }]}>
              No habits yet. Add one below, like a morning walk or no phone in bed.
            </Text>
          ) : (
            <>
              <View style={[styles.switch, { backgroundColor: colors.elevated }]} accessibilityRole="tablist">
                {(['rhythm', 'grid'] as const).map((v) => (
                  <PressableScale
                    key={v}
                    onPress={() => setView(v)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: view === v }}
                    style={[styles.switchItem, view === v && { backgroundColor: colors.surface }]}>
                    <Text style={[type.caption, { color: view === v ? colors.text : colors.textSecondary, fontFamily: fonts.semibold }]}>
                      {v === 'rhythm' ? 'Rhythm' : 'Grid'}
                    </Text>
                  </PressableScale>
                ))}
              </View>
              {view === 'grid' ? (
                <HabitGrid
                  rows={rows}
                  onToggle={async (habitId, day, done) => {
                    await store?.setHabitCheck(habitId, day, done);
                    changed();
                  }}
                />
              ) : (
                <HabitRhythm
                  rows={rows}
                  moods={moods}
                  note={note}
                  onToggle={async (habitId, day, done) => {
                    await store?.setHabitCheck(habitId, day, done);
                    changed();
                  }}
                />
              )}
            </>
          )}
          {count > 0 && (
            <Text style={[type.caption, { color: colors.textSecondary }]}>Missed a tick? Tap the day to fix it.</Text>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[type.label, { color: colors.textSecondary }]}>ADD A HABIT</Text>
          <View style={styles.addRow}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Coffee after 4 PM"
              placeholderTextColor={colors.textSecondary}
              maxLength={MAX_NAME}
              returnKeyType="done"
              onSubmitEditing={add}
              style={[styles.input, { color: colors.text, backgroundColor: colors.elevated }]}
            />
            <PressableScale
              onPress={add}
              disabled={!canAdd}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canAdd }}
              style={[styles.addButton, { backgroundColor: canAdd ? colors.accent : colors.elevated }]}>
              <Text style={[styles.addText, { color: canAdd ? colors.onAccent : colors.textSecondary }]}>Add</Text>
            </PressableScale>
          </View>
          {duplicate && <Text style={[type.caption, { color: colors.textSecondary }]}>You already track that one.</Text>}
          {count >= MAX_HABITS && (
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              Eight habits is the most. Fewer habits make clearer patterns.
            </Text>
          )}
        </View>

        {count > 0 && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[type.label, { color: colors.textSecondary }]}>YOUR HABITS</Text>
            {data!.habits.map((h) => (
              <View key={h.id} style={[styles.habitRow, { borderColor: colors.line }]}>
                <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{h.name}</Text>
                {removing === h.id ? (
                  <View style={styles.confirm}>
                    <PressableScale
                      onPress={async () => {
                        await store?.removeHabit(h.id);
                        setRemoving(null);
                        changed();
                      }}
                      accessibilityRole="button"
                      style={[styles.smallButton, { backgroundColor: colors.elevated }]}>
                      <Text style={[styles.smallText, { color: colors.text }]}>Stop tracking</Text>
                    </PressableScale>
                    <PressableScale onPress={() => setRemoving(null)} accessibilityRole="button" style={styles.smallButton}>
                      <Text style={[styles.smallText, { color: colors.textSecondary }]}>Cancel</Text>
                    </PressableScale>
                  </View>
                ) : (
                  <PressableScale onPress={() => setRemoving(h.id)} accessibilityRole="button" accessibilityLabel={`Remove ${h.name}`} style={styles.smallButton}>
                    <Text style={[styles.smallText, { color: colors.textSecondary }]}>Remove</Text>
                  </PressableScale>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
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
  switch: { flexDirection: 'row', borderRadius: radius.pill, padding: 3, alignSelf: 'flex-start' },
  switchItem: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 1 },
  screen: { flex: 1 },
  bar: { paddingHorizontal: space.md },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 24 },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.md },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  monthHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  monthButton: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', gap: space.sm },
  input: { flex: 1, borderRadius: radius.md, paddingHorizontal: space.md, height: 44, fontFamily: fonts.regular, fontSize: 16 },
  addButton: { borderRadius: radius.md, paddingHorizontal: space.lg, height: 44, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: fonts.semibold, fontSize: 15 },
  habitRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs, borderTopWidth: StyleSheet.hairlineWidth },
  confirm: { flexDirection: 'row', gap: space.xs },
  smallButton: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2 },
  smallText: { fontFamily: fonts.semibold, fontSize: 13 },
});
