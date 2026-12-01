import { Fragment, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { designTomorrow } from '@/mindMap/mindMap';
import type { Plan, Priority, TaskId, TomorrowAnswer, TomorrowAsk } from '@/mindMap/types';
import { clock, hours, likely } from '@/mindMap/words';
import { stepIn } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

import { Button, CardTitle, Chip, Ends, Label, MCard, MindPage, mindStyles, Note, Steps, Track } from './parts';

const TASKS: { id: TaskId; words: string; chip: string; timed: boolean }[] = [
  { id: 'study', words: 'of focused study', chip: 'Focused study', timed: true },
  { id: 'creative', words: 'of creative time', chip: 'Creative time', timed: true },
  { id: 'deep', words: 'of deep work', chip: 'Deep work', timed: true },
  { id: 'admin', words: 'of admin and chores', chip: 'Admin', timed: true },
  { id: 'exercise', words: 'some exercise', chip: 'Exercise', timed: false },
  { id: 'people', words: 'time with people', chip: 'See people', timed: false },
];
const PRIORITY: Record<Priority, string> = { rhythm: 'best for my rhythm', rest: 'most rest', evening: 'a free evening' };
const NEXT_PRIORITY: Record<Priority, Priority> = { rhythm: 'rest', rest: 'evening', evening: 'rhythm' };
const H = 60;

const FIRST_ASK: TomorrowAsk = {
  tasks: [
    { id: 'study', hours: 2 },
    { id: 'creative', hours: 1 },
    { id: 'exercise', hours: null },
  ],
  wake: 7 * H,
  bed: 23 * H,
  fixed: [{ label: 'classes', from: 10 * H, to: 13 * H }],
  priority: 'rhythm',
};

// Design tomorrow (Board 7, 3B): tomorrow as a sentence you edit, then the
// plans that fit, sliding in as the next step (Motion: `stepIn`).
export function TomorrowPage() {
  const reduceMotion = useReduceMotion();
  const [ask, setAsk] = useState<TomorrowAsk>(FIRST_ASK);
  const [answer, setAnswer] = useState<TomorrowAnswer | null>(null);
  const [dir, setDir] = useState<'forward' | 'back'>('forward');

  const toAsk = () => {
    setDir('back');
    setAnswer(null);
  };
  // Android Back steps back to the sentence before it leaves the page (Motion rule 14).
  useEffect(() => {
    if (!answer) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setDir('back');
      setAnswer(null);
      return true;
    });
    return () => sub.remove();
  }, [answer]);

  const design = async () => {
    const a = await designTomorrow(ask);
    setDir('forward');
    setAnswer(a);
  };

  const enter = reduceMotion ? undefined : stepIn(dir);
  return (
    <MindPage
      title={answer ? 'Ways to spend tomorrow.' : 'Design tomorrow.'}
      blurb={
        answer
          ? 'Planned from your own patterns. Every way to fit your tasks was tried.'
          : 'Tell it the day you want. It works backwards to the plans that fit you.'
      }
      onBack={answer ? toAsk : undefined}>
      <Animated.View key={answer ? 'plans' : 'ask'} entering={enter} style={styles.step}>
        {answer ? <Plans answer={answer} /> : <Ask ask={ask} onChange={setAsk} onDesign={design} />}
      </Animated.View>
    </MindPage>
  );
}

