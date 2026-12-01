import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Body, Card, Label, LabScreen, Loading, Row, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { search, useSelfLab } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

const EXAMPLES = [
  'Days I felt fulfilled and focused without feeling exhausted',
  'When was I calm and energetic',
  'Stressed but still productive',
  'Happy days with friends',
];

export default function MentalSearch() {
  const colors = useColors();
  const lab = useSelfLab();
  const [q, setQ] = useState(EXAMPLES[0]);
  const [asked, setAsked] = useState(EXAMPLES[0]);
  const r = useMemo(() => (lab ? search(lab.days, asked, lab.texts) : null), [lab, asked]);
  const open = (id?: string) => id && router.push({ pathname: '/entry/[id]', params: { id } });
  return (
    <LabScreen label="Self Lab · memory" title="Mental search." line="Ask for a kind of day. Get the days, your words, and what they had in common.">
      <Card>
        <TextInput value={q} onChangeText={setQ} onSubmitEditing={() => setAsked(q)} returnKeyType="search" multiline style={[styles.input, { color: colors.text, borderColor: colors.line }]} />
        <PressableScale onPress={() => setAsked(q)} accessibilityRole="button" style={[styles.go, { backgroundColor: colors.accent }]}>
          <Text style={[type.callout, { color: colors.onAccent, fontFamily: fonts.semibold }]}>Search my days</Text>
        </PressableScale>
        <View style={styles.wrap}>
          {EXAMPLES.slice(1).map((e) => (
            <PressableScale key={e} onPress={() => { setQ(e); setAsked(e); }} accessibilityRole="button" style={[styles.chip, { backgroundColor: colors.elevated }]}>
              <Text style={[type.caption, { color: colors.text }]}>{e}</Text>
            </PressableScale>
          ))}
        </View>
      </Card>
      {!lab || !r ? (
        <Loading />
      ) : (
        <>
          <Card>
            <Label>Understood as</Label>
            {r.conditions.length === 0 ? (
              <Body dim>Nothing I can search for. Try words like focused, calm, exhausted, slept well, gym, friends, busy.</Body>
            ) : (
              <View style={styles.wrap}>
                {r.conditions.map((c) => (
                  <View key={`${c.variable}${c.op}`} style={[styles.chip, { backgroundColor: c.negated ? '#E8D3CC' : '#D3DCCF' }]}>
                    <Text style={[type.caption, { color: '#1F2744', fontFamily: fonts.medium }]}>{`${c.negated ? 'not ' : ''}${c.words} (${c.variable} ${c.op === 'gte' ? '≥' : '≤'} ${c.value})`}</Text>
                  </View>
                ))}
              </View>
            )}
            <Body dim>{`${r.matches.length} matching days · ${r.nearMisses.length} near misses · ${r.unknown} days didn't say enough to tell`}</Body>
          </Card>
          {r.common.length > 0 && (
            <Card>
              <Label>What those days had in common</Label>
              {r.common.map((c) => (
                <Row key={c.label}>
                  <Body>{c.label}</Body>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${c.inMatches} of ${c.matches} vs ${Math.round((c.overall / c.days) * 100)}% usually`}</Text>
                </Row>
              ))}
            </Card>
          )}
          {r.matches.slice(0, 8).map((m) => (
            <PressableScale key={m.day} onPress={() => open(m.entryIds[0])} accessibilityRole="button">
              <Card>
                <Text style={[type.headline, { color: colors.text }]}>{formatDay(m.day)}</Text>
                {m.passages.map((p, i) => (
                  <Text key={i} style={[type.entrySmall, { color: colors.text }]}>“{p.quote}”</Text>
                ))}
              </Card>
            </PressableScale>
          ))}
          {r.nearMisses.length > 0 && (
            <Card>
              <Label>Near misses</Label>
              <Body dim>Days that had the rest but broke a &quot;without&quot;.</Body>
              {r.nearMisses.slice(0, 4).map((m) => (
                <PressableScale key={m.day} onPress={() => open(m.entryIds[0])} accessibilityRole="button" style={{ gap: 2, paddingVertical: space.xs }}>
                  <Text style={[type.callout, { color: colors.text }]}>{formatDay(m.day)}</Text>
                  {m.passages.slice(-1).map((p, i) => (
                    <Text key={i} style={[type.caption, { color: colors.textSecondary }]}>“{p.quote}”</Text>
                  ))}
                </PressableScale>
              ))}
            </Card>
          )}
          <Why n={r.n} version={r.modelVersion} limitations={r.limitations} />
        </>
      )}
    </LabScreen>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: radius.md, padding: space.md, fontFamily: fonts.read, fontSize: 17, minHeight: 64 },
  go: { borderRadius: radius.pill, paddingVertical: space.sm + 2, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
});
