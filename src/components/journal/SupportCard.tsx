import { Linking, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { EMERGENCY_NUMBER, HELPLINE } from '@/insights/safety';
import { riseIn, sinkOut } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

// Shown on the Journal when a recent entry mentions self-harm or not wanting
// to live. Calm, not alarming, no diagnosis, no quoting the entry back.
// "Not now" hides it for that entry. Nothing is sent anywhere.
export function SupportCard({ onDismiss }: { onDismiss: () => void }) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  // tel: links open the phone's dialler with the number filled in; the user still presses call.
  const call = (n: string) => Linking.openURL(`tel:${n}`).catch(() => {});

  return (
    <Animated.View
      entering={reduceMotion ? undefined : riseIn(120)}
      exiting={reduceMotion ? undefined : sinkOut}
      accessibilityRole="summary"
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text style={[type.label, { color: colors.textSecondary }]}>YOU DON’T HAVE TO CARRY THIS ALONE</Text>
      <Text style={[type.entry, { color: colors.text }]}>
        You wrote something heavy recently. Talking to someone can help, any time, day or night.
      </Text>
      <Text style={[type.caption, { color: colors.textSecondary }]}>
        {HELPLINE.name} is India’s free, confidential mental-health line, open 24×7 in many languages.
      </Text>
      <View style={styles.row}>
        <PressableScale
          onPress={() => call(HELPLINE.number)}
          accessibilityRole="button"
          accessibilityLabel={`Call ${HELPLINE.name}, ${HELPLINE.number}`}
          style={[styles.primary, { backgroundColor: colors.accent }]}>
          <Text style={[styles.primaryText, { color: colors.onAccent }]}>Call {HELPLINE.number}</Text>
        </PressableScale>
        <PressableScale onPress={onDismiss} accessibilityRole="button" style={[styles.secondary, { backgroundColor: colors.elevated }]}>
          <Text style={[styles.secondaryText, { color: colors.text }]}>Not now</Text>
        </PressableScale>
      </View>
      <PressableScale onPress={() => call(EMERGENCY_NUMBER)} accessibilityRole="button" style={styles.emergency}>
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          In danger right now? Call <Text style={{ fontFamily: fonts.semibold, color: colors.text }}>{EMERGENCY_NUMBER}</Text>.
        </Text>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  primary: { flex: 1, borderRadius: radius.md, paddingVertical: space.md, alignItems: 'center' },
  primaryText: { fontFamily: fonts.semibold, fontSize: 15 },
  secondary: { borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.lg, alignItems: 'center' },
  secondaryText: { fontFamily: fonts.semibold, fontSize: 15 },
  emergency: { alignSelf: 'flex-start', paddingVertical: space.xs },
});