function Ask({ ask, onChange, onDesign }: { ask: TomorrowAsk; onChange: (a: TomorrowAsk) => void; onDesign: () => void }) {
  const colors = useColors();
  const on = TASKS.filter((t) => ask.tasks.some((x) => x.id === t.id));
  const hoursOf = (id: TaskId) => ask.tasks.find((x) => x.id === id)?.hours ?? 1;
  const cycleHours = (id: TaskId) =>
    onChange({ ...ask, tasks: ask.tasks.map((x) => (x.id === id ? { ...x, hours: ((x.hours ?? 1) % 3) + 1 } : x)) });
  const toggle = (id: TaskId, timed: boolean) =>
    onChange({
      ...ask,
      tasks: ask.tasks.some((x) => x.id === id) ? ask.tasks.filter((x) => x.id !== id) : [...ask.tasks, { id, hours: timed ? 1 : null }],
    });
  // Times step by half an hour, round a sensible window.
  const later = (m: number, from: number, to: number) => (m + 30 > to ? from : m + 30);
  const sleep = (24 * H - ask.bed + ask.wake) % (24 * H);

  // The sentence, as words and tappable parts, so it wraps like text.
  const parts: (string | { label: string; onPress: () => void; hint: string; tail?: string })[] = ['I', 'want'];
  on.forEach((t, i) => {
    if (i > 0) parts.push(i === on.length - 1 ? 'and' : '');
    if (t.timed) parts.push({ label: `${hoursOf(t.id)} h`, onPress: () => cycleHours(t.id), hint: 'Changes the hours' });
    parts.push(...t.words.split(' ').map((w, j, all) => (j === all.length - 1 && i < on.length - 2 ? `${w},` : w)));
  });
  if (on.length === 0) parts.push('a', 'quiet', 'day');
  parts[parts.length - 1] = `${parts[parts.length - 1] as string}.`;
  parts.push('I’m', 'up', 'at', { label: clock(ask.wake), onPress: () => onChange({ ...ask, wake: later(ask.wake, 5 * H + 30, 9 * H) }), hint: 'Changes when you wake' });
  parts.push('and', 'in', 'bed', 'by', { label: clock(ask.bed), onPress: () => onChange({ ...ask, bed: later(ask.bed, 22 * H, 25 * H) }), hint: 'Changes bedtime', tail: ',' });
  if (ask.fixed.length) {
    const f = ask.fixed[0];
    parts.push('with', f.label, `${clock(f.from)}–${clock(f.to)}.`);
  }
  parts.push('Keep', 'it', { label: `${PRIORITY[ask.priority]}`, onPress: () => onChange({ ...ask, priority: NEXT_PRIORITY[ask.priority] }), hint: 'Changes what matters most', tail: '.' });

  return (
    <Steps>
      <MCard>
        <Label>TOMORROW</Label>
        <View style={styles.sentence}>
          {parts.map((p, i) =>
            typeof p === 'string' ? (
              p ? (
                <Text key={i} style={[styles.word, { color: colors.text }]}>
                  {p}
                </Text>
              ) : (
                <Fragment key={i} />
              )
            ) : (
              <View key={i} style={styles.tokenRow}>
                <PressableScale onPress={p.onPress} accessibilityRole="button" accessibilityHint={p.hint} hitSlop={6}>
                  <Text style={[styles.token, { color: colors.text, borderColor: colors.accent }]}>{p.label}</Text>
                </PressableScale>
                {p.tail ? <Text style={[styles.word, { color: colors.text }]}>{p.tail}</Text> : null}
              </View>
            ),
          )}
        </View>
        <Note>Tap an underlined part to change it. That leaves {hours(sleep)} for sleep.</Note>
      </MCard>
      <MCard>
        <Label>WHAT GOES IN</Label>
        <View style={mindStyles.wrap}>
          {TASKS.map((t) => (
            <Chip key={t.id} label={t.chip} on={ask.tasks.some((x) => x.id === t.id)} onPress={() => toggle(t.id, t.timed)} />
          ))}
        </View>
      </MCard>
      <Button label="Design my day" onPress={onDesign} />
    </Steps>
  );
}

function Plans({ answer }: { answer: TomorrowAnswer }) {
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <Steps>
      {answer.plans.map((p, i) => (
        <PlanCard key={i} plan={p} n={i + 1} chosen={chosen === i} onChoose={() => setChosen(i)} />
      ))}
      <MCard>
        <CardTitle>What tomorrow may feel like.</CardTitle>
        {answer.outlook.map((o, i) => (
          <View key={o.state} style={styles.outlook}>
            <View style={styles.head}>
              <OutlookName state={o.state} />
              <OutlookWords text={likely(o.state, o.low, o.high)} />
            </View>
            <Track value={o.mid} low={o.low} high={o.high} min={-2} max={2} index={i} />
          </View>
        ))}
        <Ends left="low" mid="usual" right="high" />
        <Note>{answer.note}</Note>
      </MCard>
    </Steps>
  );
}

