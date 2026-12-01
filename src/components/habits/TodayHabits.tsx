import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import type { Habit } from '@/domain/types';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Props = {
  habits: Habit[];
  /** Ids of habits ticked today. */
  done: Set<string>;
  onToggle: (habitId: string, done: boolean) => void;
  onManage: () => void;
};

// Today's habits as one quiet row of chips under the week strip (vault
// Decision 0011): tap to tick, tap again to untick. Keeps the Journal calm
// (Decision 0007): no counts, no streaks here; those live on the Habits screen.
export function TodayHabits({ habits, done, onToggle, onManage }: Props) {
  const colors = useColors();
  return (
    <View style={styles.wrap}>
      <Text style={[type.label, { color: colors.textSecondary }]}>TODAY</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {habits.map((h) => {
          const on = done.has(h.id);
          return (
            <PressableScale
              key={h.id}
              onPress={() => onToggle(h.id, !on)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={h.name}
              style={[styles.chip, { backgroundColor: on ? colors.accentTint : colors.elevated }]}>
              <Text style={[styles.text, { color: on ? colors.accent : colors.textSecondary }]}>
                {on ? '✓  ' : ''}
                {h.name}
              </Text>
            </PressableScale>
          );
        })}
        <PressableScale
          onPress={onManage}
          accessibilityRole="button"
          accessibilityLabel={habits.length ? 'Edit habits' : 'Track a habit'}
          style={[styles.chip, styles.ghost, { borderColor: colors.line }]}>
          <Text style={[styles.text, { color: colors.textSecondary }]}>{habits.length ? 'Edit' : '+ Track a habit'}</Text>
        </PressableScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  row: { gap: space.sm, paddingVertical: 2 },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md + 2, paddingVertical: space.sm },
  ghost: { borderWidth: 1, backgroundColor: 'transparent' },
  text: { fontFamily: fonts.semibold, fontSize: 14 },
});
