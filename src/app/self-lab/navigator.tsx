import { Text, View } from 'react-native';

import { Body, Card, IntervalBar, Label, LabScreen, Loading, Row, StatusPill, Why } from '@/components/lab/ui';
import { useSelfLab } from '@/selflab';
import { fonts, type, useColors } from '@/theme/tokens';

const NAME: Record<string, string> = { learning: 'Studying & learning', analytical: 'Analytical work', creative: 'Creative work', routine: 'Routine & admin', social: 'Time with people' };
const hh = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export default function Navigator() {
  const colors = useColors();
  const lab = useSelfLab();
  return (
    <LabScreen label="Self Lab · cognition" title="Cognitive navigator." line="When each kind of work has gone best, from sentences that say both when and how.">
      {!lab ? (
        <Loading />
      ) : (
        lab.rhythm.map((r) => (
          <Card key={r.task}>
            <Row>
              <Text style={[type.headline, { color: colors.text }]}>{NAME[r.task]}</Text>
              <StatusPill status={r.status} n={r.n} />
            </Row>
            {r.status === 'insufficient_data' ? (
              <Body dim>{r.limitations[r.limitations.length - 1]}</Body>
            ) : (
              <>
                {r.windows.map((w) => (
                  <View key={w.window} style={{ gap: 3 }}>
                    <Row>
                      <Text style={[type.callout, { color: colors.text, fontFamily: r.best === w.window ? fonts.bold : fonts.regular }]}>
                        {w.window[0].toUpperCase() + w.window.slice(1)}
                        {r.best === w.window ? '  ★ best' : ''}
                      </Text>
                      <Text style={[type.caption, { color: colors.textSecondary }]}>{w.n ? `avg ${w.mean} · n=${w.n}` : 'no entries'}</Text>
                    </Row>
                    {w.n > 0 && <IntervalBar value={w.mean} low={w.n >= 3 ? w.low : undefined} high={w.n >= 3 ? w.high : undefined} />}
                  </View>
                ))}
                {r.peak && <Body>{`Fitted daily curve peaks around ${hh(r.peak.hour)} (likely ${hh(r.peak.low)}–${hh(r.peak.high)}).`}</Body>}
                {!r.best && <Body dim>No window stands clearly above the others yet.</Body>}
                <Label>Behind it</Label>
                {r.evidence.slice(-3).map((o, i) => (
                  <Text key={i} style={[type.entrySmall, { color: colors.textSecondary }]}>“{o.quote}”</Text>
                ))}
              </>
            )}
            <Why
              n={r.n}
              version={r.modelVersion}
              limitations={[...r.limitations, 'Curve: y = b0 + b1·cos(2πt/24) + b2·sin(2πt/24), kept only when it predicts held-out sentences better than ignoring time.']}
            />
          </Card>
        ))
      )}
    </LabScreen>
  );
}
