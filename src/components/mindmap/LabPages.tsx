import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { type Decision, weigh } from '@/mindMap/decide';
import { whatIf } from '@/mindMap/mindMap';
import type { WhatIfAnswer, WhatIfPath } from '@/mindMap/types';
import { hours, level } from '@/mindMap/words';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { CardTitle, Chip, Ends, Label, MCard, MindPage, mindStyles, Note, Steps, Track } from './parts';

const NAMES: Record<WhatIfPath['state'], string> = { energy: 'Energy', mood: 'Mood', focus: 'Focus', stress: 'Stress' };

/** − value + : a round stepper. */
function Stepper({ value, onLess, onMore, label }: { value: string; onLess: () => void; onMore: () => void; label: string }) {
  const colors = useColors();
  const btn = (sign: string, onPress: () => void, hint: string) => (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={hint} hitSlop={6} style={[styles.stepBtn, { backgroundColor: colors.surface }]}>
      <Text style={[styles.stepSign, { color: colors.text }]}>{sign}</Text>
    </PressableScale>
  );
  return (
    <View style={[styles.stepper, { backgroundColor: colors.elevated }]} accessibilityLabel={`${label}: ${value}`}>
      {btn('−', onLess, `Less ${label}`)}
      <Text style={[styles.stepValue, { color: colors.text }]}>{value}</Text>
      {btn('+', onMore, `More ${label}`)}
    </View>
  );
}

// What if (the Self Lab build's "personal simulation"): change how long you
// sleep tonight and see the next three days next to a usual night. Only
// sleep changes; the model holds everything else as usual.
export function WhatIfPage() {
  const colors = useColors();
  const [sleep, setSleep] = useState(9);
  const [answer, setAnswer] = useState<WhatIfAnswer | null>(null);

  useEffect(() => {
    let live = true;
    whatIf(sleep).then((a) => live && setAnswer(a));
    return () => {
      live = false;
    };
  }, [sleep]);

  const step = (d: number) => setSleep((s) => Math.max(4, Math.min(11, s + d)));

  return (
    <MindPage title="What if." blurb="Change how long you sleep tonight. See where the next three days may go, next to a usual night.">
      <Steps>
        <MCard>
          <Label>IF I SLEEP</Label>
          <View style={styles.ifRow}>
            <Stepper value={hours(sleep * 60)} onLess={() => step(-0.5)} onMore={() => step(0.5)} label="sleep" />
            <Text style={[styles.tonight, { color: colors.text }]}>tonight</Text>
          </View>
          {answer && <Note>{`You usually sleep about ${hours(answer.usualSleep * 60)}.`}</Note>}
        </MCard>
        {answer ? (
          <MCard>
            <CardTitle>The next three days.</CardTitle>
            {answer.paths.map((p, i) => (
              <PathRow key={p.state} path={p} index={i} first={i === 0} />
            ))}
            <Ends left="low" mid="usual" right="high" />
            <Note>○ a usual night   ● with this change</Note>
            <Note>{answer.note}</Note>
          </MCard>
        ) : (
          <View />
        )}
      </Steps>
    </MindPage>
  );
}

