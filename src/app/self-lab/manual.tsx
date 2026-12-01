import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Body, Card, Empty, Label, LabScreen, Loading, Row, StatusPill } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { useData } from '@/data/DataProvider';
import { useSelfLab } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

const HIDDEN = 'selflab.manual.hidden';

export default function Manual() {
  const colors = useColors();
  const lab = useSelfLab();
  const { store } = useData();
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    if (!store) return;
    let live = true;
    store.getMeta(HIDDEN).then((v) => {
      if (!live || !v) return;
      try {
        const ids: unknown = JSON.parse(v);
        if (Array.isArray(ids)) setHidden(ids.filter((x): x is string => typeof x === 'string'));
      } catch {
        // A damaged setting just means nothing is hidden.
      }
    });
    return () => {
      live = false;
    };
  }, [store]);
  const hide = (id: string) => {
    const next = [...hidden, id];
    setHidden(next);
    store?.setMeta(HIDDEN, JSON.stringify(next));
  };
  const shown = lab?.manual.filter((m) => !hidden.includes(m.id)) ?? [];
  return (
    <LabScreen label="Self Lab · manual" title="Your manual." line="What your journal says about how you work. Each line links to the entries behind it.">
      {!lab ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty title="Nothing to say yet" text="Statements appear here once a pattern holds clearly enough." />
      ) : (
        shown.map((m) => (
          <Card key={m.id}>
            <Row>
              <Label>{m.source}</Label>
              <StatusPill status={m.status} />
            </Row>
            <Text style={[type.entry, { color: colors.text }]}>{m.text}</Text>
            <Row style={{ flexWrap: 'wrap', justifyContent: 'flex-start', gap: space.sm }}>
              {m.evidence.slice(0, 4).map((id, i) => (
                <PressableScale key={id} onPress={() => router.push({ pathname: '/entry/[id]', params: { id } })} accessibilityRole="button">
                  <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>{`Entry ${i + 1}`}</Text>
                </PressableScale>
              ))}
            </Row>
            <View style={{ alignItems: 'flex-end' }}>
              <PressableScale onPress={() => hide(m.id)} accessibilityRole="button">
                <Text style={[type.caption, { color: colors.textSecondary }]}>Doesn&apos;t sound like me</Text>
              </PressableScale>
            </View>
          </Card>
        ))
      )}
      {hidden.length > 0 && (
        <PressableScale onPress={() => { setHidden([]); store?.setMeta(HIDDEN, '[]'); }} accessibilityRole="button">
          <Body dim>{`${hidden.length} hidden · show again`}</Body>
        </PressableScale>
      )}
    </LabScreen>
  );
}