function OutlookName({ state }: { state: string }) {
  const colors = useColors();
  return <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{state[0].toUpperCase() + state.slice(1)}</Text>;
}
function OutlookWords({ text }: { text: string }) {
  const colors = useColors();
  return <Text style={[type.caption, { color: colors.textSecondary }]}>{text}</Text>;
}

function PlanCard({ plan, n, chosen, onChoose }: { plan: Plan; n: number; chosen: boolean; onChoose: () => void }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const start = 7 * H;
  const span = 16 * H;
  // Fixed times are quiet (the ink, faint); tasks are the navy and the mood green.
  const blockColor = (task: string) => (task === 'fixed' ? colors.textSecondary : task === 'study' ? colors.accent : task === 'creative' ? moodColor(1) : colors.mindCognition);
  const blockFade = (task: string) => (task === 'fixed' ? 0.35 : 1);
  const fit = plan.fit === 'best' ? 'Best' : plan.fit === 'good' ? 'Good' : 'Fair';
  return (
    <MCard style={chosen && { borderWidth: 1.5, borderColor: colors.accent }}>
      <View style={styles.head}>
        <Label>{`PLAN ${n}`}</Label>
        <Chip label={plan.badge} />
      </View>
      <View>
        <View style={[styles.strip, { backgroundColor: colors.elevated }]}>
          {plan.blocks.map((b, i) => (
            <View
              key={i}
              style={[
                styles.block,
                { left: `${((b.from - start) / span) * 100}%`, width: `${((b.to - b.from) / span) * 100}%`, backgroundColor: blockColor(b.task), opacity: blockFade(b.task) },
              ]}
            />
          ))}
        </View>
        <Ends left="07:00" mid="15:00" right="23:00" />
      </View>
      <View style={styles.legend}>
        {plan.blocks.map((b, i) => (
          <View key={i} style={mindStyles.row}>
            <View style={[styles.swatch, { backgroundColor: blockColor(b.task), opacity: blockFade(b.task) }]} />
            <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{b.label[0].toUpperCase() + b.label.slice(1)}</Text>
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {clock(b.from)}–{clock(b.to)}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.facts}>
        <Fact big={fit} small="fit for your rhythm" />
        <Fact big={hours(plan.longestBreak)} small="longest break" />
        <Fact big={hours(plan.freeEvening)} small="free evening" />
      </View>
      {plan.reasons.map((r, i) => (
        <View key={i} style={styles.reason}>
          <Text style={[type.caption, { color: r.up ? colors.text : colors.textSecondary, fontFamily: fonts.bold }]}>{r.up ? '↗' : '↘'}</Text>
          <Text style={[type.caption, { color: colors.textSecondary, flex: 1 }]}>{r.text}</Text>
        </View>
      ))}
      <Button label={chosen ? 'Planned for tomorrow' : 'Use this plan'} quiet={chosen} onPress={onChoose} />
    </MCard>
  );
}

function Fact({ big, small }: { big: string; small: string }) {
  const colors = useColors();
  return (
    <View style={[styles.fact, { backgroundColor: colors.background }]}>
      <Text style={[type.headline, { color: colors.text }]}>{big}</Text>
      <Text style={[type.caption, { color: colors.textSecondary, fontSize: 11, lineHeight: 14 }]}>{small}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: space.sm + 2 },
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5, rowGap: 4 },
  word: { fontFamily: fonts.read, fontSize: 20, lineHeight: 30 },
  tokenRow: { flexDirection: 'row', alignItems: 'baseline' },
  token: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 26, borderBottomWidth: 1.5 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  outlook: { gap: 4 },
  strip: { height: 28, borderRadius: radius.sm, overflow: 'hidden', marginBottom: 4 },
  block: { position: 'absolute', top: 0, bottom: 0, borderRadius: 7 },
  legend: { gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  facts: { flexDirection: 'row', gap: space.sm },
  fact: { flex: 1, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: space.sm, gap: 1 },
  reason: { flexDirection: 'row', gap: space.sm },
});