function PathRow({ path, index, first }: { path: WhatIfPath; index: number; first: boolean }) {
  const colors = useColors();
  const usual = level(path.state, path.usual[0]);
  const changed = level(path.state, path.changed[0]);
  const same = usual === changed;
  const back = Math.abs(path.changed[2] - path.usual[2]) < 0.15;
  const line = same ? `about the same tomorrow (${usual})` : `${usual} → ${changed} tomorrow${back ? `, back to ${usual} by day 3` : ''}`;
  return (
    <View style={[styles.path, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
      <View style={styles.pathHead}>
        <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{NAMES[path.state]}</Text>
        <Text style={[type.caption, { color: colors.textSecondary, flex: 1, textAlign: 'right' }]}>{line}</Text>
      </View>
      <Track value={path.changed[0]} was={path.usual[0]} low={path.low[0]} high={path.high[0]} min={-2} max={2} index={index} />
    </View>
  );
}

const IMPORTANCE = [
  { weight: 1, label: 'A little' },
  { weight: 2, label: 'Somewhat' },
  { weight: 3, label: 'A lot' },
];
// Scores are 1–5 dots on screen, 2–10 underneath; null is "don't know".
const DOTS = [1, 2, 3, 4, 5];

const FIRST: Decision = {
  criteria: [
    { name: 'Time for study', weight: 3 },
    { name: 'Creative interest', weight: 2 },
    { name: 'Rest', weight: 1 },
  ],
  options: [
    { name: 'Evening course', scores: [8, 4, 4] },
    { name: 'Side project', scores: [4, 10, null] },
  ],
};

// Decision lab (the Self Lab build's "decision laboratory"): your options,
// what matters and how much, and how each option does on it. It shows the
// trade-offs from what you enter; it doesn't choose for you.
export function DecisionPage() {
  const colors = useColors();
  const [d, setD] = useState<Decision>(FIRST);
  const result = useMemo(() => weigh(d), [d]);

  const renameOption = (i: number, name: string) => setD({ ...d, options: d.options.map((o, j) => (j === i ? { ...o, name } : o)) });
  const renameCriterion = (i: number, name: string) => setD({ ...d, criteria: d.criteria.map((c, j) => (j === i ? { ...c, name } : c)) });
  const setWeight = (i: number, weight: number) => setD({ ...d, criteria: d.criteria.map((c, j) => (j === i ? { ...c, weight } : c)) });
  const setScore = (o: number, c: number, score: number | null) =>
    setD({ ...d, options: d.options.map((x, j) => (j === o ? { ...x, scores: x.scores.map((s, k) => (k === c ? score : s)) } : x)) });
  const addOption = () => setD({ ...d, options: [...d.options, { name: `Option ${d.options.length + 1}`, scores: d.criteria.map(() => null) }] });
  const addCriterion = () =>
    setD({ criteria: [...d.criteria, { name: 'Something else', weight: 2 }], options: d.options.map((o) => ({ ...o, scores: [...o.scores, null] })) });

  return (
    <MindPage title="Decision lab." blurb="Weigh your options on what matters to you. It shows the trade-offs; the choice stays yours.">
      <Steps>
        <MCard>
          <Label>YOUR OPTIONS</Label>
          {d.options.map((o, i) => (
            <TextInput
              key={i}
              value={o.name}
              onChangeText={(t) => renameOption(i, t)}
              style={[styles.field, { backgroundColor: colors.background, color: colors.text }]}
              accessibilityLabel={`Option ${i + 1}`}
            />
          ))}
          {d.options.length < 3 && <AddLink label="+ Add an option" onPress={addOption} />}
        </MCard>

        {d.criteria.map((c, ci) => (
          <MCard key={ci}>
            <TextInput
              value={c.name}
              onChangeText={(t) => renameCriterion(ci, t)}
              style={[type.title, styles.criterion, { color: colors.text }]}
              accessibilityLabel={`What matters ${ci + 1}`}
            />
            <View style={mindStyles.wrap}>
              {IMPORTANCE.map((m) => (
                <Chip key={m.weight} label={m.label} on={c.weight === m.weight} onPress={() => setWeight(ci, m.weight)} />
              ))}
            </View>
            {d.options.map((o, oi) => (
              <ScoreRow key={oi} name={o.name} score={o.scores[ci]} onScore={(s) => setScore(oi, ci, s)} />
            ))}
          </MCard>
        ))}
        {d.criteria.length < 4 ? <AddLink label="+ Add something that matters" onPress={addCriterion} /> : <View />}

        <MCard>
          <CardTitle>How they compare.</CardTitle>
          {result.map((r, i) => (
            <View key={i} style={styles.result}>
              <View style={styles.pathHead}>
                <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold, flex: 1 }]}>{r.name}</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>{outOf(r.low, r.high)}</Text>
              </View>
              <Track value={(r.low + r.high) / 2} low={r.low} high={r.high} min={0} max={10} index={i} />
            </View>
          ))}
          <Ends left="0" mid="5" right="10" />
          {result.map((r) => (r.beatenBy ? <Note key={r.name}>{`${r.beatenBy} does at least as well as ${r.name} on everything you scored.`}</Note> : null))}
          <Note>A range means some scores are still “don’t know”. Fill them in to narrow it.</Note>
        </MCard>
      </Steps>
    </MindPage>
  );
}

/** "about 7 of 10", or "4 to 7 of 10" when unknowns widen it. */
function outOf(low: number, high: number) {
  const a = Math.round(low);
  const b = Math.round(high);
  return a === b ? `about ${a} of 10` : `${a} to ${b} of 10`;
}

function ScoreRow({ name, score, onScore }: { name: string; score: number | null; onScore: (s: number | null) => void }) {
  const colors = useColors();
  const dots = score === null ? 0 : Math.round(score / 2);
  return (
    <View style={styles.scoreRow}>
      <Text style={[type.caption, styles.scoreName, { color: colors.text }]} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.dots}>
        {DOTS.map((n) => (
          <PressableScale key={n} onPress={() => onScore(n * 2)} accessibilityRole="button" accessibilityLabel={`${name}: ${n} of 5`} hitSlop={4}>
            <View style={[styles.dot, { backgroundColor: n <= dots ? colors.accent : colors.elevated }]} />
          </PressableScale>
        ))}
      </View>
      <PressableScale onPress={() => onScore(null)} accessibilityRole="button" accessibilityLabel={`${name}: don’t know`} hitSlop={4}>
        <Text style={[type.caption, { color: score === null ? colors.text : colors.textSecondary, fontFamily: score === null ? fonts.semibold : fonts.regular }]}>
          Don’t know
        </Text>
      </PressableScale>
    </View>
  );
}

function AddLink({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" style={styles.add}>
      <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  ifRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tonight: { fontFamily: fonts.read, fontSize: 20, lineHeight: 28 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, padding: 4, gap: space.sm },
  stepBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontFamily: fonts.medium, fontSize: 20, lineHeight: 24 },
  stepValue: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, minWidth: 82, textAlign: 'center' },
  path: { gap: 4, paddingTop: space.sm },
  pathHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  field: { borderRadius: radius.sm + 2, paddingHorizontal: space.md, paddingVertical: space.sm + 2, fontFamily: fonts.medium, fontSize: 16 },
  criterion: { paddingVertical: 0, paddingHorizontal: 0 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  scoreName: { width: 96 },
  dots: { flexDirection: 'row', gap: 8, flex: 1 },
  dot: { width: 22, height: 22, borderRadius: 11 },
  result: { gap: 4 },
  add: { paddingVertical: space.sm, paddingHorizontal: space.xs },
});
