import { type Href, router } from 'expo-router';
import { Text, View } from 'react-native';

import { Body, Card, Kind, Label, LabScreen, Loading, Maths, Mono, Row, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { experimentResult, type Hypothesis, useExperiments, useSelfLab } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

const STATUS_TEXT: Record<Hypothesis['status'], [string, string]> = {
  supported: ['Holds up', '#5C8666'],
  tentative: ['Possible', '#B08A3E'],
  explained: ['Explained by something else', '#8A8478'],
  contradicted: ['Changed over time', '#B0705F'],
};

// The Mathematics of You: every module with its formula, status and test result;
// the equations the search discovered (and the ones it rejected); and the
// hypotheses, each with its evidence, alternatives and verdict.
export default function MathsScreen() {
  const colors = useColors();
  const lab = useSelfLab();
  const ex = useExperiments();
  return (
    <LabScreen label="Self Lab · transparency" title="The Mathematics of You." line="Every equation, how it was tested, and what could not be shown.">
      {!lab ? (
        <Loading />
      ) : (
        <>
          <Card>
            <Label>Your personal equations</Label>
            <Body dim>Found by searching combinations of your variables and keeping only those that predict later days better than simpler models.</Body>
            {lab.equations.equations.length === 0 && <Body dim>Needs about 24 days that mention these states.</Body>}
            {lab.equations.equations.map((e) => (
              <View key={e.target} style={{ gap: 4, paddingVertical: space.xs }}>
                <Row>
                  <Kind kind="estimate" />
                  <Text style={[type.caption, { color: e.accepted ? '#5C8666' : '#B0705F', fontFamily: fonts.semibold }]}>{e.accepted ? 'Accepted' : 'Rejected'}</Text>
                </Row>
                <Text style={{ fontFamily: 'monospace', fontSize: 14, lineHeight: 20, color: e.accepted ? colors.text : colors.textSecondary }}>{e.text}</Text>
                <Body dim>{e.reason}</Body>
                <Maths title="Variables, tests and alternatives">
                  <Mono>
                    {`${e.variables.map((v) => `${v.name}: ${v.label}`).join('\n')}\n\ntrained on ${e.nTrain} days, tested on the next ${e.nTest}\nheld-out error: this ${e.maeTest} | your average ${e.maeMean} | linear ${e.maeLinear}\ncomplexity ${e.complexity}\nsign held in refits: ${e.terms.map((t) => `${t.term} ${Math.round(t.signStability * 100)}%`).join(', ')}\n\nalso considered:\n${e.alternatives.map((a) => `${a.text}  (error ${a.maeTest})`).join('\n')}`}
                  </Mono>
                </Maths>
              </View>
            ))}
            <Why n={lab.equations.n} limitations={lab.equations.limitations} />
          </Card>

          <Card>
            <Label>Hypotheses</Label>
            <Body dim>{`${lab.hypotheses.tested} possible links were tested. These survived the first checks; each was then attacked with other explanations.`}</Body>
            {lab.hypotheses.hypotheses.slice(0, 12).map((h) => {
              const running = ex.list.find((e) => e.id === h.id);
              const result = running ? experimentResult(lab.days, h.id, running.start) : null;
              return (
                <View key={h.id} style={{ gap: 4, paddingVertical: space.xs }}>
                  <Text style={[type.callout, { color: colors.text, fontFamily: fonts.regular }]}>{h.text}</Text>
                  <Text style={[type.caption, { color: STATUS_TEXT[h.status][1], fontFamily: fonts.semibold }]}>
                    {STATUS_TEXT[h.status][0]}
                    {h.status === 'explained' ? `: ${h.alternatives.map((a) => a.factor).slice(0, 2).join(' or ')}` : ''}
                  </Text>
                  <Maths title="Evidence and tests">
                    <Mono>
                      {`with: ${h.nWith} days, without: ${h.nWithout}\ndifference ${h.diff}, p = ${h.p}, q (BH) = ${h.q}\nBayesian (prior N(0, 0.5²)): ${h.posterior.mean} ± ${h.posterior.sd}, P(>0) = ${h.posterior.pPositive}\nearlier half ${h.earlier ?? '-'}, later half ${h.later ?? '-'}\nalternatives: ${h.alternatives.map((a) => `${a.factor} (−${Math.round(a.shrink * 100)}%)`).join(', ') || 'none found'}\nsupporting days ${h.supporting.length}, contradicting ${h.contradicting.length}`}
                    </Mono>
                  </Maths>
                  {result ? (
                    <View style={{ gap: 2 }}>
                      <Body dim>{`Experiment since ${formatDay(running!.start)}: ${result.verdict}`}</Body>
                      <PressableScale onPress={() => ex.stop(h.id)} accessibilityRole="button">
                        <Text style={[type.caption, { color: colors.textSecondary }]}>Stop the experiment</Text>
                      </PressableScale>
                    </View>
                  ) : (
                    <PressableScale onPress={() => ex.start(h.id, h.text)} accessibilityRole="button">
                      <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>Test it from tomorrow (keep journaling as usual)</Text>
                    </PressableScale>
                  )}
                </View>
              );
            })}
            <Why n={lab.hypotheses.tested} limitations={lab.hypotheses.limitations} />
          </Card>

          <Card>
            <Label>Every module</Label>
            {lab.registry.map((m) => (
              <PressableScale key={m.id} onPress={() => router.push(m.route as Href)} accessibilityRole="button" style={{ gap: 2, paddingVertical: space.xs }}>
                <Row>
                  <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{`${m.id} ${m.name}`}</Text>
                  <StatusPill status={m.status} />
                </Row>
                <Text style={{ fontFamily: 'monospace', fontSize: 12, color: colors.textSecondary }}>{m.formula}</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>{`${m.metric} · n=${m.n}`}</Text>
              </PressableScale>
            ))}
          </Card>
          <PressableScale onPress={() => router.push('/self-lab/model' as Href)} accessibilityRole="button">
            <Card>
              <Text style={[type.headline, { color: colors.text }]}>The coupled state model ›</Text>
              <Body dim>Every coefficient, its range, and its test against three simple baselines.</Body>
            </Card>
          </PressableScale>
        </>
      )}
    </LabScreen>
  );
}
