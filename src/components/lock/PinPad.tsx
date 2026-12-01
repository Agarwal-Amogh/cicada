import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { PIN_LENGTH } from '@/security/vault';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'extra', '0', 'back'] as const;

type Props = {
  title: string;
  hint?: string | null;
  /** A message under the dots (wrong PIN, a wait). */
  message?: string | null;
  disabled?: boolean;
  /** Called with the full PIN; the pad clears itself afterwards. */
  onDone: (pin: string) => void;
  /** An optional key in the bottom-left corner (the fingerprint button). */
  extra?: { label: string; onPress: () => void } | null;
};

// Cicada's own PIN pad, so the PIN never goes through the phone's keyboard
// (keyboards can learn and suggest what is typed into them).
export function PinPad({ title, hint, message, disabled, onDone, extra }: Props) {
  const colors = useColors();
  const [pin, setPin] = useState('');

  const press = (k: (typeof KEYS)[number]) => {
    if (disabled) return;
    if (k === 'back') return setPin(pin.slice(0, -1));
    if (k === 'extra') return extra?.onPress();
    const next = pin + k;
    if (next.length < PIN_LENGTH) return setPin(next);
    // Full: clear the dots and hand the PIN over.
    setPin('');
    onDone(next);
  };

  return (
    <View style={styles.wrap}>
      <Text style={[type.title, { color: colors.text, textAlign: 'center' }]} accessibilityRole="header">
        {title}
      </Text>
      {hint ? <Text style={[type.callout, styles.center, { color: colors.textSecondary, fontFamily: fonts.regular }]}>{hint}</Text> : null}
      <View style={styles.dots} accessible accessibilityLabel={`${pin.length} of ${PIN_LENGTH} digits entered`}>
        {[...Array(PIN_LENGTH)].map((_, i) => (
          <View key={i} style={[styles.dot, { borderColor: colors.text, backgroundColor: i < pin.length ? colors.text : 'transparent' }]} />
        ))}
      </View>
      <Text style={[type.callout, styles.message, { color: colors.danger }]}>{message ?? ' '}</Text>
      <View style={styles.grid}>
        {KEYS.map((k) => {
          if (k === 'extra' && !extra) return <View key={k} style={styles.key} />;
          const label = k === 'back' ? '⌫' : k === 'extra' ? extra!.label : k;
          return (
            <PressableScale
              key={k}
              onPress={() => press(k)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={k === 'back' ? 'Delete' : label}
              style={[styles.key, k.match(/\d/) && { backgroundColor: colors.surface }]}>
              <Text style={[k === 'extra' ? type.caption : styles.digit, { color: colors.text, opacity: disabled ? 0.4 : 1 }]}>{label}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.md },
  center: { textAlign: 'center', paddingHorizontal: space.xl },
  dots: { flexDirection: 'row', gap: space.md, marginTop: space.md },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  message: { minHeight: 22, textAlign: 'center', paddingHorizontal: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 3 * 76 + 2 * space.lg, gap: space.lg, justifyContent: 'center' },
  key: { width: 76, height: 76, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: fonts.medium, fontSize: 28 },
});
