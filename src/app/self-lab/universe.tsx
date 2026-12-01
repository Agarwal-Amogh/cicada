import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Body, Card, Empty, Kind, Label, LabScreen, Loading, Maths, Mono, Row, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { useSelfLab } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

const KIND_COLORS = ['#9DB0CF', '#D9A8A0', '#A9BFA6', '#D9B24C', '#B9A6C9'];
const W = 320;
const H = 260;

// The personal behavioural universe: every written day as a point (PCA of the six
// states plus workload, sleep, exercise and people), coloured by the kind of day
// clustering found, with the path of the last two weeks and today ringed.
export default function Universe() {
  const colors = useColors();
  const lab = useSelfLab();
  const [kind, setKind] = useState<number | null>(null);
  const p = lab?.phase;
  if (!lab || !p) return <LabScreen label="Self Lab · phase space" title="Your behavioural universe."><Loading /></LabScreen>;
  const xs = p.points.map((q) => q.x);
  const ys = p.points.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const X = (v: number) => 14 + ((v - x0) / (x1 - x0 || 1)) * (W - 28);
  const Y = (v: number) => 14 + ((y1 - v) / (y1 - y0 || 1)) * (H - 28);
  const recent = p.points.slice(-14);
  const shown = kind === null ? null : p.kinds[kind];
  return (
    <LabScreen label="Self Lab · phase space" title="Your behavioural universe." line="Each dot is a day you wrote. Close dots were similar days. Colours are kinds of day the maths found by itself.">
      {p.status === 'insufficient_data' ? (
        <Empty title="Not enough days yet" text={p.limitations[0]} />
      ) : (
        <>
          {lab.demo && <Kind kind="demo" />}
          <Card>
            <Row>
              <Label>Your days, mapped</Label>
              <StatusPill status={p.status} n={p.n} />
            </Row>
            <Svg width={W} height={H}>
              <Line x1={0} x2={W} y1={Y(0)} y2={Y(0)} stroke={colors.line} strokeDasharray="2 5" />
              <Line x1={X(0)} x2={X(0)} y1={0} y2={H} stroke={colors.line} strokeDasharray="2 5" />
              {p.points.map((q) => (
                <Circle key={q.day} cx={X(q.x)} cy={Y(q.y)} r={4.5} fill={q.kind === null ? colors.textSecondary : KIND_COLORS[q.kind % KIND_COLORS.length]} opacity={kind === null || q.kind === kind ? 0.85 : 0.15} />
              ))}
              <Path d={`M${recent.map((q) => `${X(q.x)} ${Y(q.y)}`).join(' L')}`} stroke={colors.text} strokeWidth={1.2} strokeOpacity={0.5} fill="none" />
              {p.current && (() => {
                const q = p.points[p.points.length - 1];
                return <Circle cx={X(q.x)} cy={Y(q.y)} r={9} fill="none" stroke={colors.text} strokeWidth={2} />;
              })()}
            </Svg>
            <Body dim>{`The line is your last 14 days; the ring is ${p.current ? formatDay(p.current.day) : 'today'}. The two directions keep ${Math.round((p.explained[0] + p.explained[1]) * 100)}% of the variation between days.`}</Body>
          </Card>
          {p.kinds.length === 0 ? (
            <Card>
              <Body>Your days don&apos;t fall into clear, stable groups yet, so no kinds of day are named.</Body>
            </Card>
          ) : (
            <Card>
              <Label>Kinds of day</Label>
              {p.kinds.map((k) => (
                <PressableScale key={k.id} onPress={() => setKind(kind === k.id ? null : k.id)} accessibilityRole="button" accessibilityState={{ selected: kind === k.id }} style={{ gap: 2, paddingVertical: space.xs }}>
                  <Row>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: KIND_COLORS[k.id % KIND_COLORS.length] }} />
                      <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{k.name}</Text>
                    </View>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>{`${k.size} days`}</Text>
                  </Row>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    {Object.entries(k.centre).filter(([, z]) => Math.abs(z) >= 0.5).map(([key, z]) => `${key} ${z > 0 ? 'above' : 'below'} usual`).join(', ') || 'close to your usual'}
                  </Text>
                </PressableScale>
              ))}
              {shown && (
                <View style={{ gap: 2 }}>
                  <Label>{`Days like this (${shown.days.length})`}</Label>
                  {shown.days.slice(-5).reverse().map((d) => {
                    const id = lab.days.find((x) => x.day === d)?.entryIds[0];
                    return (
                      <PressableScale key={d} onPress={() => id && router.push({ pathname: '/entry/[id]', params: { id } })} accessibilityRole="button">
                        <Text style={[type.callout, { color: colors.accent }]}>{formatDay(d)} ›</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              )}
              {p.occupancy && (
                <Body dim>{`Earlier vs later: ${p.kinds.map((k, i) => `${k.name.split(',')[0]} ${Math.round(p.occupancy!.early[i] * 100)}% → ${Math.round(p.occupancy!.late[i] * 100)}%`).join('; ')}.`}</Body>
              )}
            </Card>
          )}
          {p.transitions && (
            <Card>
              <Label>From one kind of day to the next</Label>
              <Row>
                <Text style={{ width: 70 }} />
                {p.kinds.map((k) => (
                  <Text key={k.id} style={[type.caption, { color: colors.textSecondary, flex: 1, textAlign: 'center' }]} numberOfLines={1}>{`→ ${k.name.split(',')[0]}`}</Text>
                ))}
              </Row>
              {p.transitions.matrix.map((row, i) => (
                <Row key={i}>
                  <Text style={[type.caption, { color: colors.textSecondary, width: 70 }]} numberOfLines={1}>{p.kinds[i].name.split(',')[0]}</Text>
                  {row.map((v, j) => (
                    <View key={j} style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8, backgroundColor: `rgba(44,54,90,${0.08 + v * 0.7})` }}>
                      <Text style={[type.caption, { color: v > 0.5 ? '#EEE8DF' : colors.text, fontFamily: fonts.semibold }]}>{`${Math.round(v * 100)}%`}</Text>
                    </View>
                  ))}
                </Row>
              ))}
              {p.sequences.length > 0 && <Body dim>{`Most common runs: ${p.sequences.slice(0, 2).map((s) => `${s.kinds.map((k) => p.kinds[k].name.split(',')[0]).join(' → ')} (${s.count}×)`).join('; ')}.`}</Body>}
              <Body dim>{`In the long run you'd spend: ${p.kinds.map((k, i) => `${Math.round(p.transitions!.stationary[i] * 100)}% ${k.name.split(',')[0]}`).join(', ')}.`}</Body>
              <Maths>
                <Mono>{`Pᵢⱼ = (Nᵢⱼ + ½) / (Σⱼ Nᵢⱼ + ½K)\nfrom consecutive written days only; ${p.transitions.gapsSkipped} gaps skipped\nk-means k=${p.kinds.length}, silhouette ${p.silhouette}, stability ${p.stability}\nPCA explained ${p.explained.join(', ')}`}</Mono>
              </Maths>
            </Card>
          )}
          <Why n={p.n} version={p.modelVersion} limitations={p.limitations} />
        </>
      )}
    </LabScreen>
  );
}
