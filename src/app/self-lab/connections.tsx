import { router } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Body, Card, Kind, Label, LabScreen, Loading, Row, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { useCorrections, useSelfLab } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const KIND_LABEL: Record<string, string> = { person: 'People', activity: 'Activities', goal: 'Goals', concern: 'Concerns', state: 'States', kind: 'Kinds of day' };
const pretty = (id: string) => id.slice(id.indexOf(':') + 1);

// The temporal knowledge graph: what goes together, and what tends to come next,
// each link with its evidence. Names can be corrected or ignored; corrections
// flow back into every model.
export default function Connections() {
  const colors = useColors();
  const lab = useSelfLab();
  const { corrections, add, remove } = useCorrections();
  const [focus, setFocus] = useState<string | null>(null);
  const [rename, setRename] = useState('');
  const g = lab?.graph;
  const edges = g ? g.edges.filter((e) => !focus || e.from === focus || e.to === focus).slice(0, 15) : [];
  const node = g?.nodes.find((n) => n.id === focus);
  return (
    <LabScreen label="Self Lab · graph" title="Connections." line="What goes together in your days, and what tends to come next.">
      {!lab || !g ? (
        <Loading />
      ) : (
        <>
          <Card>
            <Row>
              <Label>Things in your journal</Label>
              <StatusPill status={g.status} n={g.n} />
            </Row>
            {Object.entries(KIND_LABEL).map(([k, name]) => {
              const nodes = g.nodes.filter((n) => n.kind === k);
              if (!nodes.length) return null;
              return (
                <View key={k} style={{ gap: 4 }}>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{name}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {nodes.map((n) => (
                      <PressableScale key={n.id} onPress={() => setFocus(focus === n.id ? null : n.id)} accessibilityRole="button" style={{ borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 4, backgroundColor: focus === n.id ? colors.accent : colors.elevated }}>
                        <Text style={[type.caption, { color: focus === n.id ? colors.onAccent : colors.text }]}>{`${n.label} · ${n.days.length}`}</Text>
                      </PressableScale>
                    ))}
                  </View>
                </View>
              );
            })}
          </Card>
          {node && (node.kind === 'goal' || node.kind === 'concern') && (
            <Card>
              <Label>{`Correct "${node.label}"`}</Label>
              <Row>
                <TextInput value={rename} onChangeText={setRename} placeholder="Rename to…" placeholderTextColor={colors.textSecondary} style={{ flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, padding: space.sm, color: colors.text }} />
                <PressableScale onPress={() => rename.trim() && add({ kind: 'rename', from: node.label, to: rename.trim().toLowerCase() })} accessibilityRole="button">
                  <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>Rename</Text>
                </PressableScale>
              </Row>
              <PressableScale onPress={() => add({ kind: 'ignore', name: node.label })} accessibilityRole="button">
                <Text style={[type.callout, { color: colors.danger }]}>Ignore this everywhere</Text>
              </PressableScale>
            </Card>
          )}
          <Card>
            <Label>{focus ? `Links with ${pretty(focus)}` : 'Strongest links'}</Label>
            <Kind kind="observed" />
            {edges.length === 0 && <Body dim>No link with enough evidence yet.</Body>}
            {edges.map((e, i) => (
              <View key={i} style={{ gap: 2, paddingVertical: space.xs }}>
                <Text style={[type.callout, { color: colors.text, fontFamily: fonts.regular }]}>
                  {e.type === 'precedes' ? `${pretty(e.from)} → next day ${pretty(e.to)}` : e.type === 'reported reason' ? `${pretty(e.to)}, because of ${pretty(e.from)} (your words)` : `${pretty(e.from)} + ${pretty(e.to)} on the same day`}
                </Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  {`${e.recurrence} times${e.lift ? ` · ${e.lift}× more than usual` : ''}${e.low !== null ? ` · ${Math.round(e.low * 100)}–${Math.round(e.high! * 100)}% of the time` : ''} · ${e.contradictions.length} times it didn't · last ${formatDay(e.dates[e.dates.length - 1])}`}
                </Text>
                {e.entryIds[0] && (
                  <PressableScale onPress={() => router.push({ pathname: '/entry/[id]', params: { id: e.entryIds[e.entryIds.length - 1] } })} accessibilityRole="button">
                    <Text style={[type.caption, { color: colors.accent }]}>Read an entry ›</Text>
                  </PressableScale>
                )}
              </View>
            ))}
          </Card>
          {corrections.length > 0 && (
            <Card>
              <Label>Your corrections</Label>
              {corrections.map((c, i) => (
                <Row key={i}>
                  <Body>{c.kind === 'rename' ? `"${c.from}" is "${c.to}"` : c.kind === 'ignore' ? `Ignore "${c.name}"` : `Not ${c.variable} in one entry`}</Body>
                  <PressableScale onPress={() => remove(i)} accessibilityRole="button">
                    <Text style={[type.caption, { color: colors.accent }]}>Undo</Text>
                  </PressableScale>
                </Row>
              ))}
              <Body dim>Corrections apply before any counting, so every model is refitted with them.</Body>
            </Card>
          )}
          <Why n={g.n} version={g.modelVersion} limitations={g.limitations} />
        </>
      )}
    </LabScreen>
  );
}
