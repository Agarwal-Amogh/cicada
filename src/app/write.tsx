import * as Crypto from 'expo-crypto';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOCK_SIDE, TAB_BAR_HEIGHT } from '@/components/AppTabs';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FloatingPane } from '@/components/FloatingPane';
import { Icon } from '@/components/Icon';
import { MorphScreen } from '@/components/morph/MorphScreen';
import { PressableScale } from '@/components/PressableScale';
import { useKeyboardHeight } from '@/components/useKeyboardHeight';
import { MoodSheet } from '@/components/write/MoodSheet';
import { useDictation } from '@/components/write/useDictation';
import { useData, useDays, useEntries } from '@/data/DataProvider';
import { deletePhotoFile, listPhotos, savePhotos } from '@/data/photos';
import { dayKey, formatDay } from '@/domain/dates';
import { KEEP_DAYS } from '@/domain/recentlyDeleted';
import { toggleLinePrefix, wrapSelection } from '@/domain/richText';
import type { EntryWithTags } from '@/domain/types';
import { tagAndSave } from '@/insights/tagger/runTagger';
import { writingIdeas } from '@/insights/writingIdeas';
import { dockSwap, riseIn, sinkOut } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const MAX_PHOTOS = 6;
type Pane = 'none' | 'ideas' | 'format' | 'menu';
const KINDS = [
  { kind: 'dream', label: 'Log a dream' },
  { kind: 'decision', label: 'Record a decision' },
  { kind: 'letter', label: 'Letter to future me' },
] as const;

