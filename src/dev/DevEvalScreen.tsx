import { File, Paths } from 'expo-file-system';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatScores, type GoldItem, scoreItems } from '../../eval/score';

import { PressableScale } from '@/components/PressableScale';
import { combine, FIELD_SOURCE } from '@/insights/tagger/combine';
import { getModel } from '@/insights/tagger/registry';
import { rulesTagger } from '@/insights/tagger/rules';
import { runOne } from '@/insights/tagger/runTagger';
import type { TagFields, TaggerResult } from '@/insights/tagger/types';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

// Dev-only: scores rules vs the on-device model on the gold set. The gold set
// is pushed into the app's private files folder with adb (files/eval/), never
// bundled. Results are also written to files/eval/results-<set>.txt.
// Open with: adb shell am start -a android.intent.action.VIEW -d cicada://dev-eval
type GoldSet = 'dev' | 'test';

const fields = ({ tagger: _, ...f }: TagFields & { tagger: string }): TagFields => f;

async function runEval(set: GoldSet, onProgress: (msg: string) => void): Promise<string> {
  const goldFile = new File(Paths.document, 'eval', `gold.${set}.json`);
  if (!goldFile.exists) return `No gold file. Push it first:\n  files/eval/gold.${set}.json`;
  const items = JSON.parse(await goldFile.text()) as GoldItem[];

  onProgress('Loading model…');
  const loadStart = Date.now();
  // The app's one shared copy: a fresh 1 GB copy per run got the app killed (QA, 1 Dec 2026).
  const { tagger: model, reason } = await getModel();
  const loadSecs = (Date.now() - loadStart) / 1000;

  const expected: TagFields[] = [];
  const rules: TagFields[] = [];
  const modelOnly: TagFields[] = [];
  const combined: TagFields[] = [];
  let modelMs = 0;
  let modelFailed = 0;
  for (const [i, g] of items.entries()) {
    onProgress(`Entry ${i + 1} of ${items.length}`);
    const r = await runOne(rulesTagger, g.text, g.knownPeople);
    let m: TaggerResult = { name: 'gemma-3-1b', fields: null };
    if (model) {
      const t = Date.now();
      m = await runOne(model, g.text, g.knownPeople);
      modelMs += Date.now() - t;
      if (!m.fields) modelFailed++;
    }
    expected.push(g.expected);
    rules.push(fields(combine([r], FIELD_SOURCE, g.tappedMood)));
    modelOnly.push(fields(combine([m], FIELD_SOURCE, g.tappedMood)));
    combined.push(fields(combine([r, m], FIELD_SOURCE, g.tappedMood)));
  }

  const out = [
    `gold.${set}.json · ${items.length} entries`,
    `model: ${reason} (load ${loadSecs.toFixed(1)} s)`,
    model ? `model: ${(modelMs / 1000 / items.length).toFixed(2)} s per entry, ${modelFailed} gave no answer` : '',
    '',
    formatScores(`rules · ${set}`, scoreItems(expected, rules)),
    '',
    model ? formatScores(`model · ${set}`, scoreItems(expected, modelOnly)) : 'model · not loaded',
    '',
    formatScores(`combined (FIELD_SOURCE) · ${set}`, scoreItems(expected, combined)),
  ].join('\n');
  new File(Paths.document, 'eval', `results-${set}.txt`).write(out);
  return out;
}

export default function DevEvalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState('');

  if (!__DEV__) return null;

  const run = async (set: GoldSet) => {
    setBusy(true);
    setResult('');
    try {
      setResult(await runEval(set, setProgress));
    } catch (e) {
      setResult(`Eval failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: space.lg, paddingTop: insets.top + space.lg, gap: space.md }}>
      <Text style={[type.title, { color: colors.text }]}>Tagger eval (dev only)</Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {(['dev', 'test'] as const).map((set) => (
          <PressableScale
            key={set}
            disabled={busy}
            onPress={() => run(set)}
            style={[styles.button, { backgroundColor: colors.surface, opacity: busy ? 0.5 : 1 }]}>
            <Text style={{ color: colors.text, fontFamily: fonts.medium }}>
              {set === 'dev' ? 'Score dev set' : 'Score held-out test (once)'}
            </Text>
          </PressableScale>
        ))}
      </View>
      {busy ? <Text style={{ color: colors.text }}>{progress}</Text> : null}
      {result ? (
        <Text selectable style={[styles.mono, { color: colors.text }]}>
          {result}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md },
  mono: { fontFamily: 'monospace', fontSize: 12 },
});
