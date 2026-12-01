import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasUsageAccess, openUsageAccessSettings } from '../../modules/cicada-usage';

import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { connectHealth, type HealthStatus, healthStatus } from '@/data/phone/healthConnect';
import { phoneSignalSource } from '@/data/phone/phoneSource';
import { dayKey } from '@/domain/dates';
import type { DaySignals } from '@/domain/types';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`;
const clock = (ms: number) => {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
};

// Your data (ticket 09): what Cicada reads, how to turn each source on, what
// it read from this phone today, and the switch between the sample month and
// your own journal. Everything here stays on the phone.
export default function SourcesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { mode, switchMode, syncPhone, lockEnabled } = useData();
  const today = useMemo(() => dayKey(new Date()), []);

  const [usage, setUsage] = useState(false);
  const [health, setHealth] = useState<HealthStatus>('not-connected');
  const [todayRow, setTodayRow] = useState<DaySignals | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const h = await healthStatus();
    setUsage(hasUsageAccess());
    setHealth(h);
    const [row] = await phoneSignalSource().readDays(today, today);
    setTodayRow(row ?? null);
  }, [today]);

  // Coming back from Android Settings or Health Connect: read again.
  useEffect(() => {
    // Deferred, so the first read never sets state during the effect itself.
    void Promise.resolve().then(refresh);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        refresh();
        syncPhone();
      }
    });
    return () => sub.remove();
  }, [refresh, syncPhone]);

  const anyData = todayRow && (todayRow.screenMinutes || todayRow.steps !== null || todayRow.sleepMinutes !== null);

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
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
          Your data
        </Text>
        <Text style={[type.body, { color: colors.textSecondary }]}>
          Cicada reads these on your phone. Nothing is sent anywhere.
        </Text>

        <PressableScale
          onPress={() => router.push('/lock-settings')}
          accessibilityRole="button"
          accessibilityHint="Cicada's own PIN and fingerprint lock"
          style={[lockStyles.row, { backgroundColor: colors.surface }]}>
          <Text style={[type.headline, { color: colors.text, flex: 1 }]}>Lock</Text>
          <Text style={[type.caption, { color: colors.textSecondary }]}>{lockEnabled ? 'On' : 'Off'} ›</Text>
        </PressableScale>

        <Source
          title="Screen time"
          status={usage ? 'On' : 'Off'}
          on={usage}
          body="Screen time, phone use after midnight, unlocks, and an estimate of your sleep from when your phone goes quiet."
          action={usage ? undefined : { label: 'Turn on usage access', onPress: openUsageAccessSettings }}
          hint={usage ? undefined : 'Android opens Settings. Find Cicada in the list and switch it on.'}
        />
        <Source
          title="Steps and watch data"
          status={
            health === 'connected'
              ? 'Connected'
              : health === 'unavailable'
                ? 'Not on this phone'
                : health === 'needs-update'
                  ? 'Update needed'
                  : 'Not connected'
          }
          on={health === 'connected'}
          body="Steps from Samsung Health or Google Fit through Health Connect. Sleep and resting heart rate too, if a watch records them."
          action={
            health === 'not-connected'
              ? {
                  label: 'Connect Health Connect',
                  onPress: async () => {
                    await connectHealth();
                    await refresh();
                    await syncPhone();
                  },
                }
              : undefined
          }
        />

        {anyData && todayRow && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[type.label, { color: colors.textSecondary }]}>READ FROM THIS PHONE TODAY</Text>
            {todayRow.sleepMinutes !== null && (
              <Reading
                label="Last night"
                value={`${hm(todayRow.sleepMinutes)}${todayRow.bedAt && todayRow.wakeAt ? ` · ${clock(todayRow.bedAt)} to ${clock(todayRow.wakeAt)}` : ''}`}
                note={todayRow.sleepSource === 'watch' ? 'from your watch' : 'estimated from phone use'}
              />
            )}
            {todayRow.steps !== null && <Reading label="Steps" value={todayRow.steps.toLocaleString('en-IN')} />}
            {usage && <Reading label="Screen time" value={hm(todayRow.screenMinutes ?? 0)} />}
            {usage && <Reading label="After midnight" value={`${todayRow.lateScreenMinutes ?? 0} min`} />}
            {usage && <Reading label="Unlocks" value={String(todayRow.unlocks ?? 0)} />}
            {usage && <Reading label="Social apps" value={hm(todayRow.socialMinutes ?? 0)} />}
          </View>
        )}

        <View style={[styles.card, { backgroundColor: colors.accentTint }]}>
          <Text style={[type.label, { color: colors.accent }]}>
            {mode === 'sample' ? 'SHOWING A SAMPLE MONTH' : 'SHOWING YOUR OWN JOURNAL'}
          </Text>
          <Text style={[type.entrySmall, { color: colors.text }]}>
            {mode === 'sample'
              ? 'The entries and phone data you see are a made-up month, so the patterns have something to show. Switch to start your own journal with this phone’s real data.'
              : 'Your entries and this phone’s data. Patterns appear once Cicada has seen enough days.'}
          </Text>
          {!confirming ? (
            <PressableScale
              onPress={() => setConfirming(true)}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.accent }]}>
              <Text style={[styles.buttonText, { color: colors.onAccent }]}>
                {mode === 'sample' ? 'Start my own journal' : 'Show the sample month'}
              </Text>
            </PressableScale>
          ) : (
            <View style={styles.confirm}>
              <Text style={[type.callout, { color: colors.text }]}>
                {mode === 'sample'
                  ? 'This removes the sample month. Your journal starts empty.'
                  : 'This deletes your entries and replaces them with the sample month. It can’t be undone.'}
              </Text>
              <View style={styles.row}>
                <PressableScale
                  disabled={busy}
                  onPress={async () => {
                    setBusy(true);
                    await switchMode(mode === 'sample' ? 'mine' : 'sample');
                    setBusy(false);
                    setConfirming(false);
                    await refresh();
                  }}
                  accessibilityRole="button"
                  style={[styles.button, styles.grow, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.buttonText, { color: colors.onAccent }]}>{busy ? 'Switching…' : 'Switch'}</Text>
                </PressableScale>
                <PressableScale
                  onPress={() => setConfirming(false)}
                  accessibilityRole="button"
                  style={[styles.button, styles.grow, { backgroundColor: colors.elevated }]}>
                  <Text style={[styles.buttonText, { color: colors.text }]}>Cancel</Text>
                </PressableScale>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Source(props: {
  title: string;
  status: string;
  on: boolean;
  body: string;
  action?: { label: string; onPress: () => void };
  hint?: string;
}) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.head}>
        <Text style={[type.headline, { color: colors.text, flex: 1 }]}>{props.title}</Text>
        <View style={[styles.pill, { backgroundColor: props.on ? colors.accentTint : colors.elevated }]}>
          <Text style={[type.caption, { color: props.on ? colors.accent : colors.textSecondary }]}>{props.status}</Text>
        </View>
      </View>
      <Text style={[type.caption, { color: colors.textSecondary }]}>{props.body}</Text>
      {props.action && (
        <PressableScale
          onPress={props.action.onPress}
          accessibilityRole="button"
          style={[styles.button, { backgroundColor: colors.elevated }]}>
          <Text style={[styles.buttonText, { color: colors.text }]}>{props.action.label}</Text>
        </PressableScale>
      )}
      {props.hint && <Text style={[type.caption, { color: colors.textSecondary }]}>{props.hint}</Text>}
    </View>
  );
}

function Reading({ label, value, note }: { label: string; value: string; note?: string }) {
  const colors = useColors();
  return (
    <View style={styles.reading}>
      <Text style={[type.callout, { color: colors.textSecondary }]}>{label}</Text>
      <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
        <Text style={[type.callout, styles.value, { color: colors.text }]}>{value}</Text>
        {note && <Text style={[type.caption, { color: colors.textSecondary }]}>{note}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { paddingHorizontal: space.md },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 24 },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.md },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.sm + 2, paddingVertical: 3 },
  button: { borderRadius: radius.md, paddingVertical: space.md, alignItems: 'center', marginTop: space.xs },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15 },
  confirm: { gap: space.sm, marginTop: space.xs },
  row: { flexDirection: 'row', gap: space.sm },
  grow: { flex: 1 },
  reading: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: 2 },
  value: { fontVariant: ['tabular-nums'], textAlign: 'right' },
});

const lockStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.lg, padding: space.lg },
});
