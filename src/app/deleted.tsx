import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PressableScale } from '@/components/PressableScale';
import { useData, useDeletedEntries } from '@/data/DataProvider';
import { deletePhotos } from '@/data/photos';
import { formatEntryTime } from '@/domain/dates';
import { daysLeft, KEEP_DAYS } from '@/domain/recentlyDeleted';
import type { EntryWithTags } from '@/domain/types';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Pending = { kind: 'one'; entry: EntryWithTags } | { kind: 'all' } | null;

// Recently Deleted (like Apple's): deleted entries wait here for 30 days.
// Restore puts one back in the journal and the patterns; Delete forever
// removes it for good, after a confirm that says it can't be undone.
export default function DeletedScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { store, changed } = useData();
  const entries = useDeletedEntries();
  const [pending, setPending] = useState<Pending>(null);
  // Read once per visit: "days left" doesn't need to tick while the screen is open.
  const [now] = useState(() => Date.now());

  const restore = async (e: EntryWithTags) => {
    await store?.restoreEntry(e.id);
    changed();
  };

  const confirmPurge = async () => {
    if (!store || !pending) return;
    // An entry's photos go with it, for good.
    const purge = async (id: string) => {
      await store.purgeEntry(id);
      deletePhotos(id);
    };
    if (pending.kind === 'one') await purge(pending.entry.id);
    else for (const e of entries ?? []) await purge(e.id);
    setPending(null);
    changed();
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
        {!!entries?.length && (
          <PressableScale onPress={() => setPending({ kind: 'all' })} accessibilityRole="button" style={styles.textButton}>
            <Text style={[styles.textButtonLabel, { color: colors.danger }]}>Delete all</Text>
          </PressableScale>
        )}
      </View>

      <FlatList
        data={entries ?? []}
        keyExtractor={(e) => e.id}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
              Recently Deleted
            </Text>
            <Text style={[type.subtitle, { color: colors.textSecondary }]}>
              {`Entries stay here for ${KEEP_DAYS} days, then they're deleted for good. They're left out of your patterns until you restore them.`}
            </Text>
          </View>
        }
        ListEmptyComponent={
          entries ? (
            <Text style={[type.entry, styles.empty, { color: colors.textSecondary }]}>Nothing here.</Text>
          ) : undefined
        }
        renderItem={({ item }) => {
          const left = daysLeft(item.deletedAt ?? now, now);
          return (
            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <Text style={[type.entrySmall, { color: colors.text }]} numberOfLines={3}>
                {item.title ? `${item.title}. ` : ''}
                {item.body}
              </Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>
                {formatEntryTime(item.createdAt)} · {left === 1 ? '1 day left' : `${left} days left`}
              </Text>
              <View style={styles.actions}>
                <PressableScale
                  onPress={() => restore(item)}
                  accessibilityRole="button"
                  accessibilityLabel="Restore entry"
                  style={[styles.action, { backgroundColor: colors.accentTint }]}>
                  <Text style={[styles.actionText, { color: colors.accent }]}>Restore</Text>
                </PressableScale>
                <PressableScale
                  onPress={() => setPending({ kind: 'one', entry: item })}
                  accessibilityRole="button"
                  accessibilityLabel="Delete entry forever"
                  style={[styles.action, { backgroundColor: colors.elevated }]}>
                  <Text style={[styles.actionText, { color: colors.danger }]}>Delete forever</Text>
                </PressableScale>
              </View>
            </View>
          );
        }}
      />

      {pending && (
        <ConfirmDialog
          title={pending.kind === 'one' ? 'Delete forever?' : `Delete all ${entries?.length ?? 0} entries forever?`}
          message="This can't be undone. The entry is removed from your phone for good."
          confirmLabel="Delete forever"
          destructive
          onConfirm={confirmPurge}
          onCancel={() => setPending(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.md },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 24 },
  textButton: { paddingHorizontal: space.md, paddingVertical: space.sm },
  textButtonLabel: { fontFamily: fonts.semibold, fontSize: 15 },
  content: { paddingHorizontal: space.lg, paddingTop: space.md },
  header: { gap: space.sm, marginBottom: space.lg },
  empty: { marginTop: space.lg },
  card: { borderRadius: radius.md, padding: space.lg, gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  action: { flex: 1, borderRadius: radius.pill, paddingVertical: space.sm + 2, alignItems: 'center' },
  actionText: { fontFamily: fonts.semibold, fontSize: 14 },
});