// Writing and editing (Decision 0013, the Board 4 mockup, after Apple
// Journal). Top: back, Aa (formatting), ··· (the date, delete) and ✓. The
// title, a ✦ topic line if one was picked, the words, the photos. The dock
// sits in the tab bar's place: photos (no video), the camera, the mic to
// dictate (on the phone only) and ✦ for something to write about. ✓ asks the
// one-tap mood, then saves. Back also keeps what you wrote.
export default function WriteScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const keyboard = useKeyboardHeight();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { store, changed } = useData();
  const entries = useEntries();
  const today = useMemo(() => dayKey(new Date()), []);
  const days = useDays(today, today);

  const [editing, setEditing] = useState<EntryWithTags | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [prompt, setPrompt] = useState<string | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [pane, setPane] = useState<Pane>('none');
  const [moodOpen, setMoodOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const saving = useRef(false);
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);
  const pendingMood = useRef<number | null | undefined>(undefined);

  // Editing an older entry: load it once.
  useEffect(() => {
    if (!store || !id) return;
    let live = true;
    store.getEntry(id).then((e) => {
      if (!live || !e) return;
      setEditing(e);
      setTitle(e.title ?? '');
      setBody(e.body);
      setPhotos(listPhotos(e.id));
    });
    return () => {
      live = false;
    };
  }, [store, id]);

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
    async (mood: number | null | undefined) => {
      if (saving.current) return;
      saving.current = true;
      dictation.stop();
      const finalTitle = title.trim() || prompt || null;
      if (store && editing) {
        const change = { title: finalTitle, body: body.trim(), mood: mood === undefined || mood === null ? editing.mood : mood };
        await store.updateEntry(editing.id, change);
        removed.forEach(deletePhotoFile);
        const added = photos.filter((p) => !p.includes(`/photos/${editing.id}/`));
        await savePhotos(editing.id, added).catch(() => {});
        changed();
        if (change.body) tagAndSave(store, { ...editing, ...change }).then(changed, () => {});
      } else if (store && (body.trim() || photos.length)) {
        const now = Date.now();
        const entry = {
          id: Crypto.randomUUID(),
          createdAt: now,
          day: dayKey(new Date(now)),
          title: finalTitle,
          body: body.trim(),
          mood: mood ?? null,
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
    [store, editing, title, prompt, body, photos, removed, changed, dictation],
  );

  // Android Back closes what's open first (Motion rule 14), then saves and leaves.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirming) return false;
      if (moodOpen) setMoodOpen(false);
      else if (pane !== 'none') setPane('none');
      else if (dictation.state === 'listening') dictation.stop();
      else save(undefined);
      return true;
    });
    return () => sub.remove();
  }, [moodOpen, pane, confirming, dictation, save]);

  const pickMood = (mood: number | null) => {
    pendingMood.current = mood;
    setMoodOpen(false);
  };
  // Save once the sheet has sunk away, so nothing jumps mid-animation.
  const onMoodClosed = useCallback(() => {
    if (pendingMood.current !== undefined) save(pendingMood.current);
  }, [save]);

  const addFromLibrary = async () => {
    setPane('none');
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.8,
    });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
  };
  const takePhoto = async () => {
    setPane('none');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      say('Camera access is off. You can turn it on in Settings.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled) setPhotos((p) => [...p, res.assets[0].uri].slice(0, MAX_PHOTOS));
  };
  const dictate = async () => {
    setPane('none');
    Keyboard.dismiss();
    await dictation.start();
  };
  const removePhoto = (uri: string) => {
    setPhotos((p) => p.filter((x) => x !== uri));
    if (editing && uri.includes(`/photos/${editing.id}/`)) setRemoved((r) => [...r, uri]);
  };

  // Aa: wrap the selection in a mark, or start the line with a list or quote marker.
  const format = (kind: '**' | '*' | '__' | '~~' | '• ' | '1. ' | '> ') => {
    const r =
      kind === '• ' || kind === '1. ' || kind === '> '
        ? toggleLinePrefix(body, selection.start, kind)
        : wrapSelection(body, selection.start, selection.end, kind);
    setBody(r.text);
    setSelection({ start: r.cursor, end: r.cursor });
    bodyRef.current?.focus();
  };

  const remove = async () => {
    setConfirming(false);
    saving.current = true;
    dictation.stop();
    if (store && editing) {
      await store.deleteEntry(editing.id, Date.now());
      changed();
      // Leave both the editor and the deleted entry's reader.
      router.dismissAll();
      return;
    }
    router.back();
  };

  const dockBottom = Math.max(keyboard, insets.bottom) + space.md;
  const paneBottom = dockBottom + TAB_BAR_HEIGHT + space.sm;
  const listening = dictation.state === 'listening';
  const written = editing ? formatDay(editing.day) : 'Today';

  return (
    <MorphScreen color={colors.page}>
      <View style={[styles.screen, { backgroundColor: colors.page, paddingTop: insets.top + space.sm }]}>
        <View style={styles.bar}>
          <RoundButton label="Back" onPress={() => save(undefined)}>
            <Icon name="back" color={colors.text} />
          </RoundButton>
          <View style={styles.flex} />
          <PressableScale
            onPress={() => setPane(pane === 'format' ? 'none' : 'format')}
            accessibilityRole="button"
            accessibilityLabel="Format"
            accessibilityState={{ expanded: pane === 'format' }}
            style={[styles.aa, { backgroundColor: pane === 'format' ? colors.accent : colors.elevated }]}>
            <Text style={[styles.aaText, { color: pane === 'format' ? colors.onAccent : colors.text }]}>Aa</Text>
          </PressableScale>
          <RoundButton label="More" onPress={() => setPane(pane === 'menu' ? 'none' : 'menu')}>
            <Icon name="more" color={colors.text} />
          </RoundButton>
          <RoundButton
            label="Done"
            accent
            disabled={!canSave}
            onPress={() => {
              // The sheet rises from the bottom edge, so the keyboard goes first.
              Keyboard.dismiss();
              dictation.stop();
              setPane('none');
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
          {prompt && (
            <Animated.View entering={reduceMotion ? undefined : riseIn()} style={styles.prompt}>
              <Text style={[styles.promptMark, { color: colors.accent }]}>✦</Text>
              <Text style={[type.entrySmall, styles.flex, { color: colors.accent }]}>{prompt}</Text>
              <PressableScale onPress={() => setPrompt(null)} accessibilityRole="button" accessibilityLabel="Remove topic" style={styles.promptX}>
                <Icon name="close" size={14} color={colors.textSecondary} />
              </PressableScale>
            </Animated.View>
          )}
          <TextInput
            ref={bodyRef}
            value={body}
            onChangeText={setBody}
            selection={selection}
            onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
            placeholder="Start writing…"
            placeholderTextColor={colors.textSecondary}
            multiline
            autoFocus={!id}
            scrollEnabled={false}
            textAlignVertical="top"
            onFocus={() => pane !== 'format' && setPane('none')}
            style={[styles.body, { color: colors.text }]}
          />
          {listening && dictation.partial ? (
            <Text style={[type.entry, { color: colors.textSecondary }]}>{dictation.partial}</Text>
          ) : null}
          {photos.map((uri) => (
            <Animated.View key={uri} entering={reduceMotion ? undefined : riseIn()} exiting={reduceMotion ? undefined : sinkOut}>
              <Image source={{ uri }} style={[styles.photo, { backgroundColor: colors.elevated }]} contentFit="cover" accessibilityLabel="Photo" />
              <PressableScale
                onPress={() => removePhoto(uri)}
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                style={[styles.remove, { backgroundColor: colors.scrim }]}>
                <Icon name="close" size={14} color={colors.onAccent} />
              </PressableScale>
            </Animated.View>
          ))}
        </ScrollView>

        {pane === 'menu' && (
          <Animated.View
            entering={reduceMotion ? undefined : riseIn()}
            exiting={reduceMotion ? undefined : sinkOut}
            style={[styles.menu, { top: insets.top + space.sm + 52, backgroundColor: colors.surface, borderColor: colors.line, shadowColor: colors.shadow }]}>
            <View style={styles.menuItem}>
              <Icon name="calendar" color={colors.text} />
              <View>
                <Text style={[styles.menuText, { color: colors.text }]}>Entry date</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>{written}</Text>
              </View>
            </View>
            <View style={[styles.hairM, { backgroundColor: colors.line }]} />
            {/* Other kinds of writing (moved here from You's Growth section). */}
            {!editing &&
              KINDS.map((k) => (
                <PressableScale
                  key={k.kind}
                  onPress={() => {
                    setPane('none');
                    router.replace(`/compose?kind=${k.kind}` as Href);
                  }}
                  accessibilityRole="button"
                  style={styles.menuItem}>
                  <Icon name="edit" color={colors.text} />
                  <Text style={[styles.menuText, { color: colors.text }]}>{k.label}</Text>
                </PressableScale>
              ))}
            {!editing && <View style={[styles.hairM, { backgroundColor: colors.line }]} />}
            <PressableScale
              onPress={() => {
                setPane('none');
                setConfirming(true);
              }}
              accessibilityRole="button"
              style={styles.menuItem}>
              <Icon name="trash" color={colors.danger} />
              <Text style={[styles.menuText, { color: colors.danger }]}>Delete</Text>
            </PressableScale>
          </Animated.View>
        )}

        {pane === 'format' && (
          <FloatingPane bottom={paneBottom}>
            <View style={styles.paneHead}>
              <Text style={[type.headline, { color: colors.text }]}>Format</Text>
              <PressableScale onPress={() => setPane('none')} accessibilityRole="button" accessibilityLabel="Close" style={[styles.x, { backgroundColor: colors.elevated }]}>
                <Icon name="close" size={14} color={colors.text} />
              </PressableScale>
            </View>
            <View style={[styles.segRow, { backgroundColor: colors.elevated }]}>
              <FormatButton label="Bold" onPress={() => format('**')} text="B" textStyle={{ fontFamily: fonts.bold }} />
              <FormatButton label="Italic" onPress={() => format('*')} text="I" textStyle={{ fontFamily: fonts.read, fontStyle: 'italic' }} divider />
              <FormatButton label="Underline" onPress={() => format('__')} text="U" textStyle={{ textDecorationLine: 'underline' }} divider />
              <FormatButton label="Strikethrough" onPress={() => format('~~')} text="S" textStyle={{ textDecorationLine: 'line-through' }} divider />
            </View>
            <View style={[styles.segRow, { backgroundColor: colors.elevated }]}>
              <FormatButton label="List" onPress={() => format('• ')} text="• List" small />
              <FormatButton label="Numbered list" onPress={() => format('1. ')} text="1. List" small divider />
              <FormatButton label="Quote" onPress={() => format('> ')} text="❝ Quote" small divider />
            </View>
          </FloatingPane>
        )}

        {pane === 'ideas' && (
          <FloatingPane bottom={paneBottom}>
            <View style={styles.paneHead}>
              <View style={styles.flex}>
                <Text style={[type.headline, { color: colors.text }]}>Something to write about</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>From what you’ve written lately</Text>
              </View>
              <PressableScale onPress={() => setPane('none')} accessibilityRole="button" accessibilityLabel="Close" style={[styles.x, { backgroundColor: colors.elevated }]}>
                <Icon name="close" size={14} color={colors.text} />
              </PressableScale>
            </View>
            {ideas.map((idea) => (
              <PressableScale
                key={idea}
                onPress={() => {
                  setPrompt(idea);
                  setPane('none');
                  bodyRef.current?.focus();
                }}
                accessibilityRole="button"
                style={[styles.idea, { backgroundColor: colors.elevated }]}>
                <Text style={[type.entrySmall, { color: colors.text }]}>{idea}</Text>
              </PressableScale>
            ))}
          </FloatingPane>
        )}

        <View style={[styles.toolArea, { bottom: dockBottom }]} pointerEvents="box-none">
          {notice && (
            <Animated.View
              entering={reduceMotion ? undefined : riseIn()}
              exiting={reduceMotion ? undefined : sinkOut}
              style={[styles.notice, { backgroundColor: colors.dock }]}>
              <Text style={[type.callout, { color: colors.onDock }]}>{notice}</Text>
            </Animated.View>
          )}
          <Animated.View entering={reduceMotion ? undefined : dockSwap.in} style={styles.dock}>
            {listening ? (
              <View style={[styles.pill, styles.listening, { backgroundColor: colors.dock }]} accessibilityLiveRegion="polite">
                <View style={[styles.rec, { backgroundColor: colors.danger }]} />
                <View style={styles.flex}>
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
                setPane(pane === 'ideas' ? 'none' : 'ideas');
              }}
              accessibilityRole="button"
              accessibilityLabel="Something to write about"
              accessibilityState={{ expanded: pane === 'ideas' }}
              style={[styles.spark, { backgroundColor: pane === 'ideas' ? colors.accent : colors.dock }]}>
              <Text style={[styles.sparkGlyph, { color: pane === 'ideas' ? colors.onAccent : colors.onDock }]}>✦</Text>
            </PressableScale>
          </Animated.View>
        </View>

        <MoodSheet open={moodOpen} onPick={pickMood} onClosed={onMoodClosed} />

        {confirming && (
          <ConfirmDialog
            title={editing ? 'Delete this entry?' : 'Throw away this entry?'}
            message={
              editing
                ? `It moves to Recently Deleted, where you can restore it for ${KEEP_DAYS} days.`
                : 'What you wrote here won’t be saved.'
            }
            confirmLabel={editing ? 'Delete' : 'Throw away'}
            destructive
            onConfirm={remove}
            onCancel={() => setConfirming(false)}
          />
        )}
      </View>
    </MorphScreen>
  );
}

function FormatButton({
  label,
  text,
  onPress,
  textStyle,
  small,
  divider,
}: {
  label: string;
  text: string;
  onPress: () => void;
  textStyle?: object;
  small?: boolean;
  divider?: boolean;
}) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.segButton, divider && { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
      <Text style={[small ? styles.segSmall : styles.segText, { color: colors.text }, textStyle]}>{text}</Text>
    </PressableScale>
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
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  aa: { height: 44, borderRadius: radius.pill, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  aaText: { fontFamily: fonts.bold, fontSize: 17 },
  glyph: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 24 },
  page: { paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.sm },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, paddingVertical: space.sm },
  hair: { height: StyleSheet.hairlineWidth, marginBottom: space.sm },
  prompt: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  promptMark: { fontSize: 15, lineHeight: 23 },
  promptX: { padding: space.xs },
  body: { minHeight: 220, fontFamily: fonts.read, fontSize: 18, lineHeight: 27, paddingTop: space.sm },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, marginTop: space.sm },
  remove: { position: 'absolute', top: space.md + space.sm, right: space.sm, width: 30, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  menu: { position: 'absolute', right: space.md, width: 230, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xs, elevation: 12, shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, zIndex: 6 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.md },
  menuText: { fontFamily: fonts.semibold, fontSize: 15 },
  hairM: { height: StyleSheet.hairlineWidth, marginHorizontal: space.md },
  paneHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, justifyContent: 'space-between' },
  x: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segRow: { flexDirection: 'row', borderRadius: radius.md, overflow: 'hidden' },
  segButton: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  segText: { fontFamily: fonts.semibold, fontSize: 18 },
  segSmall: { fontFamily: fonts.semibold, fontSize: 14 },
  idea: { borderRadius: radius.md + 2, padding: space.md },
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
