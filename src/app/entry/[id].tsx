import { Image } from 'expo-image';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOCK_SIDE, TAB_BAR_HEIGHT, tabBarBottom } from '@/components/AppTabs';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DayStats } from '@/components/DayStats';
import { FloatingPane } from '@/components/FloatingPane';
import { Icon } from '@/components/Icon';
import { MorphScreen } from '@/components/morph/MorphScreen';
import { PressableScale } from '@/components/PressableScale';
import { RichBody } from '@/components/RichBody';
import { useDayStats } from '@/components/useDayStats';
import { useData } from '@/data/DataProvider';
import { listPhotos } from '@/data/photos';
import { formatEntryTime, startOfDay } from '@/domain/dates';
import { hoursMinutesShort } from '@/domain/dayStats';
import { entryMood } from '@/domain/journalColumns';
import { KEEP_DAYS } from '@/domain/recentlyDeleted';
import { plainText } from '@/domain/richText';
import type { EntryWithTags } from '@/domain/types';
import { dockSwap } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, MOOD_LABELS, moodLevel, radius, space, type, useColors, useMoodColor } from '@/theme/tokens';
import { elevenLabsAvailable } from '@/voice/elevenLabs';
import { useReadAloud, type Voice } from '@/voice/useReadAloud';

const VOICE_KEY = 'read-aloud-voice';
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

type Open = 'none' | 'day' | 'menu' | 'voice';

