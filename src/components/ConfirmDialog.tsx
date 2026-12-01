import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { dialogMotion } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Props = {
  title: string;
  message: string;
  confirmLabel: string;
  /** Red confirm button, for actions that destroy something for good. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

// Cicada's own dialog (Glimpse lesson: system alerts feel "AI"). The backdrop
// fades and the card scales up from just under full size (dialogMotion).
// Android Back and a tap outside both cancel. Render it only while open.
export function ConfirmDialog({ title, message, confirmLabel, destructive, onConfirm, onCancel }: Props) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCancel();
      return true;
    });
    return () => sub.remove();
  }, [onCancel]);

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View
        entering={reduceMotion ? undefined : dialogMotion.backdropIn}
        exiting={reduceMotion ? undefined : dialogMotion.backdropOut}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Cancel" />
      </Animated.View>
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View
          entering={reduceMotion ? undefined : dialogMotion.cardIn}
          exiting={reduceMotion ? undefined : dialogMotion.cardOut}
          style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[type.headline, { color: colors.text }]} accessibilityRole="header">
            {title}
          </Text>
          <Text style={[type.body, { color: colors.textSecondary }]}>{message}</Text>
          <View style={styles.buttons}>
            <PressableScale
              onPress={onCancel}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.elevated }]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>Cancel</Text>
            </PressableScale>
            <PressableScale
              onPress={onConfirm}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: destructive ? colors.danger : colors.accent }]}>
              <Text style={[styles.buttonText, { color: destructive ? colors.onDanger : colors.onAccent }]}>{confirmLabel}</Text>
            </PressableScale>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: { width: '100%', maxWidth: 420, borderRadius: radius.lg + 4, padding: space.xl, gap: space.md },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  button: { flex: 1, borderRadius: radius.md, paddingVertical: space.md, alignItems: 'center' },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15 },
});
