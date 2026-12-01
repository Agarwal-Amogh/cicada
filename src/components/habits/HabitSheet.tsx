import { useEffect, useState } from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { MAX_HABIT_NAME } from '@/components/habits/HabitRhythm';
import { PressableScale } from '@/components/PressableScale';
import { useKeyboardHeight } from '@/components/useKeyboardHeight';
import { reduceFade, springs } from '@/theme/motionCurves';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const SHEET_TRAVEL = 260;

/** What the sheet is for: a new habit, or one already tracked (held by its name). */
export type HabitSheetMode = { kind: 'add' } | { kind: 'edit'; id: string; name: string };

// The one sheet for a habit, rising its own height (springs.sheetIn) above the
// keyboard, the dim behind it following how open it is (Motion rule 19).
// Adding (the + on Habits): one field and Add; when the rhythm is full it says
// so instead. Editing (hold a habit's name): the name to change and Save, and
// Stop tracking, so a typo never costs a habit its ticks.
export function HabitSheet({
  mode,
  existing,
  limit,
  onAdd,
  onRename,
  onStop,
  onClose,
}: {
  /** Open while set. */
  mode: HabitSheetMode | null;
  /** Names already tracked, to catch a duplicate. */
  existing: string[];
  /** How many habits fit on this phone (habitLimit). */
  limit: number;
  onAdd: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onStop: (id: string) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const reduced = useReducedMotion();
  const open = mode !== null;
  const [name, setName] = useState('');
  // The mode it opened with, kept while it sinks away after closing.
  const [shownMode, setShownMode] = useState<HabitSheetMode | null>(mode);
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (mode) {
      setShownMode(mode);
      setName(mode.kind === 'edit' ? mode.name : '');
    } else setClosing(true);
  }
  const shown = open || closing;
  const p = useSharedValue(0);

  useEffect(() => {
    if (open) {
      p.set(reduced ? withTiming(1, reduceFade.in) : withSpring(1, springs.sheetIn));
      return;
    }
    const gone = () => {
      'worklet';
      scheduleOnRN(setClosing, false);
    };
    p.set(reduced ? withTiming(0, reduceFade.out, gone) : withSpring(0, springs.sheetOut, gone));
  }, [open, p, reduced]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  const editing = shownMode?.kind === 'edit' ? shownMode : null;
  const full = !editing && existing.length >= limit;
  const trimmed = name.trim();
  const duplicate = existing.some(
    (n) => n.toLowerCase() === trimmed.toLowerCase() && n.toLowerCase() !== editing?.name.toLowerCase(),
  );
  const canSave = !full && trimmed.length > 0 && !duplicate && trimmed !== editing?.name;
  const save = () => {
    if (!canSave) return;
    if (editing) onRename(editing.id, trimmed);
    else onAdd(trimmed);
  };

  const scrim = useAnimatedStyle(() => ({ opacity: p.get() }));
  const sheet = useAnimatedStyle(() =>
    reduced ? { opacity: p.get() } : { transform: [{ translateY: (1 - p.get()) * SHEET_TRAVEL }] },
  );

  const hint = duplicate
    ? 'You already track that one.'
    : editing
      ? `Its ticks stay with it · up to ${MAX_HABIT_NAME} letters`
      : `${existing.length} of ${limit} · up to ${MAX_HABIT_NAME} letters`;

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrim]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View
        style={[
          styles.sheet,
          { backgroundColor: colors.surface, bottom: Math.max(keyboard, insets.bottom) + space.md, left: space.md, right: space.md },
          sheet,
        ]}>
        <Text style={[type.title, { color: colors.text }]}>
          {editing ? 'Edit habit.' : full ? 'Your rhythm is full.' : 'New habit.'}
        </Text>
        {full ? (
          <Text style={[type.subtitle, { color: colors.textSecondary }]}>
            {limit} habits fit on this phone. Hold a habit&apos;s name to stop tracking it, then add this one.
          </Text>
        ) : (
          <>
            <TextInput
              autoFocus
              value={name}
              onChangeText={setName}
              placeholder="e.g. Walk after lunch"
              placeholderTextColor={colors.textSecondary}
              maxLength={MAX_HABIT_NAME}
              returnKeyType="done"
              onSubmitEditing={save}
              selectTextOnFocus={!!editing}
              style={[styles.input, { color: colors.text, backgroundColor: colors.elevated }]}
            />
            <Text style={[type.subtitle, { color: colors.textSecondary }]}>{hint}</Text>
            <View style={styles.row}>
              {editing && (
                <PressableScale
                  onPress={() => onStop(editing.id)}
                  accessibilityRole="button"
                  style={[styles.button, styles.stop]}>
                  <Text style={[styles.buttonText, { color: colors.danger }]}>Stop tracking</Text>
                </PressableScale>
              )}
              <View style={{ flex: 1 }} />
              <PressableScale
                onPress={save}
                disabled={!canSave}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSave }}
                style={[styles.button, { backgroundColor: canSave ? colors.accent : colors.elevated }]}>
                <Text style={[styles.buttonText, { color: canSave ? colors.onAccent : colors.textSecondary }]}>
                  {editing ? 'Save' : 'Add'}
                </Text>
              </PressableScale>
            </View>
          </>
        )}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', borderRadius: radius.xl, padding: space.lg, gap: space.md },
  input: { borderRadius: radius.md, paddingHorizontal: space.md, height: 46, fontFamily: fonts.regular, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  button: { borderRadius: radius.pill, paddingHorizontal: space.xl, height: 40, alignItems: 'center', justifyContent: 'center' },
  stop: { paddingHorizontal: 0 },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15 },
});
