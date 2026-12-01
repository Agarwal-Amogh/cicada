import { StyleSheet, Text } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { formatEntryTime } from '@/domain/dates';
import type { EntryWithTags } from '@/domain/types';
import { radius, space, type, useColors } from '@/theme/tokens';

// A past entry: text only, three lines, the date underneath (Board 1, 1C).
// Tags stay out of sight here (Decision 0007). Tap to read the whole entry.
export function EntryCard({ entry, onPress }: { entry: EntryWithTags; onPress: () => void }) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Opens the entry"
      style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[type.entrySmall, { color: colors.text }]} numberOfLines={3}>
        {entry.body}
      </Text>
      <Text style={[type.caption, { color: colors.textSecondary }]}>{formatEntryTime(entry.createdAt)}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: space.lg, gap: space.sm },
});
