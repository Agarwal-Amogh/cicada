import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { openFrom, type ViewRef } from '@/components/morph/origin';
import { PressableScale } from '@/components/PressableScale';
import { startOfDay } from '@/domain/dates';
import { CARD_MAX_LINES, entryMood } from '@/domain/journalColumns';
import { plainText } from '@/domain/richText';
import type { EntryWithTags } from '@/domain/types';
import { radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// One entry on home (Decision 0014, the "kept" look): its own near-white card
// on the cream ground, the day and date at the top left, one mood dot at the
// top right, the words lower down. Photos stay inside the entry.
export function JournalCard({ entry, onPress }: { entry: EntryWithTags; onPress: () => void }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const mood = entryMood(entry);
  const d = startOfDay(entry.day);
  const words = plainText(entry.body).replace(/\s*\n\s*/g, ' ');
  const short = words.trim().length < 40;
  // The entry grows out of this card and shrinks back into it.
  const ref = useRef<ViewRef>(null);
  const open = () => openFrom(ref.current, { radius: radius.lg, color: colors.surface, shape: 'card' }, onPress);

  return (
    <View ref={ref} collapsable={false}>
    <PressableScale
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}. ${entry.title ?? entry.body}`}
      accessibilityHint="Opens the entry"
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={styles.top}>
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          <Text style={{ color: colors.text, fontFamily: type.headline.fontFamily }}>{WEEKDAYS[d.getDay()]}</Text> {d.getDate()}{' '}
          {MONTHS[d.getMonth()]}
        </Text>
        {mood !== null && (
          <View style={[styles.dot, { backgroundColor: moodColor(mood), borderColor: colors.moodRing }]} />
        )}
      </View>
      <Text style={[type.cardText, { color: colors.text, marginTop: short ? space.lg : space.xl + space.xs }]} numberOfLines={CARD_MAX_LINES}>
        {entry.title ? `${entry.title}. ` : ''}
        {words}
      </Text>
    </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.md + 2, paddingBottom: space.lg, borderWidth: StyleSheet.hairlineWidth },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: StyleSheet.hairlineWidth },
});
