import * as Crypto from 'expo-crypto';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { type ComponentRef, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOCK_SIDE, TAB_BAR_HEIGHT } from '@/components/AppTabs';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { useKeyboardHeight } from '@/components/useKeyboardHeight';
import { IdeasCard } from '@/components/write/IdeasCard';
import { MoodSheet } from '@/components/write/MoodSheet';
import { useDictation } from '@/components/write/useDictation';
import { useData, useDays, useEntries } from '@/data/DataProvider';
import { savePhotos } from '@/data/photos';
import { dayKey } from '@/domain/dates';
import { tagAndSave } from '@/insights/tagger/runTagger';
import { writingIdeas } from '@/insights/writingIdeas';
import { dockSwap, riseIn, sinkOut } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const MAX_PHOTOS = 6;

// Writing (Decision 0013, after Apple Journal): back and ✓ on top, the title
// and the words, and a dock at the bottom in the tab bar's place: photos (no
// video), the camera for a quick shot, the mic to dictate (on the phone
// only), and ✦ for something to write about. ✓ asks the one-tap mood, then
// saves. Back also keeps what you wrote.
export default function WriteScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const keyboard = useKeyboardHeight();
  const { store, changed } = useData();
  const entries = useEntries();
  const today = useMemo(() => dayKey(new Date()), []);
  const days = useDays(today, today);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [moodOpen, setMoodOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const saving = useRef(false);
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);
  const pendingMood = useRef<number | null | undefined>(undefined);

  const ideas = useMemo(() => writingIdeas(entries ?? [], days ?? [], today), [entries, days, today]);
  const canSave = body.trim().length > 0 || photos.length > 0;

  const say = useCallback((text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(null), 3500);
  }, []);
  const onDictationProblem = useCallback(
    (problem: 'unavailable' | 'denied') =>
      say(
        problem === 'denied'
          ? 'Microphone access is off. You can turn it on in Settings.'
          : "This phone can't take dictation offline yet. Cicada doesn't send your voice anywhere.",
      ),
    [say],
  );
  const dictation = useDictation(
    (phrase) => setBody((b) => (b && !/\s$/.test(b) ? `${b} ${phrase}` : b + phrase)),
    onDictationProblem,
  );

  const save = useCallback(
    async (mood: number | null) => {
      if (saving.current) return;
      saving.current = true;
      dictation.stop();
      if (store && (body.trim() || photos.length)) {
        const now = Date.now();
        const entry = {
          id: Crypto.randomUUID(),
          createdAt: now,
          day: dayKey(new Date(now)),
          title: title.trim() || null,
          body: body.trim(),
          mood,
          source: 'user' as const,
        };
        await savePhotos(entry.id, photos).catch(() => {});
        await store.addEntry(entry);
        changed();
        // Tag in the background; the screen closes straight away. Backfill retries if this is cut short.
        if (entry.body) tagAndSave(store, entry).then(changed, () => {});
      }
      router.back();
    },
    [store, title, body, photos, changed, dictation],
  );

  // Android Back closes what's open first (Motion rule 14), then saves and leaves.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (moodOpen) setMoodOpen(false);
      else if (ideasOpen) setIdeasOpen(false);
      else if (dictation.state === 'listening') dictation.stop();
      else save(null);
      return true;
    });
    return () => sub.remove();
  }, [moodOpen, ideasOpen, dictation, save]);

  const pickMood = (mood: number | null) => {
    pendingMood.current = mood;
    setMoodOpen(false);
  };
  // Save once the sheet has sunk away, so nothing jumps mid-animation.
  const onMoodClosed = useCallback(() => {
    if (pendingMood.current !== undefined) save(pendingMood.current);
  }, [save]);

  const addFromLibrary = async () => {
    setIdeasOpen(false);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.8,
    });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
  };
  const takePhoto = async () => {
    setIdeasOpen(false);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      say('Camera access is off. You can turn it on in Settings.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled) setPhotos((p) => [...p, res.assets[0].uri].slice(0, MAX_PHOTOS));
  };
  const dictate = async () => {
    setIdeasOpen(false);
    Keyboard.dismiss();
    await dictation.start();
  };

  const dockBottom = Math.max(keyboard, insets.bottom) + space.md;
  const listening = dictation.state === 'listening';

  return (
    <View style={[styles.screen, { backgroundColor: colors.page, paddingTop: insets.top + space.sm }]}>
      <View style={styles.bar}>
        <RoundButton label="Back" onPress={() => save(null)}>
          <Icon name="back" color={colors.text} />
        </RoundButton>
        <RoundButton
          label="Done"
          accent
          disabled={!canSave}
          onPress={() => {
            // The sheet rises from the bottom edge, so the keyboard goes first.
            Keyboard.dismiss();
            dictation.stop();
            setIdeasOpen(false);
            setMoodOpen(true);
          }}>
          <Text style={[styles.glyph, { color: canSave ? colors.onAccent : colors.textSecondary }]}>✓</Text>
        </RoundButton>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.page, { paddingBottom: dockBottom + TAB_BAR_HEIGHT + space.xxl }]}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Title"
          placeholderTextColor={colors.textSecondary}
          style={[styles.title, { color: colors.text }]}
          returnKeyType="next"
          onSubmitEditing={() => bodyRef.current?.focus()}
          submitBehavior="submit"
        />
        <View style={[styles.hair, { backgroundColor: colors.line }]} />
        <TextInput
          ref={bodyRef}
          value={body}
          onChangeText={setBody}
          placeholder="Start writing…"
          placeholderTextColor={colors.textSecondary}
          multiline
          autoFocus
          scrollEnabled={false}
          textAlignVertical="top"
          onFocus={() => setIdeasOpen(false)}
          style={[styles.body, { color: colors.text }]}
        />
        {listening && dictation.partial ? (
          <Text style={[type.entry, { color: colors.textSecondary }]}>{dictation.partial}</Text>
        ) : null}
        {photos.map((uri) => (
          <Animated.View key={uri} entering={reduceMotion ? undefined : riseIn()} exiting={reduceMotion ? undefined : sinkOut}>
            <Image source={{ uri }} style={[styles.photo, { backgroundColor: colors.elevated }]} contentFit="cover" accessibilityLabel="Photo" />
            <PressableScale
              onPress={() => setPhotos((p) => p.filter((x) => x !== uri))}
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              style={[styles.remove, { backgroundColor: colors.scrim }]}>
              <Icon name="close" size={14} color={colors.onAccent} />
            </PressableScale>
          </Animated.View>
        ))}
      </ScrollView>

      <View style={[styles.toolArea, { bottom: dockBottom }]} pointerEvents="box-none">
        {notice && (
          <Animated.View
            entering={reduceMotion ? undefined : riseIn()}
            exiting={reduceMotion ? undefined : sinkOut}
            style={[styles.notice, { backgroundColor: colors.dock }]}>
            <Text style={[type.callout, { color: colors.onDock }]}>{notice}</Text>
          </Animated.View>
        )}
        {ideasOpen && (
          <IdeasCard
            ideas={ideas}
            onPick={(idea) => {
              setTitle(idea);
              setIdeasOpen(false);
              bodyRef.current?.focus();
            }}
          />
        )}
        <Animated.View entering={reduceMotion ? undefined : dockSwap.in} style={styles.dock}>
          {listening ? (
            <View style={[styles.pill, styles.listening, { backgroundColor: colors.dock }]} accessibilityLiveRegion="polite">
              <View style={[styles.rec, { backgroundColor: colors.danger }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.pillText, { color: colors.onDock }]}>Listening</Text>
                <Text style={[type.caption, { color: colors.onDockSecondary }]}>On this phone</Text>
              </View>
              <PressableScale
                onPress={dictation.stop}
                accessibilityRole="button"
                accessibilityLabel="Stop dictating"
                style={[styles.stop, { backgroundColor: colors.knob }]}>
                <Icon name="stop" size={14} color={colors.onKnob} />
              </PressableScale>
            </View>
          ) : (
            <View style={[styles.pill, { backgroundColor: colors.dock }]}>
              <DockButton label="Add photos" onPress={addFromLibrary} disabled={photos.length >= MAX_PHOTOS}>
                <Icon name="photo" size={22} color={colors.onDock} />
              </DockButton>
              <DockButton label="Take a photo" onPress={takePhoto} disabled={photos.length >= MAX_PHOTOS}>
                <Icon name="camera" size={22} color={colors.onDock} />
              </DockButton>
              <DockButton label="Dictate" onPress={dictate}>
                <Icon name="mic" size={22} color={colors.onDock} />
              </DockButton>
            </View>
          )}
          <PressableScale
            onPress={() => {
              Keyboard.dismiss();
              setIdeasOpen((o) => !o);
            }}
            accessibilityRole="button"
            accessibilityLabel="Something to write about"
            accessibilityState={{ expanded: ideasOpen }}
            style={[styles.spark, { backgroundColor: ideasOpen ? colors.accent : colors.dock }]}>
            <Text style={[styles.sparkGlyph, { color: ideasOpen ? colors.onAccent : colors.onDock }]}>✦</Text>
          </PressableScale>
        </Animated.View>
      </View>

      <MoodSheet open={moodOpen} onPick={pickMood} onClosed={onMoodClosed} />
    </View>
  );
}

