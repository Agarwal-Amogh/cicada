import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LockSetup } from '@/components/lock/LockSetup';
import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const ONBOARDED_KEY = 'onboarded';
const NAME_KEY = 'name';

type Step = 'welcome' | 'privacy' | 'name' | 'lock' | 'signals' | 'start';
const ORDER: Step[] = ['welcome', 'privacy', 'name', 'lock', 'signals', 'start'];

const PROMISES = [
  ['On this phone', 'Your journal is encrypted and never leaves the phone. No account, no cloud.'],
  ['Read on the phone', 'A small AI model on the phone tags your entries. Nothing is sent to a server.'],
  ['Patterns, not diagnoses', 'Cicada points out what keeps coming up, with the entries behind it. It never labels you.'],
  ['Yours to delete', 'Erase everything at any time, for good.'],
] as const;

// First run: who Cicada is for, the privacy promise, your name, Cicada's own
// lock, optional phone data, and how to start. Every step can be skipped
// except the first two, which are only words.
export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { store, switchMode, lockEnabled } = useData();
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const next = () => setStep(ORDER[ORDER.indexOf(step) + 1]);

  const finish = async (own: boolean) => {
    if (!store) return;
    // Switching to your own journal clears the sample month (and its settings), so name and the flag are written after.
    if (own) await switchMode('mine');
    if (name.trim()) await store.setMeta(NAME_KEY, name.trim().slice(0, 40));
    await store.setMeta(ONBOARDED_KEY, '1');
    router.replace(own ? '/write' : '/');
  };

  const dots = (
    <View style={styles.dots} accessible accessibilityLabel={`Step ${ORDER.indexOf(step) + 1} of ${ORDER.length}`}>
      {ORDER.map((s) => (
        <View key={s} style={[styles.dot, { backgroundColor: s === step ? colors.accent : colors.elevated }]} />
      ))}
    </View>
  );
  const button = (label: string, onPress: () => void, quiet = false) => (
    <PressableScale onPress={onPress} accessibilityRole="button" style={[styles.button, { backgroundColor: quiet ? colors.elevated : colors.accent }]}>
      <Text style={[type.callout, { color: quiet ? colors.text : colors.onAccent, fontFamily: fonts.semibold }]}>{label}</Text>
    </PressableScale>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xxl }]} keyboardShouldPersistTaps="handled">
        {dots}

        {step === 'welcome' && (
          <View style={styles.block}>
            <Text style={[styles.big, { color: colors.text }]}>A journal that notices.</Text>
            <Text style={[type.entry, { color: colors.textSecondary }]}>
              Write as you are. Cicada quietly picks up what keeps coming up, the people and moments that lift you, and what weighs on you, and shows you, with the days behind it.
            </Text>
            {button('Begin', next)}
          </View>
        )}

        {step === 'privacy' && (
          <View style={styles.block}>
            <Text style={[styles.big, { color: colors.text }]}>Private by design.</Text>
            {PROMISES.map(([title, body]) => (
              <View key={title} style={[styles.promise, { backgroundColor: colors.surface }]}>
                <Text style={[type.headline, { color: colors.text }]}>{title}</Text>
                <Text style={[type.callout, { color: colors.textSecondary, fontFamily: fonts.regular }]}>{body}</Text>
              </View>
            ))}
            {button('Sounds good', next)}
          </View>
        )}

        {step === 'name' && (
          <View style={styles.block}>
            <Text style={[styles.big, { color: colors.text }]}>What should Cicada call you?</Text>
            <Text style={[type.callout, { color: colors.textSecondary, fontFamily: fonts.regular }]}>Only shown in the app. You can change it on You.</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.textSecondary}
              maxLength={40}
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={next}
              style={[styles.input, { color: colors.text, backgroundColor: colors.surface }]}
            />
            {button(name.trim() ? 'Next' : 'Skip', next)}
          </View>
        )}

        {step === 'lock' && (
          <View style={styles.block}>
            {lockEnabled ? (
              <>
                <Text style={[styles.big, { color: colors.text }]}>Your journal is locked.</Text>
                {button('Next', next)}
              </>
            ) : (
              <LockSetup onDone={next} onSkip={next} />
            )}
          </View>
        )}

        {step === 'signals' && (
          <View style={styles.block}>
            <Text style={[styles.big, { color: colors.text }]}>Add your phone’s view?</Text>
            <Text style={[type.entry, { color: colors.textSecondary }]}>
              Sleep, steps and screen time help Cicada see what your days were like, next to what you wrote. Read on the phone, never uploaded. Optional, and you can change it later in Your data.
            </Text>
            {button('Set up sleep and steps', () => router.push('/sources'))}
            {button('Maybe later', next, true)}
            {button('Continue', next, true)}
          </View>
        )}

        {step === 'start' && (
          <View style={styles.block}>
            <Text style={[styles.big, { color: colors.text }]}>{name.trim() ? `Ready, ${name.trim()}.` : 'Ready.'}</Text>
            <Text style={[type.entry, { color: colors.textSecondary }]}>
              Start your own journal, or look around a sample month first to see what Cicada shows after a few weeks of writing.
            </Text>
            {button('Write my first entry', () => finish(true))}
            {button('Explore a sample month', () => finish(false), true)}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.xl, gap: space.xl, flexGrow: 1 },
  dots: { flexDirection: 'row', gap: space.xs + 2, alignSelf: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  block: { gap: space.lg, alignItems: 'stretch' },
  big: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  promise: { borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  input: { borderRadius: radius.md, padding: space.md, fontFamily: fonts.regular, fontSize: 18 },
  button: { borderRadius: radius.pill, paddingVertical: space.md, alignItems: 'center' },
});
