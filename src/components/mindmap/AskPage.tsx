import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { formatDay } from '@/domain/dates';
import { askDays } from '@/mindMap/mindMap';
import { ASK_IDEAS } from '@/mindMap/sample';
import type { DaysAnswer } from '@/mindMap/types';
import { ratio } from '@/mindMap/words';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { Button, CardTitle, Chip, Label, MCard, MindPage, mindStyles, Note, Said, ShareRow, Steps } from './parts';

// Ask your days (Board 7, round 4): ask for a kind of day; get how it was
// read, how many days matched, what they shared, and the days in your words.
export function AskPage() {
  const colors = useColors();
  const [query, setQuery] = useState(ASK_IDEAS[0]);
  const [asked, setAsked] = useState<{ q: string; a: DaysAnswer } | null>(null);

  const search = async (q: string) => {
    const text = q.trim();
    if (!text) return;
    setQuery(text);
    setAsked({ q: text, a: await askDays(text) });
  };

  return (
    <MindPage title="Ask your days." blurb="Ask for a kind of day. Get the days, your words, and what they had in common.">
      <Steps>
        <MCard>
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => search(query)}
            returnKeyType="search"
            placeholder="Days I felt focused without being exhausted"
            placeholderTextColor={colors.textSecondary}
            multiline
            blurOnSubmit
            style={[styles.field, { backgroundColor: colors.background, color: colors.text }]}
            accessibilityLabel="What kind of day"
          />
          <Button label="Search my days" onPress={() => search(query)} />
          <View style={mindStyles.wrap}>
            {ASK_IDEAS.filter((i) => i !== query).map((i) => (
              <Chip key={i} label={i} onPress={() => search(i)} />
            ))}
          </View>
        </MCard>
      </Steps>
      {asked && <Answer key={asked.q} a={asked.a} />}
    </MindPage>
  );
}

function Answer({ a }: { a: DaysAnswer }) {
  const colors = useColors();
  return (
    <Steps from={1}>
      <MCard>
        <Label>UNDERSTOOD AS</Label>
        <View style={mindStyles.wrap}>
          {a.understood.map((u) => (
            <Chip key={u} label={u} />
          ))}
        </View>
        <View style={styles.count}>
          <Text style={[styles.big, { color: colors.text }]}>{a.matches}</Text>
          <Text style={[type.caption, { color: colors.textSecondary, flex: 1 }]}>
            {a.matches === 1 ? 'matching day' : 'matching days'}
            {a.unclear > 0 ? `\n${a.unclear} more didn’t say enough to tell` : ''}
          </Text>
        </View>
      </MCard>
      {a.shared.length > 0 && (
        <MCard>
          <CardTitle>What those days shared.</CardTitle>
          {a.shared.map((s, i) => (
            <View key={s.label} style={styles.pair}>
              <ShareRow
                label={s.label}
                share={s.these / s.of}
                note={`${s.these === s.of ? `all ${s.of}` : `${s.these} of ${s.of}`} days · usually ${ratio(s.usually)}`}
                index={i * 2}
              />
              <ShareRow label="" share={s.usually} note="" index={i * 2 + 1} quiet />
            </View>
          ))}
          <View style={mindStyles.row}>
            <View style={[styles.key, { backgroundColor: colors.accent }]} />
            <Note>these days</Note>
            <View style={[styles.key, { backgroundColor: colors.textSecondary, opacity: 0.45, marginLeft: space.sm }]} />
            <Note>usually</Note>
          </View>
        </MCard>
      )}
      {a.days.map((d) => (
        <MCard key={d.day} style={styles.day}>
          <Text style={[type.callout, { color: colors.text, fontFamily: fonts.bold }]}>{formatDay(d.day)}</Text>
          {d.lines.map((l, i) => (
            <Said key={i}>“{l}”</Said>
          ))}
        </MCard>
      ))}
    </Steps>
  );
}

const styles = StyleSheet.create({
  field: { borderRadius: radius.sm + 2, paddingHorizontal: space.md, paddingVertical: space.sm + 2, fontFamily: fonts.read, fontSize: 17, lineHeight: 23, minHeight: 48 },
  count: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  big: { fontFamily: fonts.display, fontSize: 44, lineHeight: 48 },
  pair: { gap: 2 },
  key: { width: 10, height: 10, borderRadius: 3 },
  day: { gap: space.xs },
});
