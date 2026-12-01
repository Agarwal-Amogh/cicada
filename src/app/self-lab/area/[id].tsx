import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { Body, Card, Empty, IntervalBar, Label, LabScreen, Loading, Row, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { label, useSelfLab } from '@/selflab';
import { space, type, useColors } from '@/theme/tokens';

const LINE: Record<string, string> = {
  cognition: 'Focus and motivation, from how your work went.',
  emotion: 'Mood and stress, as you described them.',
  rhythm: 'Energy, sleep and late nights: the body side of your days.',
};

export default function AreaScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lab = useSelfLab();
  const area = lab?.brain.find((b) => b.id === id);
  return (
    <LabScreen label="Self Lab · system" title={`${area?.label ?? 'System'}.`} line={LINE[id ?? '']}>
      {!lab ? (
        <Loading />
      ) : !area ? (
        <Empty title="Not found" text="This system does not exist." />
      ) : (
        <>
          <Card>
            <Row>
              <Label>How often you mention it</Label>
              <StatusPill status={area.status} />
            </Row>
            {Object.entries(area.coverage).map(([v, c]) => (
              <View key={v} style={{ gap: 4 }}>
                <Row>
                  <Body>{label(v)}</Body>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${Math.round((c ?? 0) * 100)}% of days`}</Text>
                </Row>
                <IntervalBar value={c ?? 0} min={0} max={1} color="#9DB0CF" />
              </View>
            ))}
            <Body dim>Days that didn&apos;t mention something are left out, never counted as zero.</Body>
          </Card>
          <Card>
            <Label>What moves it</Label>
            {area.links.length === 0 && <Body dim>No link is clear enough yet.</Body>}
            {area.links.map((l) => (
              <View key={`${l.from}-${l.to}`} style={{ gap: 4 }}>
                <Row>
                  <Body style={{ flex: 1 }}>{`${label(l.from)} → ${l.to}`}</Body>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${l.estimate > 0 ? '+' : ''}${l.estimate}  [${l.low}, ${l.high}]`}</Text>
                </Row>
                <IntervalBar value={l.estimate} low={l.low} high={l.high} min={-1} max={1} />
              </View>
            ))}
            <Why n={lab.model.n} version={lab.model.modelVersion} limitations={['The range is where 80% of 200 refits landed. A link whose range crosses zero is not shown.', ...lab.model.limitations]} />
          </Card>
          <Card>
            <Label>In your words</Label>
            {area.passages.map((p, i) => (
              <PressableScale key={i} onPress={() => p.entryId && router.push({ pathname: '/entry/[id]', params: { id: p.entryId } })} accessibilityRole="button" style={{ gap: 2, paddingVertical: space.xs }}>
                <Text style={[type.entrySmall, { color: colors.text }]}>“{p.quote}”</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>{`${formatDay(p.day)} · ${p.variable} ${p.value > 0 ? '+' : ''}${p.value}`}</Text>
              </PressableScale>
            ))}
          </Card>
        </>
      )}
    </LabScreen>
  );
}