// Reading an older entry (Decision 0013, Board 3 1C + 4C). The page is the
// words; the bar sits where the tab bar was: ⌄ to close, a chip with the
// day's mood and sleep (tap for all that day's data), ▶ to read it aloud,
// and ··· for the reading voice and Delete.
export default function EntryScreen() {
  const colors = useColors();
  const moodColor = useMoodColor();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store, changed, version } = useData();
  const [entry, setEntry] = useState<EntryWithTags | null | undefined>(undefined);
  const [open, setOpen] = useState<Open>('none');
  const [confirming, setConfirming] = useState(false);
  const [voice, setVoice] = useState<Voice | null>(null);
  const photos = useMemo(() => (entry ? listPhotos(entry.id) : []), [entry]);
  const stats = useDayStats(entry?.day ?? null);
  const text = entry ? [entry.title, plainText(entry.body)].filter(Boolean).join('. ') : '';
  const read = useReadAloud(text);

  useEffect(() => {
    if (!store || !id) return;
    let live = true;
    store.getEntry(id).then((e) => live && setEntry(e));
    store.getMeta(VOICE_KEY).then((v) => live && setVoice(v === 'elevenlabs' || v === 'phone' ? v : null));
    return () => {
      live = false;
    };
  // Reload after an edit (version bumps on every write).
  }, [store, id, version]);

  // Android Back closes what's open first (Motion rule 14), then stops reading.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (open !== 'none') {
        setOpen('none');
        return true;
      }
      if (read.state !== 'idle') {
        read.stop();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [open, read]);

  const chooseVoice = async (v: Voice) => {
    setVoice(v);
    setOpen('none');
    await store?.setMeta(VOICE_KEY, v);
    read.start(v);
  };
  const play = () => {
    setOpen('none');
    if (read.state !== 'idle') read.stop();
    // The first time, ask: ElevenLabs sends this entry's words off the phone.
    else if (voice === null) setOpen('voice');
    else read.start(voice);
  };

  const remove = useCallback(async () => {
    if (!store || !entry) return;
    read.stop();
    await store.deleteEntry(entry.id, Date.now());
    setConfirming(false);
    changed();
    router.back();
  }, [store, entry, read, changed]);

  const mood = entry ? entryMood(entry) : null;
  const sleep = stats?.signals?.sleepMinutes ?? null;
  const chip = [mood !== null ? MOOD_LABELS[moodLevel(mood)] : null, sleep !== null ? `slept ${hoursMinutesShort(sleep)}` : null]
    .filter(Boolean)
    .join(' · ');
  const barBottom = tabBarBottom(insets.bottom);
  const paneBottom = barBottom + TAB_BAR_HEIGHT + space.sm;
  const d = entry ? startOfDay(entry.day) : null;
  const deleted = !!entry?.deletedAt;

  return (
    <MorphScreen color={colors.page}>
      <View style={[styles.screen, { backgroundColor: colors.page }]}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: paneBottom + space.xxl }]}>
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
              {photos.map((uri) => (
                <Image key={uri} source={{ uri }} style={[styles.photo, { backgroundColor: colors.elevated }]} contentFit="cover" accessibilityLabel="Photo" />
              ))}
              <Body entry={entry} spoken={read.usedVoice === 'elevenlabs' && read.state === 'playing' ? read.word : -1} words={read.words} />
              {mood !== null && (
                <View style={[styles.mood, { backgroundColor: colors.accentTint }]}>
                  <View style={[styles.dot, { backgroundColor: moodColor(mood), borderColor: colors.moodRing }]} />
                  <Text style={[type.callout, { color: colors.text }]}>Felt {MOOD_LABELS[moodLevel(mood)].toLowerCase()}</Text>
                </View>
              )}
            </>
          )}
        </ScrollView>

        {open === 'day' && d && (
          <FloatingPane bottom={paneBottom}>
            <View>
              <Text style={[type.headline, { color: colors.text }]}>
                {WEEKDAYS[d.getDay()]}, {d.getDate()} {MONTHS[d.getMonth()]}
              </Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>From Health Connect and screen time</Text>
            </View>
            {stats ? <DayStats {...stats} /> : <Text style={[type.caption, { color: colors.textSecondary }]}>Loading…</Text>}
            <PressableScale
              onPress={() => {
                setOpen('none');
                router.push('/patterns' as Href);
              }}
              accessibilityRole="button">
              <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>See your patterns ›</Text>
            </PressableScale>
          </FloatingPane>
        )}

        {open === 'menu' && (
          <FloatingPane bottom={paneBottom} style={styles.menu}>
            <PressableScale
              onPress={() => {
                setOpen('none');
                read.stop();
                if (entry) router.push({ pathname: '/write', params: { id: entry.id } });
              }}
              accessibilityRole="button"
              style={styles.menuItem}>
              <Icon name="edit" color={colors.text} />
              <Text style={[styles.menuText, { color: colors.text }]}>Edit</Text>
            </PressableScale>
            <PressableScale onPress={() => setOpen('voice')} accessibilityRole="button" style={styles.menuItem}>
              <Icon name="voice" color={colors.text} />
              <View>
                <Text style={[styles.menuText, { color: colors.text }]}>Reading voice</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  {voice === 'elevenlabs' ? 'ElevenLabs' : voice === 'phone' ? 'Phone voice, on device' : 'Not chosen yet'}
                </Text>
              </View>
            </PressableScale>
            <View style={[styles.hair, { backgroundColor: colors.line }]} />
            <PressableScale
              onPress={() => {
                setOpen('none');
                setConfirming(true);
              }}
              accessibilityRole="button"
              style={styles.menuItem}>
              <Icon name="trash" color={colors.danger} />
              <Text style={[styles.menuText, { color: colors.danger }]}>Delete</Text>
            </PressableScale>
          </FloatingPane>
        )}

        {open === 'voice' && (
          <FloatingPane bottom={paneBottom}>
            <Text style={[type.headline, { color: colors.text }]}>Hear it in a natural voice?</Text>
            <Text style={[type.body, { color: colors.textSecondary }]}>
              ElevenLabs makes the voice. To do that, this entry’s words leave your phone and go to ElevenLabs. Nothing else is sent:
              no mood, no health data, no other entries.
            </Text>
            {elevenLabsAvailable() && (
              <PressableScale
                onPress={() => chooseVoice('elevenlabs')}
                accessibilityRole="button"
                style={[styles.button, { backgroundColor: colors.accent }]}>
                <Text style={[styles.buttonText, { color: colors.onAccent }]}>Use ElevenLabs</Text>
              </PressableScale>
            )}
            <PressableScale
              onPress={() => chooseVoice('phone')}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.elevated }]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>Use the phone’s own voice</Text>
            </PressableScale>
            <PressableScale onPress={() => setOpen('none')} accessibilityRole="button" style={styles.notNow}>
              <Text style={[type.callout, { color: colors.textSecondary }]}>Not now</Text>
            </PressableScale>
          </FloatingPane>
        )}

        {/* The bar: in the tab bar's place, coming up as the tab bar goes (4C). */}
        <Animated.View
          entering={reduceMotion ? undefined : dockSwap.in}
          style={[styles.bar, { bottom: barBottom, left: DOCK_SIDE + insets.left, right: DOCK_SIDE + insets.right }]}>
          <PressableScale
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={[styles.round, { backgroundColor: colors.dock }]}>
            <Icon name="down" color={colors.onDock} />
          </PressableScale>
          {read.state === 'idle' ? (
            <PressableScale
              onPress={() => setOpen(open === 'day' ? 'none' : 'day')}
              disabled={!entry}
              accessibilityRole="button"
              accessibilityLabel={`That day: ${chip || 'no data'}`}
              accessibilityState={{ expanded: open === 'day' }}
              style={[styles.chip, { backgroundColor: colors.dock }]}>
              {mood !== null && <View style={[styles.dot, { backgroundColor: moodColor(mood), borderColor: colors.moodRing }]} />}
              <Text numberOfLines={1} style={[styles.chipText, { color: colors.onDock }]}>
                {chip || 'That day'}
              </Text>
              <Icon name={open === 'day' ? 'down' : 'up'} size={14} color={colors.onDockSecondary} />
            </PressableScale>
          ) : (
            <View style={[styles.chip, { backgroundColor: colors.dock }]} accessibilityLiveRegion="polite">
              <Text style={[styles.chipText, { color: colors.onDock, fontVariant: ['tabular-nums'] }]}>
                {read.state === 'loading' ? 'Getting the voice…' : clock(read.elapsed)}
              </Text>
              <Text style={[type.caption, { color: colors.onDockSecondary }]}>
                {read.usedVoice === 'elevenlabs' ? 'ElevenLabs' : read.state === 'playing' ? 'Phone voice' : ''}
              </Text>
            </View>
          )}
          {!deleted && (
            <PressableScale
              onPress={play}
              disabled={!entry}
              accessibilityRole="button"
              accessibilityLabel={read.state === 'idle' ? 'Read aloud' : 'Stop reading'}
              style={[styles.round, { backgroundColor: colors.dock }]}>
              <Icon name={read.state === 'idle' ? 'play' : 'stop'} size={16} color={colors.onDock} />
            </PressableScale>
          )}
          {!deleted && entry && (
            <PressableScale
              onPress={() => setOpen(open === 'menu' ? 'none' : 'menu')}
              accessibilityRole="button"
              accessibilityLabel="More"
              accessibilityState={{ expanded: open === 'menu' }}
              style={[styles.round, { backgroundColor: colors.dock }]}>
              <Icon name="more" color={colors.onDock} />
            </PressableScale>
          )}
        </Animated.View>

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
    </MorphScreen>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The entry's words. While ElevenLabs reads, the word being spoken is lit. */
