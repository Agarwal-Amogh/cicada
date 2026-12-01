import { Text, View } from 'react-native';

import { Body, Card, Empty, IntervalBar, Label, LabScreen, Loading, Row, StatusPill } from '@/components/lab/ui';
import { label, STATE_LABEL, STATES, useSelfLab } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

export default function ModelCard() {
  const colors = useColors();
  const lab = useSelfLab();
  const m = lab?.model;
  return (
    <LabScreen label="Self Lab · under the hood" title="The state model." line="Every number it learned, its range, and how it did on days it had not seen.">
      {!lab || !m ? (
        <Loading />
      ) : m.status === 'insufficient_data' ? (
        <Empty title="Not fitted yet" text={m.limitations[m.limitations.length - 1]} />
      ) : (
        <>
          <Card>
            <Row>
              <Label>The equation</Label>
              <StatusPill status={m.status} n={m.n} />
            </Row>
            <Text style={{ fontFamily: 'monospace', fontSize: 14, color: colors.text }}>X(t+1) = c + A·X(t) + B·U(t+1) + ε</Text>
            <Body dim>X = cognition, emotion, rhythm, energy, motivation, recovery. U = sleep, workload, exercise, people, late phone use, rest. Ridge regression per state; ranges from 150 refits on resampled days.</Body>
            <Text style={[type.caption, { color: colors.textSecondary }]}>{`${m.modelVersion} · stability ${m.stability}${m.stability < 1 ? ' (cannot run away)' : ''} · ${m.coupled ? 'links between states estimated' : 'own-state links only (too few days for more)'}`}</Text>
          </Card>
          <Card>
            <Label>Tested on days it had not seen</Label>
            <Body dim>Each day predicted using only earlier days. Lower error is better. To count, the model must beat all three simple guesses.</Body>
            {m.evaluation.map((e) => (
              <View key={e.target} style={{ gap: 2, paddingVertical: space.xs }}>
                <Row>
                  <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{STATE_LABEL[e.target]}</Text>
                  <Text style={[type.caption, { color: e.beatsBaselines ? '#5C8666' : colors.textSecondary }]}>{e.beatsBaselines ? 'beats all three' : 'not better than a simple guess yet'}</Text>
                </Row>
                {(
                  [
                    ['Your model', e.maeModel, '#5C8666'],
                    ['Your average', e.maeMean, '#8A8478'],
                    ['Same as yesterday', e.maePersistence, '#8A8478'],
                    ['Last 7 days', e.maeMovingAverage, '#8A8478'],
                  ] as const
                ).map(([name, v, c]) => (
                  <Row key={name}>
                    <Text style={[type.caption, { color: colors.textSecondary, width: 120 }]}>{name}</Text>
                    <View style={{ flex: 1 }}>
                      <IntervalBar value={v} min={0} max={1.4} color={c} />
                    </View>
                    <Text style={[type.caption, { color: colors.text, width: 36, textAlign: 'right' }]}>{v}</Text>
                  </Row>
                ))}
                <Text style={[type.caption, { color: colors.textSecondary }]}>{`${e.n} days predicted`}</Text>
              </View>
            ))}
          </Card>
          {STATES.filter((s) => m.fits[s]).map((s) => (
            <Card key={s}>
              <Label>{`What goes with ${STATE_LABEL[s].toLowerCase()}`}</Label>
              {m.coefficients
                .filter((c) => c.target === s)
                .sort((a, b) => Math.abs(b.estimate) - Math.abs(a.estimate))
                .map((c) => (
                  <View key={c.predictor} style={{ gap: 3, opacity: c.supported ? 1 : 0.45 }}>
                    <Row>
                      <Text style={[type.caption, { color: colors.text, fontFamily: c.supported ? fonts.semibold : fonts.regular }]}>{label(c.predictor)}</Text>
                      <Text style={[type.caption, { color: colors.textSecondary }]}>{`${c.estimate} [${c.low}, ${c.high}]`}</Text>
                    </Row>
                    <IntervalBar value={c.estimate} low={c.low} high={c.high} min={-1} max={1} />
                  </View>
                ))}
            </Card>
          ))}
          {m.limitations.map((l) => (
            <Body key={l} dim>{`• ${l}`}</Body>
          ))}
        </>
      )}
    </LabScreen>
  );
}
