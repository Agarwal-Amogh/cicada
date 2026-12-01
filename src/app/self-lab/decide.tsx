import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Body, Card, Label, LabScreen, Row, Stepper, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { decide, type Option } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const START_CRITERIA = ['Learning', 'Money', 'Rest'];
const START: Option[] = [
  { name: 'Internship', scores: { Learning: 4, Money: 4, Rest: 2 } },
  { name: 'Own project', scores: { Learning: 5, Money: 1, Rest: 3 } },
];

export default function DecisionLab() {
  const colors = useColors();
  const [criteria] = useState(START_CRITERIA);
  const [weights, setWeights] = useState<Record<string, number>>({ Learning: 3, Money: 2, Rest: 2 });
  const [options, setOptions] = useState(START);
  const r = decide(options, weights);
  const setScore = (i: number, c: string, v: number) => setOptions(options.map((o, k) => (k === i ? { ...o, scores: { ...o.scores, [c]: v } } : o)));
  return (
    <LabScreen label="Self Lab · decisions" title="Decision lab." line="Your options, your scores, your weights. It shows the trade-offs, not the answer.">
      <Card>
        <Label>How much each matters (1-5)</Label>
        {criteria.map((c) => (
          <Row key={c}>
            <Body>{c}</Body>
            <Stepper value={weights[c]} min={0} max={5} onChange={(v) => setWeights({ ...weights, [c]: v })} />
          </Row>
        ))}
      </Card>
      {options.map((o, i) => (
        <Card key={i}>
          <TextInput value={o.name} onChangeText={(t) => setOptions(options.map((x, k) => (k === i ? { ...x, name: t } : x)))} style={[styles.name, { color: colors.text, borderColor: colors.line }]} />
          {criteria.map((c) => (
            <Row key={c}>
              <Body dim>{c}</Body>
              <Stepper value={o.scores[c] ?? 0} min={0} max={5} onChange={(v) => setScore(i, c, v)} />
            </Row>
          ))}
        </Card>
      ))}
      {options.length < 4 && (
        <PressableScale onPress={() => setOptions([...options, { name: `Option ${options.length + 1}`, scores: { Learning: 3, Money: 3, Rest: 3 } }])} accessibilityRole="button">
          <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>+ Add an option</Text>
        </PressableScale>
      )}
      <Card>
        <Label>Trade-offs</Label>
        {r.ranking.map((x, i) => (
          <Row key={x.name}>
            <Text style={[type.callout, { color: colors.text, fontFamily: i === 0 ? fonts.bold : fonts.regular }]}>{x.name}</Text>
            <View style={[styles.bar, { width: `${(x.utility / 5) * 55}%`, backgroundColor: i === 0 ? '#5C8666' : colors.elevated }]} />
            <Text style={[type.caption, { color: colors.textSecondary }]}>{x.utility}</Text>
          </Row>
        ))}
        {r.dominated.map((d) => (
          <Body key={d.name} dim>{`${d.name} is matched or beaten by ${d.by} on every count.`}</Body>
        ))}
        {r.fragile.length ? (
          r.fragile.slice(0, 3).map((f) => <Body key={`${f.criterion}${f.factor}`} dim>{`If ${f.criterion} mattered ${f.factor < 1 ? 'half' : 'half again'} as much, ${f.newTop} would come out on top.`}</Body>)
        ) : (
          <Body dim>The top option holds even if any one weight changes by half.</Body>
        )}
        <Why limitations={['U(option) = sum of weight × score, weights normalised.', ...r.limitations]} />
      </Card>
    </LabScreen>
  );
}

const styles = StyleSheet.create({
  name: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 6, fontFamily: fonts.semibold, fontSize: 17 },
  bar: { height: 10, borderRadius: 5, flexGrow: 0 },
});
