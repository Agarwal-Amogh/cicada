import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Body, Card, Chips, Kind, Label, LabScreen, Loading, Row, Stepper, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { decide, type Option, STATE_LABEL, type StateVar, suggestWeights, useSelfLab } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Opt = Option & { work: '-1' | '0' | '1'; sleep: number; exercise: boolean };
const SCORED = ['Learning', 'Money'];
const START: Opt[] = [
  { name: 'Internship', scores: { Learning: 4, Money: 4 }, work: '1', sleep: 7, exercise: false },
  { name: 'Own project', scores: { Learning: 5, Money: 1 }, work: '0', sleep: 7.5, exercise: true },
];

// Decision laboratory: options described by your own scores and by the days they
// would bring. The fitted model estimates how those days tend to leave you; the
// weights are yours (the journal can suggest some). It shows trade-offs, never a verdict.
export default function DecisionLab() {
  const colors = useColors();
  const lab = useSelfLab();
  const [options, setOptions] = useState(START);
  const suggested = useMemo(() => (lab ? suggestWeights(lab.days) : []), [lab]);
  const [weights, setWeights] = useState<Record<string, number> | null>(null);
  const w = useMemo(
    () => weights ?? { Learning: 3, Money: 2, ...Object.fromEntries(suggested.filter((s) => ['energy', 'emotion', 'recovery'].includes(s.state)).map((s) => [s.state, s.weight])) },
    [weights, suggested],
  );
  const r = useMemo(
    () => (lab ? decide(options.map((o) => ({ ...o, plan: { workload: Number(o.work), sleep: o.sleep, exercise: o.exercise ? 1 : 0 } })), w, lab.model, lab.latest) : null),
    [lab, options, w],
  );
  const setOpt = (i: number, patch: Partial<Opt>) => setOptions(options.map((o, k) => (k === i ? { ...o, ...patch } : o)));
  const crit = Object.keys(w);
  return (
    <LabScreen label="Self Lab · decisions" title="Decision lab." line="Your options, your weights. Your model estimates how each kind of day tends to leave you. You decide.">
      {!lab || !r ? (
        <Loading />
      ) : (
        <>
          <Card>
            <Label>What matters (0-5)</Label>
            {crit.map((c) => (
              <View key={c} style={{ gap: 2 }}>
                <Row>
                  <Body>{STATE_LABEL[c as StateVar] ?? c}</Body>
                  <Stepper value={w[c]} min={0} max={5} onChange={(v) => setWeights({ ...w, [c]: v })} />
                </Row>
                {suggested.find((s) => s.state === c) && <Text style={[type.caption, { color: colors.textSecondary }]}>{`Suggested ${suggested.find((s) => s.state === c)!.weight}: ${suggested.find((s) => s.state === c)!.why}`}</Text>}
              </View>
            ))}
          </Card>
          {options.map((o, i) => (
            <Card key={i}>
              <TextInput value={o.name} onChangeText={(t) => setOpt(i, { name: t })} style={[styles.name, { color: colors.text, borderColor: colors.line }]} />
              {SCORED.map((c) => (
                <Row key={c}>
                  <Body dim>{`${c} (your score)`}</Body>
                  <Stepper value={o.scores[c] ?? 0} min={0} max={5} onChange={(v) => setOpt(i, { scores: { ...o.scores, [c]: v } })} />
                </Row>
              ))}
              <Label>The days it would bring</Label>
              <Chips options={[{ id: '-1', label: 'Light' }, { id: '0', label: 'Normal' }, { id: '1', label: 'Heavy' }]} value={o.work} onChange={(v) => setOpt(i, { work: v })} />
              <Row>
                <Body dim>Sleep</Body>
                <Stepper value={o.sleep} min={5} max={9} step={0.5} onChange={(v) => setOpt(i, { sleep: v })} format={(v) => `${v} h`} />
              </Row>
              <PressableScale onPress={() => setOpt(i, { exercise: !o.exercise })} accessibilityRole="checkbox" accessibilityState={{ checked: o.exercise }}>
                <Body>{`${o.exercise ? '☑' : '☐'} Time to exercise`}</Body>
              </PressableScale>
              {r.outcomes[o.name] && (
                <>
                  <Kind kind="simulation" />
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    {(['energy', 'emotion', 'recovery'] as const).map((s) => `${STATE_LABEL[s]} ${r.outcomes[o.name][s]?.mean ?? '-'} (${r.outcomes[o.name][s]?.low ?? '-'} to ${r.outcomes[o.name][s]?.high ?? '-'})`).join(' · ')}
                  </Text>
                </>
              )}
            </Card>
          ))}
          {options.length < 4 && (
            <PressableScale onPress={() => setOptions([...options, { name: `Option ${options.length + 1}`, scores: { Learning: 3, Money: 3 }, work: '0', sleep: 7.5, exercise: false }])} accessibilityRole="button">
              <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>+ Add an option</Text>
            </PressableScale>
          )}
          <Card>
            <Label>Trade-offs</Label>
            {r.ranking.map((x, i) => (
              <Row key={x.name}>
                <Text style={[type.callout, { color: colors.text, fontFamily: i === 0 ? fonts.bold : fonts.regular, flex: 1 }]}>{x.name}</Text>
                <View style={[styles.bar, { width: `${(x.utility / 5) * 45}%`, backgroundColor: i === 0 ? '#5C8666' : colors.elevated }]} />
                <Text style={[type.caption, { color: colors.textSecondary }]}>{x.utility}</Text>
              </Row>
            ))}
            {r.dominated.map((d) => (
              <Body key={d.name} dim>{`${d.name} is matched or beaten by ${d.by} on everything you weighted.`}</Body>
            ))}
            {r.fragile.length ? (
              r.fragile.slice(0, 3).map((f) => <Body key={`${f.criterion}${f.factor}`} dim>{`If ${f.criterion} mattered ${f.factor < 1 ? 'half' : 'half again'} as much, ${f.newTop} would come out on top.`}</Body>)
            ) : (
              <Body dim>The top option holds even if any one weight changes by half.</Body>
            )}
            <Why limitations={['U(option) = Σ wᵢ·Oᵢ(option), weights normalised; model outcomes mapped from -2..2 to 0..5.', ...r.limitations]} />
          </Card>
          <View style={{ height: space.sm }} />
        </>
      )}
    </LabScreen>
  );
}

const styles = StyleSheet.create({
  name: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 6, fontFamily: fonts.semibold, fontSize: 17 },
  bar: { height: 10, borderRadius: 5 },
});
