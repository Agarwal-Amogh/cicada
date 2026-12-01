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

// Adding a habit, from the + on Habits: a small sheet rises its own height
// (springs.sheetIn) above the keyboard, the dim behind it following how open
// it is (Motion rule 19). One field, one button. When the rhythm is full it
// says so instead of offering the field.
export function AddHabitSheet({
  open,
  existing,
  limit,
  onAdd,
  onClose,
}: {
  open: boolean;
  /** Names already tracked, to catch a duplicate. */
  existing: string[];
  /** How many habits fit on this phone (habitLimit). */
  limit: number;
  onAdd: (name: string) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const reduced = useReducedMotion();
  const [name, setName] = useState('');
  const p = useSharedValue(0);
  // Kept on screen while it sinks away after closing.
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setName('');
    else setClosing(true);
  }
  const shown = open || closing;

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

  const full = existing.length >= limit;
  const trimmed = name.trim();
  const duplicate = existing.some((n) => n.toLowerCase() === trimmed.toLowerCase());
  const canAdd = !full && trimmed.length > 0 && !duplicate;
  const add = () => canAdd && onAdd(trimmed);

  const scrim = useAnimatedStyle(() => ({ opacity: p.get() }));
  const sheet = useAnimatedStyle(() =>
    reduced ? { opacity: p.get() } : { transform: [{ translateY: (1 - p.get()) * SHEET_TRAVEL }] },
  );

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
        <Text style={[type.title, { color: colors.text }]}>{full ? 'Your rhythm is full.' : 'New habit.'}</Text>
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
              onSubmitEditing={add}
              style={[styles.input, { color: colors.text, backgroundColor: colors.elevated }]}
            />
            <View style={styles.row}>
              <Text style={[type.subtitle, { color: colors.textSecondary, flex: 1 }]}>
                {duplicate ? 'You already track that one.' : `${existing.length} of ${limit} · up to ${MAX_HABIT_NAME} letters`}
              </Text>
              <PressableScale
                onPress={add}
                disabled={!canAdd}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canAdd }}
                style={[styles.add, { backgroundColor: canAdd ? colors.accent : colors.elevated }]}>
                <Text style={[styles.addText, { color: canAdd ? colors.onAccent : colors.textSecondary }]}>Add</Text>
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
  add: { borderRadius: radius.pill, paddingHorizontal: space.xl, height: 40, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: fonts.semibold, fontSize: 15 },
});
