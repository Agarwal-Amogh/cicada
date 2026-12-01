import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { digitRoll } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { type, useColors } from '@/theme/tokens';

// The calendar's big day number (from the "kept" video, Decision 0013).
// Each digit is keyed by its place and value, so only the digits that change
// roll: the old one lifts away, the new one rises in, left to right.
export function BigDate({ day }: { day: number }) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const digits = String(day).split('');
  return (
    <View style={styles.row} accessible accessibilityLabel={String(day)}>
      {digits.map((d, i) => (
        <Animated.View
          key={`${digits.length}-${i}-${d}`}
          entering={reduceMotion ? undefined : digitRoll.in(i)}
          exiting={reduceMotion ? undefined : digitRoll.out}>
          <Text style={[type.bigDate, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{d}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: type.bigDate.lineHeight, overflow: 'hidden' },
});
