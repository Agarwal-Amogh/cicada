import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { addDays, dayKey, formatDay } from '@/domain/dates';
import type { Entry, EntryKind } from '@/domain/types';
import { tagAndSave } from '@/insights/tagger/runTagger';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const MAX_CHARS = 10_000;
const OPENS_IN = [
  { label: 'In a month', days: 30 },
  { label: 'In 6 months', days: 182 },
  { label: 'In a year', days: 365 },
];

const COPY: Record<Exclude<EntryKind, 'journal'>, { title: string; hint: string; placeholder: string }> = {
  dream: {
    title: 'A dream',
    hint: 'Write it down before it fades. Dreams stay in their own journal and never change your mood patterns.',
    placeholder: 'What happened in the dream?',
  },
  decision: {
    title: 'A decision',
    hint: 'What did you decide, and why? In a month Cicada will ask how it turned out.',
    placeholder: 'I decided to… because…',
  },
  letter: {
    title: 'A letter to future you',
    hint: 'It stays sealed until the day you pick. Nothing in the app can read it before then, not even search.',
    placeholder: 'Dear me,',
  },
};

// Writing for the other kinds of entry: dreams, decisions (and later, how a
// decision turned out) and letters to your future self. Ordinary journal
// entries keep using the main write screen.
export default function ComposeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { store, changed } = useData();
  const params = useLocalSearchParams<{ kind?: string; followsUp?: string }>();
  const kind: Exclude<EntryKind, 'journal'> = params.kind === 'decision' || params.kind === 'letter' ? params.kind : 'dream';
  const followsUp = kind === 'decision' && typeof params.followsUp === 'string' && params.followsUp ? params.followsUp : null;
  const today = useMemo(() => dayKey(new Date()), []);
  const [body, setBody] = useState('');
  const [opensIn, setOpensIn] = useState(OPENS_IN[2].days);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = followsUp
    ? { title: 'How it turned out', hint: 'Looking back, how did the decision go? Would you make it again?', placeholder: 'It turned out…' }
    : COPY[kind];
  const canSave = !!store && body.trim().length > 0 && !saving;

  const save = async () => {
    if (!canSave || !store) return;
    setSaving(true);
    setError(null);
    const entry: Entry = {
      id: Crypto.randomUUID(),
      createdAt: Date.now(),
      day: today,
      title: null,
      body: body.trim(),
      mood: null,
      source: 'user',
      kind,
      revealOn: kind === 'letter' ? addDays(today, opensIn) : null,
      followsUp,
    };
    try {
      await store.addEntry(entry);
      changed();
      // Letters are not tagged: they stay unread until they open.
      if (kind !== 'letter') tagAndSave(store, entry).then(changed, () => {});
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: colors.page }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
        <PressableScale onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" style={[styles.round, { backgroundColor: colors.surface }]}>
          <Icon name="close" color={colors.text} />
        </PressableScale>
        <PressableScale
          onPress={save}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          style={[styles.save, { backgroundColor: canSave ? colors.accent : colors.elevated }]}>
          <Text style={[type.callout, { color: canSave ? colors.onAccent : colors.textSecondary, fontFamily: fonts.semibold }]}>
            {kind === 'letter' ? 'Seal it' : 'Save'}
          </Text>
        </PressableScale>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <Text style={[type.title, { color: colors.text }]} accessibilityRole="header">
          {copy.title}
        </Text>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{copy.hint}</Text>
        {kind === 'letter' && (
          <View style={styles.chips}>
            {OPENS_IN.map((o) => (
              <PressableScale
                key={o.days}
                onPress={() => setOpensIn(o.days)}
                accessibilityRole="radio"
                accessibilityState={{ selected: opensIn === o.days }}
                style={[styles.chip, { backgroundColor: opensIn === o.days ? colors.accent : colors.elevated }]}>
                <Text style={[type.caption, { color: opensIn === o.days ? colors.onAccent : colors.text }]}>{o.label}</Text>
              </PressableScale>
            ))}
          </View>
        )}
        {kind === 'letter' && (
          <Text style={[type.caption, { color: colors.textSecondary }]}>Opens on {formatDay(addDays(today, opensIn))}.</Text>
        )}
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={copy.placeholder}
          placeholderTextColor={colors.textSecondary}
          multiline
          autoFocus
          maxLength={MAX_CHARS}
          textAlignVertical="top"
          style={[type.entry, styles.input, { color: colors.text }]}
        />
        {error && <Text style={[type.caption, { color: colors.danger }]}>{error}</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.md + 2 },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  save: { borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm + 2 },
  content: { padding: space.lg, gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.sm },
  input: { minHeight: 240, paddingTop: space.md },
});