function DockButton({ label, onPress, disabled, children }: { label: string; onPress: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.dockButton, disabled && { opacity: 0.4 }]}>
      {children}
    </PressableScale>
  );
}

function RoundButton({
  label,
  onPress,
  accent,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  accent?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.round, { backgroundColor: accent && !disabled ? colors.accent : colors.elevated }]}>
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.md },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 24 },
  page: { paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.sm },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, paddingVertical: space.sm },
  hair: { height: StyleSheet.hairlineWidth, marginBottom: space.sm },
  body: { minHeight: 220, fontFamily: fonts.read, fontSize: 18, lineHeight: 27, paddingTop: space.sm },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, marginTop: space.sm },
  remove: { position: 'absolute', top: space.md + space.sm, right: space.sm, width: 30, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  toolArea: { position: 'absolute', left: DOCK_SIDE, right: DOCK_SIDE, gap: space.sm },
  notice: { borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  dock: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  pill: { flex: 1, height: TAB_BAR_HEIGHT, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: space.sm },
  listening: { justifyContent: 'flex-start', gap: space.md, paddingLeft: space.lg, paddingRight: space.xs + 1 },
  rec: { width: 9, height: 9, borderRadius: 5 },
  pillText: { fontFamily: fonts.semibold, fontSize: 14 },
  stop: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dockButton: { width: 52, height: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  spark: { width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sparkGlyph: { fontSize: 19, lineHeight: 22 },
});
