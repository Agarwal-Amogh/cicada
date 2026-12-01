import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { appLockDeps } from '@/security/appLock';
import { changePin, readLock, type TryResult, unlockWithBiometric, unlockWithPin, unlockWithRecovery } from '@/security/lock';
import { pinProblem } from '@/security/vault';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { PinPad } from './PinPad';

type Step = { kind: 'pin' } | { kind: 'recovery' } | { kind: 'newPin'; key: string; first?: string };

const seconds = (ms: number) => (ms >= 60_000 ? `${Math.ceil(ms / 60_000)} min` : `${Math.ceil(ms / 1000)} s`);

/** Lets the lock screen paint "Unlocking…" before scrypt (about a second of JS work) runs. */
const afterPaint = <T,>(work: () => Promise<T>) => new Promise<T>((resolve, reject) => setTimeout(() => work().then(resolve, reject), 30));

// Shown over everything while the journal is locked. The fingerprint is tried
// first (Android's own prompt), then the PIN. "Forgot PIN?" takes the recovery
// code, and then a new PIN must be set before the journal opens.
export function LockScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { unlock, refreshLock } = useData();
  const [step, setStep] = useState<Step>({ kind: 'pin' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [biometric, setBiometric] = useState(false);
  const [code, setCode] = useState('');

  const open = useCallback(
    async (key: string) => {
      try {
        await unlock(key);
      } catch {
        setMessage('That key did not open the journal.');
        setBusy(false);
      }
    },
    [unlock],
  );

  const tryFingerprint = useCallback(async () => {
    setMessage(null);
    const key = await unlockWithBiometric(appLockDeps);
    if (key) {
      setBusy(true);
      await open(key);
    }
  }, [open]);

  useEffect(() => {
    readLock(appLockDeps).then((c) => {
      setBiometric(!!c?.biometric);
      if (c?.biometric) tryFingerprint();
    });
  }, [tryFingerprint]);

  const explain = (r: TryResult, what: string) => {
    if (r.ok) return;
    if (r.reason === 'wait') setMessage(`Too many tries. Try again in ${seconds(r.waitMs)}.`);
    else setMessage(r.waitMs ? `Wrong ${what}. Try again in ${seconds(r.waitMs)}.` : `Wrong ${what}.`);
  };

  const onPin = useCallback(
    async (pin: string) => {
      setBusy(true);
      setMessage(null);
      const r = await afterPaint(() => unlockWithPin(appLockDeps, pin, Date.now()));
      if (r.ok) return open(r.key);
      explain(r, 'PIN');
      setBusy(false);
    },
    [open],
  );

  const onRecovery = async () => {
    setBusy(true);
    setMessage(null);
    const r = await afterPaint(() => unlockWithRecovery(appLockDeps, code, Date.now()));
    setBusy(false);
    if (r.ok) {
      setCode('');
      setStep({ kind: 'newPin', key: r.key });
      return;
    }
    explain(r, 'code');
  };

  const onNewPin = useCallback(
    async (pin: string) => {
      if (step.kind !== 'newPin') return;
      if (!step.first) {
        const problem = pinProblem(pin);
        if (problem) return setMessage(problem);
        setMessage(null);
        return setStep({ ...step, first: pin });
      }
      if (pin !== step.first) {
        setMessage('Those PINs did not match. Start again.');
        return setStep({ kind: 'newPin', key: step.key });
      }
      setBusy(true);
      await afterPaint(() => changePin(appLockDeps, step.key, pin));
      await refreshLock();
      await open(step.key);
    },
    [step, open, refreshLock],
  );

  return (
    <KeyboardAvoidingView style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + space.xxl }]}>
      <Text style={[styles.mark, { color: colors.accent }]}>Cicada</Text>
      {step.kind === 'pin' && (
        <PinPad
          title="Enter your PIN"
          hint="Your journal is locked."
          message={message}
          disabled={busy}
          onDone={onPin}
          extra={biometric ? { label: 'Fingerprint', onPress: tryFingerprint } : null}
        />
      )}
      {step.kind === 'newPin' && (
        <PinPad
          title={step.first ? 'Enter it again' : 'Choose a new PIN'}
          hint="Your recovery code worked. Pick a new PIN to finish."
          message={message}
          disabled={busy}
          onDone={onNewPin}
        />
      )}
      {step.kind === 'recovery' && (
        <View style={styles.recovery}>
          <Text style={[type.title, { color: colors.text, textAlign: 'center' }]}>Recovery code</Text>
          <Text style={[type.callout, styles.center, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
            The 20-character code you wrote down when you set the lock.
          </Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            importantForAutofill="no"
            spellCheck={false}
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface }]}
          />
          <Text style={[type.callout, styles.message, { color: colors.danger }]}>{message ?? ' '}</Text>
          <PressableScale
            onPress={onRecovery}
            disabled={busy || code.replace(/[\s-]/g, '').length < 20}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: colors.accent, opacity: busy || code.replace(/[\s-]/g, '').length < 20 ? 0.5 : 1 }]}>
            <Text style={[type.callout, { color: colors.onAccent, fontFamily: fonts.semibold }]}>Unlock</Text>
          </PressableScale>
        </View>
      )}
      {busy && (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[type.caption, { color: colors.textSecondary }]}>Unlocking…</Text>
        </View>
      )}
      {step.kind !== 'newPin' && (
        <PressableScale
          onPress={() => {
            setMessage(null);
            setStep(step.kind === 'pin' ? { kind: 'recovery' } : { kind: 'pin' });
          }}
          accessibilityRole="button"
          style={styles.link}>
          <Text style={[type.callout, { color: colors.accent }]}>{step.kind === 'pin' ? 'Forgot PIN?' : 'Use PIN instead'}</Text>
        </PressableScale>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', gap: space.lg, zIndex: 100, elevation: 100 },
  mark: { fontFamily: fonts.bold, fontSize: 18, letterSpacing: 1 },
  center: { textAlign: 'center', paddingHorizontal: space.xl },
  recovery: { alignItems: 'center', gap: space.md, width: '100%', paddingHorizontal: space.xl },
  input: { width: '100%', borderRadius: radius.md, padding: space.md, fontFamily: fonts.medium, fontSize: 18, letterSpacing: 1.5, textAlign: 'center' },
  message: { minHeight: 22, textAlign: 'center' },
  button: { borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.md },
  busy: { alignItems: 'center', gap: space.xs },
  link: { padding: space.md },
});