function Body({ entry, spoken, words }: { entry: EntryWithTags; spoken: number; words: { from: number; to: number }[] }) {
  const colors = useColors();
  if (spoken < 0) return <RichBody body={entry.body} />;
  // While it is read aloud, the plain words show, with the one being spoken lit.
  // Spoken text is "title. body"; light only words that fall in the body.
  const body = plainText(entry.body);
  const offset = entry.title ? entry.title.length + 2 : 0;
  const w = words[spoken];
  const from = w ? w.from - offset : -1;
  const to = w ? w.to - offset : -1;
  if (from < 0) {
    return <Text style={[type.entry, { color: colors.text }]}>{body}</Text>;
  }
  return (
    <Text style={[type.entry, { color: colors.text }]}>
      {body.slice(0, from)}
      <Text style={{ backgroundColor: colors.accentTint, fontFamily: fonts.readMedium }}>{body.slice(from, to)}</Text>
      {body.slice(to)}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.xl, gap: space.md },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  mood: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2, marginTop: space.sm },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: StyleSheet.hairlineWidth },
  bar: { position: 'absolute', height: TAB_BAR_HEIGHT, flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  round: { width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chip: { flex: 1, height: TAB_BAR_HEIGHT, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.lg },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, flexShrink: 1 },
  menu: { left: undefined, right: DOCK_SIDE, width: 240, padding: space.xs, gap: 0 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.md },
  menuText: { fontFamily: fonts.semibold, fontSize: 15 },
  hair: { height: StyleSheet.hairlineWidth, marginHorizontal: space.md },
  button: { borderRadius: radius.pill, paddingVertical: space.md + 2, alignItems: 'center' },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15 },
  notNow: { alignSelf: 'center', paddingVertical: space.xs },
});
