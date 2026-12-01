import { type ReactNode, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { openFrom, type ViewRef } from '@/components/morph/origin';
import { PressableScale } from '@/components/PressableScale';
import { startOfDay } from '@/domain/dates';
import { CARD_MAX_LINES, entryMood } from '@/domain/journalColumns';
import { plainText } from '@/domain/richText';
import type { EntryWithTags } from '@/domain/types';
import { radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// A card showing less than this much of itself (under the dock, at the
// screen's edge) doesn't open: the tap was most likely meant for the dock.
const MIN_VISIBLE = 0.25;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// One entry on home (Decision 0014, the "kept" look): its own near-white card
// on the cream ground, the day and date at the top left, one mood dot at the
// top right, the words lower down. Photos stay inside the entry.
export function JournalCard({
  entry,
  onPress,
  cover,
  visible,
}: {
  entry: EntryWithTags;
  onPress: () => void;
  /** What lies over the card where it lives, for the entry to land under. */
  cover?: ReactNode;
  /** The part of the screen where cards show; a card mostly outside it ignores taps. */
  visible?: { top: number; bottom: number };
}) {
  const colors = useColors();
  const d = startOfDay(entry.day);
  // The entry grows out of this card and shrinks back into it, carrying the
  // card's face so the shape landing is the card itself.
  const ref = useRef<ViewRef>(null);
  const open = () =>
    openFrom(
      ref.current,
      { radius: radius.lg, color: colors.surface, border: colors.line, shape: 'card',
        face: (
          <View style={[styles.card, styles.ghost]}>
            <CardFace entry={entry} />
          </View>
        ),
        cover,
      },
      onPress,
      visible && { ...visible, fraction: MIN_VISIBLE },
    );

  return (
    <View ref={ref} collapsable={false}>
      <PressableScale
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}. ${entry.title ?? entry.body}`}
        accessibilityHint="Opens the entry"
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <CardFace entry={entry} />
      </PressableScale>
    </View>
  );
}

// What a card shows inside its frame: the date, the mood dot and the words.
// The growing entry carries a copy in a see-through frame (`ghost`) of the
// same padding and border, so it lines up with the card exactly.
function CardFace({ entry }: { entry: EntryWithTags }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const mood = entryMood(entry);
  const d = startOfDay(entry.day);
  const words = plainText(entry.body).replace(/\s*\n\s*/g, ' ');
  const short = words.trim().length < 40;
  return (
    <>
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
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.md + 2, paddingBottom: space.lg, borderWidth: StyleSheet.hairlineWidth },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: StyleSheet.hairlineWidth },
  ghost: { borderColor: 'transparent' },
});
