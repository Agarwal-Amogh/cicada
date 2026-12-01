import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { LockSetup } from '@/components/lock/LockSetup';
import { PinPad } from '@/components/lock/PinPad';
import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { currentDatabaseKey } from '@/data/sqliteStore';
import { appLockDeps } from '@/security/appLock';
import {
  AUTO_LOCK_CHOICES,
  changePin,
  disableLock,
  type LockConfig,
  newRecovery,
  readLock,
  setAutoLock,
  setBiometric,
  unlockWithPin,
} from '@/security/lock';
import { pinProblem } from '@/security/vault';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Mode = { kind: 'menu' } | { kind: 'setup' } | { kind: 'changePin'; first?: string } | { kind: 'confirmOff' } | { kind: 'code'; code: string };

const autoLabel = (s: number) => (s === 0 ? 'Straight away' : s === 60 ? 'After 1 minute' : 'After 5 minutes');
const later = <T,>(work: () => Promise<T>) => new Promise<T>((resolve, reject) => setTimeout(() => work().then(resolve, reject), 30));

// Cicada's lock, from Your data: turn it on, or with it on: fingerprint,
// auto-lock time, change PIN, a new recovery code, lock now, and turning it
// off (which asks for the PIN first).
export default function LockSettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { refreshLock, lockNow } = useData();
  const [config, setConfig] = useState<LockConfig | null | undefined>(undefined);
  const [mode, setMode] = useState<Mode>({ kind: 'menu' });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setConfig(await readLock(appLockDeps));
    await refreshLock();
  }, [refreshLock]);
  useEffect(() => {
    let live = true;
    readLock(appLockDeps).then((c) => live && setConfig(c));
    return () => {
      live = false;
    };
  }, []);

  const key = () => {
    const k = currentDatabaseKey();
    if (!k) throw new Error('The journal is not open.');
    return k;
  };
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    try {
      await later(work);
      await reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <>
      <PressableScale onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={[styles.round, { backgroundColor: colors.surface }]}>
        <Icon name="back" color={colors.text} />
      </PressableScale>
      <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
        Lock
      </Text>
    </>
  );

  if (config === undefined) return <View style={[styles.screen, { backgroundColor: colors.background }]} />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xxl }]}>
        {header}

        {!config && mode.kind !== 'setup' && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[type.headline, { color: colors.text }]}>Lock your journal</Text>
            <Text style={[type.callout, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
              A Cicada PIN, separate from your phone’s, and your fingerprint if you like. With the lock on, your journal’s encryption key is sealed with your PIN: without it, or your fingerprint, or your recovery code, the journal cannot be read.
            </Text>
            <PressableScale onPress={() => setMode({ kind: 'setup' })} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.accent }]}>
              <Text style={[type.callout, { color: colors.onAccent, fontFamily: fonts.semibold }]}>Set up the lock</Text>
            </PressableScale>
          </View>
        )}

        {!config && mode.kind === 'setup' && (
          <LockSetup
            onDone={() => {
              setMode({ kind: 'menu' });
              reload();
            }}
            onSkip={() => setMode({ kind: 'menu' })}
          />
        )}

        {config && mode.kind === 'menu' && (
          <>
            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <Text style={[type.label, { color: colors.textSecondary }]}>ON · YOUR JOURNAL’S KEY IS SEALED</Text>
              {appLockDeps.bio.available() && (
                <View style={styles.row}>
                  <Text style={[type.headline, { color: colors.text, flex: 1 }]}>Unlock with fingerprint</Text>
                  <Switch value={config.biometric} disabled={busy} onValueChange={(on) => run(() => setBiometric(appLockDeps, key(), on))} />
                </View>
              )}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <Text style={[type.label, { color: colors.textSecondary }]}>LOCK AGAIN WHEN I LEAVE</Text>
              {AUTO_LOCK_CHOICES.map((s) => (
                <PressableScale key={s} onPress={() => run(() => setAutoLock(appLockDeps, s))} accessibilityRole="radio" accessibilityState={{ selected: config.autoLockSec === s }} style={styles.row}>
                  <Text style={[type.callout, { color: colors.text, flex: 1, fontFamily: fonts.regular }]}>{autoLabel(s)}</Text>
                  {config.autoLockSec === s && <Text style={[type.callout, { color: colors.accent }]}>✓</Text>}
                </PressableScale>
              ))}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              {[
                { label: 'Lock now', onPress: () => lockNow() },
                { label: 'Change PIN', onPress: () => setMode({ kind: 'changePin' }) },
                {
                  label: 'Make a new recovery code',
                  onPress: () => run(async () => setMode({ kind: 'code', code: await newRecovery(appLockDeps, key()) })),
                },
                { label: 'Turn the lock off', onPress: () => setMode({ kind: 'confirmOff' }), danger: true },
              ].map((a, i) => (
                <PressableScale key={a.label} onPress={a.onPress} disabled={busy} accessibilityRole="button" style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
                  <Text style={[type.callout, { color: a.danger ? colors.danger : colors.text, flex: 1 }]}>{a.label}</Text>
                </PressableScale>
              ))}
            </View>
            {busy && <ActivityIndicator color={colors.accent} />}
            {message && <Text style={[type.callout, { color: colors.danger }]}>{message}</Text>}
          </>
        )}

        {config && mode.kind === 'changePin' && (
          <PinPad
            title={mode.first ? 'Enter it again' : 'Choose a new PIN'}
            message={message}
            disabled={busy}
            onDone={(pin) => {
              if (!mode.first) {
                const problem = pinProblem(pin);
                if (problem) return setMessage(problem);
                setMessage(null);
                return setMode({ kind: 'changePin', first: pin });
              }
              if (pin !== mode.first) {
                setMessage('Those PINs did not match. Start again.');
                return setMode({ kind: 'changePin' });
              }
              run(async () => {
                await changePin(appLockDeps, key(), pin);
                setMode({ kind: 'menu' });
              });
            }}
          />
        )}

        {config && mode.kind === 'confirmOff' && (
          <PinPad
            title="Enter your PIN to turn the lock off"
            hint="Your journal stays encrypted, but opens without a PIN."
            message={message}
            disabled={busy}
            onDone={(pin) =>
              run(async () => {
                const r = await unlockWithPin(appLockDeps, pin, Date.now());
                if (!r.ok) throw new Error(r.reason === 'wait' ? 'Too many tries. Wait and try again.' : 'Wrong PIN.');
                await disableLock(appLockDeps, r.key);
                setMode({ kind: 'menu' });
              })
            }
          />
        )}

        {config && mode.kind === 'code' && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[type.headline, { color: colors.text }]}>Your new recovery code</Text>
            <Text style={[type.callout, { color: colors.textSecondary, fontFamily: fonts.regular }]}>The old code no longer works. Write this one down; it will not be shown again.</Text>
            <Text style={[styles.code, { color: colors.text }]}>{mode.code}</Text>
            <PressableScale onPress={() => setMode({ kind: 'menu' })} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.accent }]}>
              <Text style={[type.callout, { color: colors.onAccent, fontFamily: fonts.semibold }]}>I have written it down</Text>
            </PressableScale>
          </View>
        )}

        {mode.kind !== 'menu' && mode.kind !== 'code' && (
          <PressableScale onPress={() => { setMessage(null); setMode({ kind: 'menu' }); }} accessibilityRole="button" style={styles.cancel}>
            <Text style={[type.callout, { color: colors.textSecondary }]}>Cancel</Text>
          </PressableScale>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.md + 2, gap: space.md },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm + 2, gap: space.md },
  button: { borderRadius: radius.pill, paddingVertical: space.md, alignItems: 'center', marginTop: space.xs },
  code: { fontFamily: fonts.semibold, fontSize: 20, letterSpacing: 1.5, textAlign: 'center', paddingVertical: space.md },
  cancel: { alignItems: 'center', padding: space.md },
});
