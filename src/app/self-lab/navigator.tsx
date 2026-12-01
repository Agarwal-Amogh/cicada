import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { Body, Card, Kind, Label, LabScreen, Loading, Maths, Mono, Row, StatusPill, Why } from '@/components/lab/ui';
import { clock, type TaskRhythm, useSelfLab } from '@/selflab';
import { fonts, type, useColors } from '@/theme/tokens';

const NAME: Record<string, string> = { learning: 'Studying & learning', analytical: 'Analytical work', creative: 'Creative work', routine: 'Routine & admin', social: 'Time with people', energy: 'Your energy' };
const W = 320;
const H = 150;
const X0 = 7;
const X1 = 24;

function Curve({ r }: { r: TaskRhythm }) {
  const colors = useColors();
  const x = (h: number) => 24 + ((Math.min(X1, Math.max(X0, h < 5 ? h + 24 : h)) - X0) / (X1 - X0)) * (W - 30);
  const y = (v: number) => 8 + ((2 - Math.max(-2, Math.min(2, v))) / 4) * (H - 28);
  const c = r.curve;
  return (
    <Svg width={W} height={H}>
      {r.peak && <Rect x={x(r.peak.from)} y={4} width={Math.max(4, x(r.peak.to) - x(r.peak.from))} height={H - 22} fill="#5C8666" opacity={0.1} />}
      {r.trough && <Rect x={x(r.trough.from)} y={4} width={Math.max(4, x(r.trough.to) - x(r.trough.from))} height={H - 22} fill="#B0705F" opacity={0.08} />}
      {[-2, 0, 2].map((v) => (
        <Line key={v} x1={24} x2={W} y1={y(v)} y2={y(v)} stroke={colors.line} strokeDasharray={v ? '2 4' : undefined} />
      ))}
      {[8, 12, 16, 20, 24].map((h) => (
        <SvgText key={h} x={x(h)} y={H - 4} fontSize={9} fill={colors.textSecondary} textAnchor="middle">
          {clock(h)}
        </SvgText>
      ))}
      {r.evidence.map((o, i) => (
        <Circle key={i} cx={x(o.hour)} cy={y(o.outcome) + ((i % 3) - 1) * 2} r={o.precision === 'hour' ? 3 : 2} fill={colors.textSecondary} opacity={0.45} />
      ))}
      {c && (
        <>
          <Path d={`M${c.map((p) => `${x(p.hour)} ${y(p.high)}`).join(' L')} L${[...c].reverse().map((p) => `${x(p.hour)} ${y(p.low)}`).join(' L')} Z`} fill="#9DB0CF" opacity={0.3} />
          <Path d={`M${c.map((p) => `${x(p.hour)} ${y(p.value)}`).join(' L')}`} stroke="#4E6A9A" strokeWidth={2.4} fill="none" />
        </>
      )}
    </Svg>
  );
}

export default function Navigator() {
  const colors = useColors();
  const lab = useSelfLab();
  return (
    <LabScreen label="Self Lab · cognition" title="Cognitive navigator." line="When each kind of work has gone well, from sentences that say both when and how. Used by Design tomorrow.">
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
                <Curve r={r} />
                <Kind kind={r.curve ? 'estimate' : 'observed'} />
                {r.peak ? (
                  <Text style={[type.entry, { color: colors.text }]}>
                    {`Best around ${clock(r.peak.from)}–${clock(r.peak.to)}${r.trough ? `, weakest around ${clock(r.trough.from)}–${clock(r.trough.to)}` : ''}.`}
                  </Text>
                ) : (
                  <Body>{r.limitations[1] ?? 'No clear window yet.'}</Body>
                )}
                {r.consistency !== null && <Body dim>{`Consistency ${Math.round(r.consistency * 100)}%: how often the peak lands in the same place when the data is resampled.`}</Body>}
                <Row>
                  {(['morning', 'afternoon', 'evening', 'night'] as const).map((w) => (
                    <View key={w} style={{ alignItems: 'center', flex: 1 }}>
                      <Text style={[type.caption, { color: colors.textSecondary, fontSize: 11 }]}>{w}</Text>
                      <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{r.coverage[w]}</Text>
                    </View>
                  ))}
                </Row>
                <Maths>
                  <Mono>
                    {`F(t) = M + A₁cos(ωt − φ₁) + A₂cos(2ωt − φ₂), ω = 2π/24\nLeave-one-out error (lower is better):\n  ignore time   ${r.comparison.none}\n  4 time bins   ${r.comparison.bins}\n  1 harmonic    ${r.comparison.harmonic1}\n  2 harmonics   ${Number.isFinite(r.comparison.harmonic2) ? r.comparison.harmonic2 : 'n/a'}\nChosen: ${r.chosen}${r.peak ? `\nPeak ${clock(r.peak.hour)}, 80% range ${clock(r.peak.low)}–${clock(r.peak.high)}` : ''}`}
                  </Mono>
                </Maths>
                <Label>Behind it</Label>
                {r.evidence.slice(-3).map((o, i) => (
                  <Text key={i} style={[type.entrySmall, { color: colors.textSecondary }]}>“{o.quote}”</Text>
                ))}
              </>
            )}
            <Why n={r.n} version={r.modelVersion} limitations={r.limitations} />
          </Card>
        ))
      )}
    </LabScreen>
  );
}
