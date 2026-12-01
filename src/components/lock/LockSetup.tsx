import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { currentDatabaseKey } from '@/data/sqliteStore';
import { appLockDeps } from '@/security/appLock';
import { enableLock } from '@/security/lock';
import { pinProblem } from '@/security/vault';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { PinPad } from './PinPad';

type Stage = { kind: 'pin'; first?: string } | { kind: 'fingerprint'; pin: string } | { kind: 'code'; code: string };

// Turning the lock on: a PIN (twice), the fingerprint if the phone has one, then
// the recovery code, shown once. The journal's key is sealed only after the PIN
// is confirmed; the code must be acknowledged before moving on.
export function LockSetup({ onDone, onSkip }: { onDone: () => void; onSkip?: () => void }) {
  const colors = useColors();
  const { refreshLock } = useData();
  const [stage, setStage] = useState<Stage>({ kind: 'pin' });
  const [message, setMessage] = useState<string | null>(null);
  const [fingerprint, setFingerprint] = useState(appLockDeps.bio.available());
  const [busy, setBusy] = useState(false);
  const [wroteItDown, setWroteItDown] = useState(false);

  const onPin = useCallback(
    (pin: string) => {
      if (stage.kind !== 'pin') return;
      if (!stage.first) {
        const problem = pinProblem(pin);
        if (problem) return setMessage(problem);
        setMessage(null);
        return setStage({ kind: 'pin', first: pin });
      }
      if (pin !== stage.first) {
        setMessage('Those PINs did not match. Start again.');
        return setStage({ kind: 'pin' });
      }
      setMessage(null);
      setStage({ kind: 'fingerprint', pin });
    },
    [stage],
  );

  const seal = async () => {
    if (stage.kind !== 'fingerprint') return;
    const key = currentDatabaseKey();
    if (!key) return setMessage('Open the journal first.');
    setBusy(true);
    try {
      // Let "Locking…" paint before scrypt runs (about a second).
      const code = await new Promise<string>((resolve, reject) =>
        setTimeout(() => enableLock(appLockDeps, key, stage.pin, fingerprint).then(resolve, reject), 30),
      );
      await refreshLock();
      setStage({ kind: 'code', code });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not set the lock.');
    } finally {
      setBusy(false);
    }
  };

  if (stage.kind === 'pin') {
    return (
      <View style={styles.wrap}>
        <PinPad
          title={stage.first ? 'Enter it again' : 'Choose a Cicada PIN'}
          hint={stage.first ? null : 'Six digits, different from your phone’s PIN, so only you can open your journal.'}
          message={message}
          onDone={onPin}
        />
        {onSkip && (
          <PressableScale onPress={onSkip} accessibilityRole="button" style={styles.link}>
            <Text style={[type.callout, { color: colors.textSecondary }]}>Not now</Text>
          </PressableScale>
        )}
      </View>
    );
  }

  if (stage.kind === 'fingerprint') {
    return (
      <View style={[styles.wrap, styles.pad]}>
        <Text style={[type.title, { color: colors.text, textAlign: 'center' }]}>Use your fingerprint too?</Text>
        <Text style={[type.callout, styles.center, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
          Android checks your fingerprint before it gives Cicada the key to your journal. Your PIN always works as well.
        </Text>
        {appLockDeps.bio.available() ? (
          <View style={[styles.row, { backgroundColor: colors.surface }]}>
            <Text style={[type.headline, { color: colors.text, flex: 1 }]}>Unlock with fingerprint</Text>
            <Switch value={fingerprint} onValueChange={setFingerprint} />
          </View>
        ) : (
          <Text style={[type.caption, { color: colors.textSecondary }]}>This phone has no fingerprint set up, so Cicada will use your PIN.</Text>
        )}
        <Text style={[type.callout, styles.message, { color: colors.danger }]}>{message ?? ' '}</Text>
        <PressableScale onPress={seal} disabled={busy} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.accent }]}>
          {busy ? <ActivityIndicator color={colors.onAccent} /> : <Text style={[type.callout, { color: colors.onAccent, fontFamily: fonts.semibold }]}>Lock my journal</Text>}
        </PressableScale>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, styles.pad]}>
      <Text style={[type.title, { color: colors.text, textAlign: 'center' }]}>Your recovery code</Text>
      <Text style={[type.callout, styles.center, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
        If you forget your PIN, this code is the only way back into your journal. Write it on paper and keep it somewhere safe. Cicada will not show it again.
      </Text>
      <View style={[styles.codeBox, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text selectable={false} style={[styles.code, { color: colors.text }]}>
          {stage.code}
        </Text>
      </View>
      <PressableScale onPress={() => setWroteItDown(!wroteItDown)} accessibilityRole="checkbox" accessibilityState={{ checked: wroteItDown }} style={styles.check}>
        <View style={[styles.box, { borderColor: colors.text, backgroundColor: wroteItDown ? colors.text : 'transparent' }]}>
          {wroteItDown && <Text style={{ color: colors.background, fontFamily: fonts.bold }}>✓</Text>}
        </View>
        <Text style={[type.callout, { color: colors.text, flex: 1 }]}>I have written it down</Text>
      </PressableScale>
      <PressableScale
        onPress={onDone}
        disabled={!wroteItDown}
        accessibilityRole="button"
        style={[styles.button, { backgroundColor: colors.accent, opacity: wroteItDown ? 1 : 0.4 }]}>
        <Text style={[type.callout, { color: colors.onAccent, fontFamily: fonts.semibold }]}>Done</Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.md, width: '100%' },
  pad: { paddingHorizontal: space.xl },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, padding: space.md, width: '100%', gap: space.md },
  message: { minHeight: 22, textAlign: 'center' },
  button: { borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.md, minWidth: 200, alignItems: 'center' },
  link: { padding: space.md },
  codeBox: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingVertical: space.lg, paddingHorizontal: space.md, width: '100%' },
  code: { fontFamily: fonts.semibold, fontSize: 20, letterSpacing: 1.5, textAlign: 'center' },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.md, width: '100%' },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
