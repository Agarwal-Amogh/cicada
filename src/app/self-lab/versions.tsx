import { Text, View } from 'react-native';

import { Body, Card, Empty, Label, LabScreen, Loading, Row } from '@/components/lab/ui';
import { formatDay } from '@/domain/dates';
import { useSelfLab } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

export default function Versions() {
  const colors = useColors();
  const lab = useSelfLab();
  return (
    <LabScreen label="Self Lab · time machine" title="How you've changed." line="The model refitted at earlier points, and what moved between them.">
      {!lab ? (
        <Loading />
      ) : lab.versions.length === 0 ? (
        <Empty title="One version so far" text="Earlier versions appear once there are 30 or more written days to compare." />
      ) : (
        lab.versions.map((v, i) => (
          <Card key={v.modelVersion}>
            <Row>
              <Label>{i === lab.versions.length - 1 ? 'Now' : `Version ${i + 1}`}</Label>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{`${v.days} days · to ${formatDay(v.cutoff)}`}</Text>
            </Row>
            <Text style={[type.caption, { color: colors.textSecondary }]}>{v.modelVersion}</Text>
            {i === 0 && <Body dim>The first model. Later versions are compared with the one before.</Body>}
            {i > 0 && v.changes.length === 0 && <Body dim>Nothing moved much since the last version.</Body>}
            {v.changes.map((c) => (
              <View key={c.link} style={{ gap: 2, paddingVertical: space.xs }}>
                <Text style={[type.callout, { color: colors.text, fontFamily: c.flipped ? fonts.bold : fonts.regular }]}>{c.link}</Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  {`${c.before} → ${c.after}${c.flipped ? ' · changed direction' : ''}`}
                </Text>
              </View>
            ))}
          </Card>
        ))
      )}
      <Body dim>Different, not better or worse: a model of you is supposed to change when you do.</Body>
    </LabScreen>
  );
}
