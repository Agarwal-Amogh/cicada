import { type Href, router } from 'expo-router';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Marker, Path, Text as SvgText } from 'react-native-svg';

import { Body, Card, Empty, Label, LabScreen, Loading, Row, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { experimentResult, type Loop, tokenLabel, useExperiments, useSelfLab } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

const SHORT: Record<string, string> = {
  late_night: 'late phone',
  short_sleep: 'short sleep',
  heavy_day: 'heavy day',
  drained: 'drained',
  stressed: 'stressed',
  skipped_gym: 'no exercise',
  gym: 'exercise',
  low_mood: 'low mood',
  good_mood: 'good mood',
};
/** The condition a loop's lever maps to, for a personal experiment (does it still go with lower emotion the next day?). */
const LEVER: Record<string, string> = { late_night: 'lateNight', short_sleep: 'shortSleep', skipped_gym: 'exercise', gym: 'exercise' };
const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`;

/** Start (or follow) a personal experiment on the loop's lever, from tomorrow, with no change to journaling. */
function Experiment({ loop }: { loop: Loop }) {
  const colors = useColors();
  const lab = useSelfLab();
  const ex = useExperiments();
  const lever = loop.tokens.find((t) => LEVER[t]);
  if (!lever || !lab) return null;
  const id = `${LEVER[lever]}>emotion>1`;
  const running = ex.list.find((e) => e.id === id);
  const result = running ? experimentResult(lab.days, id, running.start) : null;
  return running && result ? (
    <View style={{ gap: 2 }}>
      <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{`Experiment running since ${formatDay(running.start)}`}</Text>
      <Body dim>{`${result.daysSince} written days since. ${result.verdict}`}</Body>
      <PressableScale onPress={() => ex.stop(id)} accessibilityRole="button">
        <Text style={[type.caption, { color: colors.textSecondary }]}>Stop</Text>
      </PressableScale>
    </View>
  ) : (
    <PressableScale onPress={() => ex.start(id, `${tokenLabel(lever)} and next-day emotion`)} accessibilityRole="button">
      <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>Try it as an experiment from tomorrow ›</Text>
    </PressableScale>
  );
}

function Cycle({ loop }: { loop: Loop }) {
  const colors = useColors();
  const n = loop.tokens.length;
  const R = 95;
  const cx = 170;
  const cy = 130;
  const at = (i: number) => ({ x: cx + R * Math.sin((2 * Math.PI * i) / n), y: cy - R * Math.cos((2 * Math.PI * i) / n) });
  return (
    <Svg width={340} height={270} viewBox="0 0 340 270">
      <Defs>
        <Marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <Path d="M0 0 L10 5 L0 10 z" fill={colors.text} />
        </Marker>
      </Defs>
      {loop.links.map((l, i) => {
        const a = at(i);
        const b = at((i + 1) % n);
        const mx = (a.x + b.x) / 2 + (cx - (a.x + b.x) / 2) * -0.25;
        const my = (a.y + b.y) / 2 + (cy - (a.y + b.y) / 2) * -0.25;
        const shrink = (p: { x: number; y: number }, q: { x: number; y: number }) => {
          const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
          return { x: p.x + ((q.x - p.x) / d) * 30, y: p.y + ((q.y - p.y) / d) * 30 };
        };
        const s = shrink(a, { x: mx, y: my });
        const e = shrink(b, { x: mx, y: my });
        return <Path key={i} d={`M${s.x} ${s.y} Q${mx} ${my} ${e.x} ${e.y}`} stroke={colors.text} strokeOpacity={0.3 + 0.6 * l.confidence} strokeWidth={1.5 + 2 * l.confidence} fill="none" markerEnd="url(#arrow)" />;
      })}
      {loop.tokens.map((t, i) => {
        const p = at(i);
        return (
          <Circle key={t} cx={p.x} cy={p.y} r={27} fill="#D9A8A0" fillOpacity={0.55} stroke="#C48F86" />
        );
      })}
      {loop.tokens.map((t, i) => {
        const p = at(i);
        return (
          <SvgText key={`t${t}`} x={p.x} y={p.y + 4} fontSize={11} fontFamily={fonts.semibold} fill={colors.text} textAnchor="middle">
            {SHORT[t]}
          </SvgText>
        );
      })}
    </Svg>
  );
}

export default function Loops() {
  const colors = useColors();
  const lab = useSelfLab();
  const l = lab?.loops;
  const top = l?.loops[0];
  return (
    <LabScreen label="Self Lab · patterns" title="Break the loop." line="What keeps following what in your days, and one small place to step in.">
      {!lab || !l ? (
        <Loading />
      ) : l.status === 'insufficient_data' ? (
        <Empty title="Not enough days yet" text="Loops need a couple of weeks of consecutive entries." />
      ) : !top ? (
        <Empty title="No loop found" text="Nothing in your entries keeps coming back round in a circle. That is a good thing." />
      ) : (
        <>
          <Card>
            <Row>
              <Label>The strongest loop</Label>
              <StatusPill status={l.status} />
            </Row>
            <View style={{ alignItems: 'center' }}>
              <Cycle loop={top} />
            </View>
            {top.links.map((k, i) => (
              <View key={i} style={{ gap: 2 }}>
                <Body>{`${tokenLabel(k.from)} → ${tokenLabel(k.to)} (${k.when})`}</Body>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  {`${times(k.support)} · followed ${Math.round(k.confidence * 100)}% of the time · ${k.lift}× more often than usual · ${times(k.counterexamples.length)} it didn't`}
                  {k.holdsAcrossWorkload === false ? ' · may just be busy days' : ''}
                </Text>
              </View>
            ))}
          </Card>
          <Card style={{ backgroundColor: colors.elevated }}>
            <Label>One small change to try</Label>
            <Text style={[type.entry, { color: colors.text }]}>{top.suggestion}</Text>
            <Body dim>{top.check}</Body>
            <Experiment loop={top} />
          </Card>
          <Card>
            <Label>Other explanations</Label>
            <Body dim>• A busy stretch could cause several of these at once. Links marked &quot;may just be busy days&quot; fade when busy and quiet days are looked at separately.</Body>
            <Body dim>• Writing about a bad day may itself change how the next entry reads.</Body>
            <Body dim>• Many links were tested; a few will look strong by chance.</Body>
            <Label>Counterexamples</Label>
            {top.links[0].counterexamples.slice(0, 4).map((d) => (
              <Body key={d} dim>{`${formatDay(d)}: ${tokenLabel(top.links[0].from)}, but not ${tokenLabel(top.links[0].to)}`}</Body>
            ))}
          </Card>
          {l.loops.slice(1).map((o, i) => (
            <Card key={i}>
              <Label>{`Also seen (${Math.round(o.strength * 100)}%)`}</Label>
              <Body>{o.tokens.map(tokenLabel).join(' → ')} → back</Body>
            </Card>
          ))}
          <PressableScale onPress={() => router.push('/self-lab/universe' as Href)} accessibilityRole="button">
            <Card>
              <Text style={[type.headline, { color: colors.text }]}>Kinds of day and how you move between them ›</Text>
              <Body dim>The transitions between the day types the maths found, in your behavioural universe.</Body>
            </Card>
          </PressableScale>
          <Card>
            <Label>Mood from one day to the next</Label>
            <View style={{ gap: space.xs }}>
              <Row>
                <Text style={{ width: 60 }} />
                {l.moodTransitions.states.map((s) => (
                  <Text key={s} style={[type.caption, { color: colors.textSecondary, flex: 1, textAlign: 'center' }]}>{`→ ${s}`}</Text>
                ))}
              </Row>
              {l.moodTransitions.matrix.map((row, i) => (
                <Row key={i}>
                  <Text style={[type.caption, { color: colors.textSecondary, width: 60 }]}>{l.moodTransitions.states[i]}</Text>
                  {row.map((p, j) => (
                    <View key={j} style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8, backgroundColor: `rgba(44,54,90,${0.08 + p * 0.7})` }}>
                      <Text style={[type.caption, { color: p > 0.5 ? '#EEE8DF' : colors.text, fontFamily: fonts.semibold }]}>{`${Math.round(p * 100)}%`}</Text>
                    </View>
                  ))}
                </Row>
              ))}
            </View>
            <Body dim>{`Smoothed: (count + 1) / (row total + 3), from ${l.moodTransitions.counts.flat().reduce((a, b) => a + b, 0)} pairs of days.`}</Body>
          </Card>
          <Why n={l.n} version={l.modelVersion} limitations={l.limitations} />
        </>
      )}
    </LabScreen>
  );
}
