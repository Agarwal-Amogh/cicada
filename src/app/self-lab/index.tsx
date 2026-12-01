import { type Href, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';

import { Body, Card, Empty, Label, LabScreen, Loading, Row, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { type SelfLab, type Subsystem, useSelfLab } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const AREA: Record<Subsystem['id'], { x: number; y: number; color: string; vars: string[] }> = {
  cognition: { x: 120, y: 88, color: '#9DB0CF', vars: ['focus', 'motivation'] },
  emotion: { x: 222, y: 92, color: '#D9A8A0', vars: ['mood', 'stress'] },
  rhythm: { x: 172, y: 168, color: '#A9BFA6', vars: ['energy', 'sleep', 'lateScreen'] },
};
const areaOf = (v: string) => (Object.keys(AREA) as Subsystem['id'][]).find((k) => AREA[k].vars.includes(v.replace('prev.', '')));

/** Links between areas: supported coefficients from one area's yesterday to another's today. */
function bridges(lab: SelfLab) {
  const w = new Map<string, number>();
  for (const c of lab.model.coefficients) {
    if (!c.supported) continue;
    const a = areaOf(c.predictor);
    const b = areaOf(c.target);
    if (!a || !b || a === b) continue;
    const k = [a, b].sort().join('-');
    w.set(k, (w.get(k) ?? 0) + Math.abs(c.estimate));
  }
  return [...w.entries()].map(([k, v]) => ({ a: k.split('-')[0] as Subsystem['id'], b: k.split('-')[1] as Subsystem['id'], w: v }));
}

function Brain({ lab }: { lab: SelfLab }) {
  const colors = useColors();
  const links = bridges(lab);
  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={340} height={240} viewBox="0 0 340 240">
        <Defs>
          {lab.brain.map((b) => (
            <RadialGradient key={b.id} id={`g-${b.id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={AREA[b.id].color} stopOpacity={0.95} />
              <Stop offset="1" stopColor={AREA[b.id].color} stopOpacity={0.25} />
            </RadialGradient>
          ))}
        </Defs>
        {/* An outline, not anatomy: three functional areas of what you report. */}
        <Path d="M70 140 C40 100 60 40 120 32 C150 10 200 14 222 30 C290 30 310 90 290 130 C300 175 250 210 205 200 C185 222 140 222 125 200 C80 205 55 175 70 140 Z" fill="none" stroke={colors.line} strokeWidth={2} />
        <Path d="M172 30 C160 70 185 110 170 150" fill="none" stroke={colors.line} strokeWidth={1.4} strokeDasharray="3 5" />
        {links.map((l) => (
          <Line key={`${l.a}-${l.b}`} x1={AREA[l.a].x} y1={AREA[l.a].y} x2={AREA[l.b].x} y2={AREA[l.b].y} stroke={colors.text} strokeOpacity={0.35} strokeWidth={1 + l.w * 4} />
        ))}
        {lab.brain.map((b) => {
          const cov = Object.values(b.coverage).reduce((x, y) => x + (y ?? 0), 0) / Math.max(1, Object.keys(b.coverage).length);
          const r = 30 + 16 * cov;
          return (
            <Circle key={b.id} cx={AREA[b.id].x} cy={AREA[b.id].y} r={r} fill={`url(#g-${b.id})`} onPress={() => router.push(`/self-lab/area/${b.id}` as Href)} />
          );
        })}
        {lab.brain.map((b) => (
          <SvgText key={`t-${b.id}`} x={AREA[b.id].x} y={AREA[b.id].y + 5} fontSize={13} fontFamily={fonts.semibold} fill="#1F2744" textAnchor="middle" onPress={() => router.push(`/self-lab/area/${b.id}` as Href)}>
            {b.label}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}

const TOOLS: { href: string; title: string; text: string }[] = [
  { href: '/self-lab/navigator', title: 'Cognitive navigator', text: 'When each kind of work goes best for you' },
  { href: '/self-lab/loops', title: 'Break the loop', text: 'What keeps following what, and one small change' },
  { href: '/self-lab/search', title: 'Mental search', text: '"Days I felt focused without being exhausted"' },
  { href: '/self-lab/simulate', title: 'What if', text: 'Change sleep or workload and run your model forward' },
  { href: '/self-lab/versions', title: 'Time machine', text: 'How your model has changed, and why' },
  { href: '/self-lab/manual', title: 'Personal manual', text: 'What your journal says about how you work' },
  { href: '/self-lab/decide', title: 'Decision lab', text: 'Weigh options on what matters to you' },
  { href: '/self-lab/model', title: 'How it is fitted', text: 'Every number, its range, and how it was tested' },
];

export default function SelfLabHome() {
  const colors = useColors();
  const lab = useSelfLab();
  return (
    <LabScreen label="Self Lab" title="A model of you." line="Fitted from your evening entries, on this phone.">
      {!lab ? (
        <Loading />
      ) : lab.days.length < 7 ? (
        <Empty title="Keep writing" text={`The Self Lab needs about two weeks of entries to fit anything. You have ${lab.days.length} written ${lab.days.length === 1 ? 'day' : 'days'} so far.`} />
      ) : (
        <>
          <Card>
            <Row>
              <Label>Your three systems</Label>
              <StatusPill status={lab.model.status} n={lab.model.n} />
            </Row>
            <Brain lab={lab} />
            <Body dim>Tap an area to see what goes into it. Lines are links the model found between areas; thicker means stronger. Bigger areas are mentioned more often.</Body>
            <Row>
              <Text style={[type.caption, { color: colors.textSecondary }]}>Model {lab.model.modelVersion}</Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>Updated {lab.lastUpdate ? formatDay(lab.lastUpdate) : '-'}</Text>
            </Row>
            <Why n={lab.model.n} version={lab.model.modelVersion} limitations={['The areas are groups of what you write about, not parts of the brain.', ...lab.model.limitations]} />
          </Card>

          <PressableScale onPress={() => router.push('/self-lab/design' as Href)} accessibilityRole="button" style={[styles.hero, { backgroundColor: colors.accent }]}>
            <Text style={[type.label, { color: colors.onAccent, opacity: 0.8 }]}>FLAGSHIP</Text>
            <Text style={[styles.heroTitle, { color: colors.onAccent }]}>Design tomorrow.</Text>
            <Text style={[type.callout, { color: colors.onAccent, opacity: 0.85 }]}>Say what you want from tomorrow. Cicada works backwards from your own patterns to the schedules most likely to get you there.</Text>
          </PressableScale>

          <View style={styles.grid}>
            {TOOLS.map((t) => (
              <PressableScale key={t.href} onPress={() => router.push(t.href as Href)} accessibilityRole="button" style={[styles.tool, { backgroundColor: colors.surface }]}>
                <Text style={[type.headline, { color: colors.text }]}>{t.title}</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>{t.text}</Text>
              </PressableScale>
            ))}
          </View>
          <Text style={[type.caption, { color: colors.textSecondary, textAlign: 'center' }]}>The Self Lab models what you report, not your brain or your health. Patterns are not causes.</Text>
        </>
      )}
    </LabScreen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space.lg, gap: space.xs + 2 },
  heroTitle: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tool: { width: '48.5%', borderRadius: radius.lg, padding: space.md, gap: 4, minHeight: 104 },
});
