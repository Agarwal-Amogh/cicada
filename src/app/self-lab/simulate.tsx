import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import { Body, Card, Chips, Kind, Label, LabScreen, Loading, Row, Stepper, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { type Band, compare, type DayPlan, sensitivity, STATE_LABEL, type StateVar, typicalPlan, useSelfLab } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

const W = 320;
const H = 120;
const DAYS = 5;
const SHOWN: StateVar[] = ['energy', 'emotion', 'recovery', 'cognition'];

function BandChart({ title, base, alt, paths }: { title: string; base: Band[]; alt: Band[]; paths: number[][] }) {
  const colors = useColors();
  const x = (i: number) => 24 + (i * (W - 34)) / (DAYS - 1);
  const y = (v: number) => 8 + ((2 - v) / 4) * (H - 16);
  const area = (b: Band[]) => `M${b.map((d, i) => `${x(i)} ${y(d.high)}`).join(' L')} L${[...b].reverse().map((d, i) => `${x(b.length - 1 - i)} ${y(d.low)}`).join(' L')} Z`;
  const line = (vs: number[]) => `M${vs.map((v, i) => `${x(i)} ${y(v)}`).join(' L')}`;
  return (
    <View style={{ gap: 2 }}>
      <Row>
        <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{`day ${DAYS}: ${base[DAYS - 1].mean} → ${alt[DAYS - 1].mean}`}</Text>
      </Row>
      <Svg width={W} height={H}>
        {[-2, 0, 2].map((v) => (
          <Line key={v} x1={20} x2={W} y1={y(v)} y2={y(v)} stroke={colors.line} strokeDasharray={v === 0 ? undefined : '2 4'} />
        ))}
        {[-2, 0, 2].map((v) => (
          <SvgText key={`l${v}`} x={0} y={y(v) + 4} fontSize={9} fill={colors.textSecondary}>{String(v)}</SvgText>
        ))}
        <Path d={area(base)} fill={colors.textSecondary} fillOpacity={0.15} />
        <Path d={line(base.map((b) => b.mean))} stroke={colors.textSecondary} strokeWidth={1.5} strokeDasharray="4 3" fill="none" />
        {paths.map((p, i) => (
          <Path key={i} d={line(p)} stroke="#5C8666" strokeOpacity={0.18} strokeWidth={1} fill="none" />
        ))}
        <Path d={area(alt)} fill="#5C8666" fillOpacity={0.2} />
        <Path d={line(alt.map((b) => b.mean))} stroke="#5C8666" strokeWidth={2.2} fill="none" />
      </Svg>
    </View>
  );
}

export default function Simulate() {
  const colors = useColors();
  const lab = useSelfLab();
  const [sleep, setSleep] = useState(8);
  const [work, setWork] = useState<'-1' | '0' | '1'>('0');
  const [exercise, setExercise] = useState(true);
  const [late, setLate] = useState(false);
  const [people, setPeople] = useState(false);
  const [rest, setRest] = useState(false);
  const sim = useMemo(() => {
    if (!lab || lab.model.status === 'insufficient_data') return null;
    const base = typicalPlan(lab.model);
    const alt: DayPlan = { sleep, workload: Number(work), exercise: exercise ? 1 : 0, lateScreen: late ? 1 : 0, social: people ? 1 : 0, rest: rest ? 1 : 0 };
    return { base, ...compare(lab.model, lab.latest, Array(DAYS).fill(base), Array(DAYS).fill(alt)) };
  }, [lab, sleep, work, exercise, late, people, rest]);
  const sens = useMemo(() => (lab && lab.model.status !== 'insufficient_data' ? sensitivity(lab.model, lab.latest, typicalPlan(lab.model)) : []), [lab]);
  const toggle = (on: boolean, set: (v: boolean) => void, text: string) => (
    <PressableScale onPress={() => set(!on)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 4 }}>
      <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: colors.accent, backgroundColor: on ? colors.accent : 'transparent' }} />
      <Text style={[type.callout, { color: colors.text }]}>{text}</Text>
    </PressableScale>
  );
  return (
    <LabScreen label="Self Lab · simulation" title="What if." line="Change the inputs; your fitted model runs five days forward, 400 times, with its own uncertainty.">
      {!lab ? (
        <Loading />
      ) : !sim ? (
        <Card>
          <Body>The model is not fitted yet, so there is nothing to simulate. It needs about two weeks of entries.</Body>
        </Card>
      ) : (
        <>
          <Card>
            <Label>Every day for five days</Label>
            <Row>
              <Body>Sleep</Body>
              <Stepper value={sleep} min={4} max={10} step={0.5} onChange={setSleep} format={(v) => `${v} h`} />
            </Row>
            <Chips options={[{ id: '-1', label: 'Light days' }, { id: '0', label: 'Normal days' }, { id: '1', label: 'Heavy days' }]} value={work} onChange={setWork} />
            {toggle(exercise, setExercise, 'Exercise')}
            {toggle(rest, setRest, 'A nap or walk')}
            {toggle(people, setPeople, 'See people')}
            {toggle(late, setLate, 'Late nights on the phone')}
            <Body dim>{`Compared with your usual: ${sim.base.sleep !== undefined ? sim.base.sleep.toFixed(1) : '-'} h sleep and your usual mix of days.`}</Body>
          </Card>
          {!sim.alternative.ok ? (
            <Card>
              <Text style={[type.headline, { color: colors.text }]}>Not simulated</Text>
              {sim.alternative.refused.map((r) => (
                <Body key={r} dim>{`• ${r}`}</Body>
              ))}
            </Card>
          ) : (
            <Card>
              <Kind kind="simulation" />
              {sim.alternative.warnings.map((w) => (
                <Body key={w}>{`⚠ ${w}`}</Body>
              ))}
              {SHOWN.map((k) =>
                lab.model.fits[k] ? (
                  <BandChart key={k} title={STATE_LABEL[k]} base={sim.baseline.days.map((d) => d[k])} alt={sim.alternative.days.map((d) => d[k])} paths={sim.alternative.paths.map((p) => p[k])} />
                ) : null,
              )}
              <Body dim>Grey dashed: your usual. Green: this plan, with a few single runs and the band where 80% of runs landed.</Body>
            </Card>
          )}
          <Card>
            <Label>What moves the needle most (after 3 days)</Label>
            {sens.map((s) => (
              <Row key={s.input}>
                <Body>{`${s.input === 'sleep' ? '+1 h sleep' : s.input === 'workload' ? 'one level heavier' : `with ${s.input}`}`}</Body>
                <Text style={[type.caption, { color: colors.textSecondary }]}>{`energy ${s.effect.energy >= 0 ? '+' : ''}${s.effect.energy} · emotion ${s.effect.emotion >= 0 ? '+' : ''}${s.effect.emotion}`}</Text>
              </Row>
            ))}
          </Card>
          <Why
            n={lab.model.n}
            version={lab.model.modelVersion}
            limitations={[...(sim.alternative.assumptions ?? []), 'Inputs outside anything in your journal are refused, not guessed; unusual mixes are flagged.', ...lab.model.limitations]}
          />
        </>
      )}
    </LabScreen>
  );
}
