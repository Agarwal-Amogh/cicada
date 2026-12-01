import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { formatEntryTime } from '@/domain/dates';
import { KEEP_DAYS } from '@/domain/recentlyDeleted';
import type { EntryWithTags } from '@/domain/types';
import { riseIn, sinkOut } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];

// Reading one entry (like opening an entry in Apple Journal): the date, the
// title, the whole text, and the mood if one was tapped. ··· holds Delete,
// which moves the entry to Recently Deleted for 30 days.
export default function EntryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store, changed } = useData();
  const [entry, setEntry] = useState<EntryWithTags | null | undefined>(undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!store || !id) return;
    let live = true;
    store.getEntry(id).then((e) => live && setEntry(e));
    return () => {
      live = false;
    };
  }, [store, id]);

  // Android Back closes the ··· menu first (Motion rule 14).
  useEffect(() => {
    if (!menuOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMenuOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [menuOpen]);

  const remove = async () => {
    if (!store || !entry) return;
    await store.deleteEntry(entry.id, Date.now());
    setConfirming(false);
    changed();
    router.back();
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={[styles.round, { backgroundColor: colors.elevated }]}>
          <Text style={[styles.glyph, { color: colors.text }]}>‹</Text>
        </PressableScale>
        {entry && !entry.deletedAt && (
          <PressableScale
            onPress={() => setMenuOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityLabel="More"
            accessibilityState={{ expanded: menuOpen }}
            style={[styles.round, { backgroundColor: colors.elevated }]}>
            <Text style={[styles.glyph, { color: colors.text }]}>···</Text>
          </PressableScale>
        )}
      </View>

      {menuOpen && (
        <Animated.View
          entering={reduceMotion ? undefined : riseIn()}
          exiting={reduceMotion ? undefined : sinkOut}
          style={[styles.menu, { top: insets.top + space.sm + 52, backgroundColor: colors.surface, borderColor: colors.line }]}>
          <PressableScale
            onPress={() => {
              setMenuOpen(false);
              setConfirming(true);
            }}
            accessibilityRole="button"
            style={styles.menuItem}>
            <Text style={[styles.menuText, { color: colors.danger }]}>Delete</Text>
          </PressableScale>
        </Animated.View>
      )}

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        {entry === null && (
          <Text style={[type.entry, { color: colors.textSecondary }]}>This entry has been deleted for good.</Text>
        )}
        {entry && (
          <>
            <Text style={[type.caption, { color: colors.textSecondary }]}>{formatEntryTime(entry.createdAt)}</Text>
            {entry.title && (
              <Text style={[type.title, { color: colors.text }]} accessibilityRole="header">
                {entry.title}
              </Text>
            )}
            <Text style={[type.entry, { color: colors.text }]} selectable>
              {entry.body}
            </Text>
            {entry.mood !== null && (
              <View style={[styles.mood, { backgroundColor: colors.accentTint }]}>
                <Text style={[type.callout, { color: colors.accent }]}>Felt {MOODS[entry.mood - 1].toLowerCase()}</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {confirming && (
        <ConfirmDialog
          title="Delete this entry?"
          message={`It moves to Recently Deleted, where you can restore it for ${KEEP_DAYS} days. Until then it's left out of your patterns.`}
          confirmLabel="Delete"
          destructive
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.md },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  menu: {
    position: 'absolute',
    right: space.md,
    zIndex: 2,
    minWidth: 180,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.xs,
  },
  menuItem: { paddingHorizontal: space.lg, paddingVertical: space.md },
  menuText: { fontFamily: fonts.semibold, fontSize: 16 },
  content: { paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.md },
  mood: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2, marginTop: space.sm },
});
