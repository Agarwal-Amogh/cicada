import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { Body, Card, Empty, IntervalBar, Kind, Label, LabScreen, Loading, Maths, Mono, Row, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { addDays, formatDay } from '@/domain/dates';
import { label, STATE_LABEL, type StateVar, useSelfLab } from '@/selflab';
import { space, type, useColors } from '@/theme/tokens';

// One learned relationship, opened from a line on the brain: what it says, how sure
// the model is, and the days behind it.
export default function LinkScreen() {
  const colors = useColors();
  const { from, to } = useLocalSearchParams<{ from: string; to: string }>();
  const lab = useSelfLab();
  const c = lab?.model.coefficients.find((x) => x.predictor === from && x.target === to);
  const target = to as StateVar;
  const isLag = from?.startsWith('prev.');
  const src = isLag ? (from!.slice(5) as StateVar) : null;
  const pairs = lab && c
    ? lab.days.flatMap((d) => {
        const y = d.state[target];
        const x = src ? lab.days.find((p) => p.day === addDays(d.day, -1))?.state[src] : (d.values as Record<string, number | undefined>)[from!];
        return x === undefined || y === undefined ? [] : [{ day: d.day, x, y, entryId: d.entryIds[0] }];
      })
    : [];
  const hi = pairs.filter((p) => p.x >= 1).slice(-3);
  const lo = pairs.filter((p) => p.x <= -1).slice(-3);
  return (
    <LabScreen label="Self Lab · connection" title={c ? `${label(from!)[0].toUpperCase()}${label(from!).slice(1)} → ${STATE_LABEL[target].toLowerCase()}.` : 'Connection.'} line="A relationship the model estimated from your days.">
      {!lab ? (
        <Loading />
      ) : !c ? (
        <Empty title="Not found" text="This link is not in the current model." />
      ) : (
        <>
          <Card>
            <Kind kind="estimate" />
            <Text style={[type.entry, { color: colors.text }]}>
              {`When ${label(from!)} is one point higher, today's ${STATE_LABEL[target].toLowerCase()} tends to be ${Math.abs(c.estimate)} ${c.estimate > 0 ? 'higher' : 'lower'}, with everything else in the model held equal.`}
            </Text>
            <IntervalBar value={c.estimate} low={c.low} high={c.high} min={-1} max={1} />
            <Row>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{`Estimate ${c.estimate}`}</Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{`80% range ${c.low} to ${c.high}`}</Text>
            </Row>
            <Body dim>{c.supported ? 'The range stays on one side of zero in 200 refits, so the link is clear in your entries.' : 'The range crosses zero: this link is not clear yet.'}</Body>
            <Maths>
              <Mono>{`${target}(t) = c + Σ a·state(t−1) + Σ b·input(t) + ε\ncoefficient on ${from}: ${c.estimate} (se ${c.se})\nridge λ = 2, 150 bootstrap refits, ${pairs.length} paired days`}</Mono>
            </Maths>
          </Card>
          <Card>
            <Label>Days behind it</Label>
            {[...hi.map((p) => ({ ...p, tag: 'high' })), ...lo.map((p) => ({ ...p, tag: 'low' }))].map((p) => (
              <PressableScale key={p.day + p.tag} onPress={() => p.entryId && router.push({ pathname: '/entry/[id]', params: { id: p.entryId } })} accessibilityRole="button" style={{ paddingVertical: space.xs }}>
                <Row>
                  <Text style={[type.callout, { color: colors.text }]}>{formatDay(p.day)}</Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${label(from!)} ${p.x > 0 ? '+' : ''}${Math.round(p.x * 10) / 10} → ${STATE_LABEL[target].toLowerCase()} ${p.y > 0 ? '+' : ''}${Math.round(p.y * 10) / 10}`}</Text>
                </Row>
              </PressableScale>
            ))}
            {!hi.length && !lo.length && <Body dim>No clearly high or low days to show.</Body>}
          </Card>
          <View>
            <Why n={pairs.length} version={lab.model.modelVersion} limitations={['A link is an association in your entries, not proof that one thing causes the other, and not a wire in your brain.', ...lab.model.limitations]} />
          </View>
        </>
      )}
    </LabScreen>
  );
}
