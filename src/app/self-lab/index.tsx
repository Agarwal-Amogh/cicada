import { type Href, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';

import { Body, Card, Empty, Kind, Label, LabScreen, Loading, Row, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { label, type SelfLab, STATE_LABEL, type StateVar, useSelfLab } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const W = 340;
const H = 300;
const REGION = {
  cognition: { x: 105, y: 100, r: 78, color: '#9DB0CF' },
  emotion: { x: 245, y: 100, r: 70, color: '#D9A8A0' },
  rhythm: { x: 175, y: 215, r: 80, color: '#A9BFA6' },
} as const;
const DOT: Record<StateVar, { x: number; y: number }> = {
  cognition: { x: 85, y: 95 },
  motivation: { x: 128, y: 132 },
  emotion: { x: 248, y: 108 },
  energy: { x: 140, y: 225 },
  recovery: { x: 210, y: 235 },
  rhythm: { x: 178, y: 190 },
};
const tone = (v: number | null) => (v === null ? '#8A8478' : v >= 0.5 ? '#5C8666' : v <= -0.5 ? '#B0705F' : '#C9AE86');

/** The functional brain: three regions of what you report, the six states inside, and the links the model found between them. */
function Brain({ lab }: { lab: SelfLab }) {
  const colors = useColors();
  const now = new Map(lab.regions.flatMap((r) => r.now.map((n) => [n.state, n.reported] as const)));
  const links = lab.model.coefficients.filter((c) => c.supported && c.predictor.startsWith('prev.') && c.predictor !== `prev.${c.target}`);
  const open = (from: string, to: string) => router.push({ pathname: '/self-lab/link', params: { from, to } } as never);
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        {(Object.keys(REGION) as (keyof typeof REGION)[]).map((k) => (
          <RadialGradient key={k} id={`g-${k}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={REGION[k].color} stopOpacity={0.55} />
            <Stop offset="1" stopColor={REGION[k].color} stopOpacity={0.12} />
          </RadialGradient>
        ))}
      </Defs>
      {(Object.keys(REGION) as (keyof typeof REGION)[]).map((k) => (
        <Circle key={k} cx={REGION[k].x} cy={REGION[k].y} r={REGION[k].r} fill={`url(#g-${k})`} stroke={REGION[k].color} strokeOpacity={0.5} onPress={() => router.push(`/self-lab/area/${k}` as Href)} />
      ))}
      {(Object.keys(REGION) as (keyof typeof REGION)[]).map((k) => (
        <SvgText key={`l${k}`} x={REGION[k].x} y={REGION[k].y - REGION[k].r + 18} fontSize={13} fontFamily={fonts.semibold} fill={colors.text} textAnchor="middle" onPress={() => router.push(`/self-lab/area/${k}` as Href)}>
          {k[0].toUpperCase() + k.slice(1)}
        </SvgText>
      ))}
      {links.map((c) => {
        const a = DOT[c.predictor.slice(5) as StateVar];
        const b = DOT[c.target];
        const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18;
        const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.18;
        const d = `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`;
        return (
          <Path key={`${c.predictor}-${c.target}`} d={d} stroke={c.estimate > 0 ? '#5C8666' : '#B0705F'} strokeOpacity={0.75} strokeWidth={1.5 + Math.abs(c.estimate) * 7} fill="none" strokeLinecap="round" onPress={() => open(c.predictor, c.target)} />
        );
      })}
      {(Object.keys(DOT) as StateVar[]).map((s) => (
        <Circle key={`d${s}`} cx={DOT[s].x} cy={DOT[s].y} r={9} fill={tone(now.get(s) ?? null)} stroke={colors.surface} strokeWidth={2} onPress={() => router.push(`/self-lab/area/${lab.regions.find((r) => r.states.includes(s))!.id}` as Href)} />
      ))}
      {(Object.keys(DOT) as StateVar[]).map((s) => (
        <SvgText key={`t${s}`} x={DOT[s].x} y={DOT[s].y + 22} fontSize={10} fontFamily={fonts.medium} fill={colors.textSecondary} textAnchor="middle">
          {STATE_LABEL[s]}
        </SvgText>
      ))}
    </Svg>
  );
}

const TOOLS: { href: string; title: string; text: string }[] = [
  { href: '/self-lab/navigator', title: 'Cognitive navigator', text: 'Your daily curves for each kind of work' },
  { href: '/self-lab/loops', title: 'Break the loop', text: 'What keeps following what, and an experiment to try' },
  { href: '/self-lab/universe', title: 'Behavioural universe', text: 'Kinds of day the maths found, and how you move between them' },
  { href: '/self-lab/maths', title: 'The Mathematics of You', text: 'Your equations, hypotheses and how they were tested' },
  { href: '/self-lab/search', title: 'Mental search', text: '"Days I felt focused without being exhausted"' },
  { href: '/self-lab/simulate', title: 'What if', text: 'Run your model forward with different days' },
  { href: '/self-lab/versions', title: 'Time machine', text: 'How your model and life have changed' },
  { href: '/self-lab/connections', title: 'Connections', text: 'The people, activities and states that go together' },
  { href: '/self-lab/manual', title: 'Personal manual', text: 'Plain statements, each tied to your entries' },
  { href: '/self-lab/decide', title: 'Decision lab', text: 'Weigh options on what matters to you' },
];

export default function SelfLabHome() {
  const colors = useColors();
  const lab = useSelfLab();
  const strongest = lab?.model.coefficients.filter((c) => c.supported && c.predictor.startsWith('prev.') && c.predictor !== `prev.${c.target}`).sort((a, b) => Math.abs(b.estimate) - Math.abs(a.estimate)).slice(0, 3) ?? [];
  return (
    <LabScreen label="Self Lab" title="A model of you." line="Fitted from your evening entries, on this phone, and refitted as you write.">
      {!lab ? (
        <Loading />
      ) : lab.days.length < 7 ? (
        <Empty title="Keep writing" text={`The Self Lab needs about two weeks of entries to fit anything. You have ${lab.days.length} written ${lab.days.length === 1 ? 'day' : 'days'} so far.`} />
      ) : (
        <>
          {lab.demo && <Kind kind="demo" />}
          <Card>
            <Row>
              <Label>Your three systems</Label>
              <StatusPill status={lab.model.status} n={lab.model.n} />
            </Row>
            <View style={{ alignItems: 'center' }}>
              <Brain lab={lab} />
            </View>
            <Body dim>Dots are your six states, coloured by your latest entry (green good, clay low, grey unknown). Lines are links the model found from one day to the next; thicker is stronger, green lifts, clay lowers. Tap a region or a line.</Body>
            {strongest.map((c) => (
              <PressableScale key={`${c.predictor}${c.target}`} onPress={() => router.push({ pathname: '/self-lab/link', params: { from: c.predictor, to: c.target } } as never)} accessibilityRole="button">
                <Text style={[type.callout, { color: colors.text, fontFamily: fonts.regular }]}>
                  {`${label(c.predictor)[0].toUpperCase()}${label(c.predictor).slice(1)} ${c.estimate > 0 ? 'lifts' : 'lowers'} today's ${STATE_LABEL[c.target].toLowerCase()} ›`}
                </Text>
              </PressableScale>
            ))}
            <Row>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{lab.version}</Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{`${lab.days.length} days · to ${lab.lastUpdate ? formatDay(lab.lastUpdate) : '-'}`}</Text>
            </Row>
            <Why n={lab.model.n} version={lab.model.modelVersion} limitations={['The regions are groups of what you write about, not parts of the brain. Nothing here measures neural activity.', ...lab.model.limitations]} />
          </Card>

          <PressableScale onPress={() => router.push('/self-lab/design' as Href)} accessibilityRole="button" style={[styles.hero, { backgroundColor: colors.accent }]}>
            <Text style={[type.label, { color: colors.onAccent, opacity: 0.8 }]}>FLAGSHIP · INVERSE MODELLING</Text>
            <Text style={[styles.heroTitle, { color: colors.onAccent }]}>Design tomorrow.</Text>
            <Text style={[type.callout, { color: colors.onAccent, opacity: 0.85 }]}>Say what you want from tomorrow. Cicada works backwards through your rhythms, energy, focus span and recovery to plans that fit you.</Text>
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
