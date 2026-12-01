import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Chain } from '@/insights/explore/chains';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { cap, feelingColor, KIND_COLOR, look, ON_FEELING } from './look';

const kindOf = (id: string) => id.slice(0, id.indexOf(':'));

// A behaviour chain: what kept following what, on consecutive days, drawn as
// steps with arrows, then how often it held. It describes a sequence, not a
// cause; the question at the end invites the user to look, not a verdict.
export function ChainCard({ chain, receipts }: { chain: Chain; receipts?: React.ReactNode }) {
  const colors = useColors();
  const first = chain.labels[0];
  const last = chain.labels[chain.labels.length - 1];
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[type.label, { color: colors.textSecondary }]}>RECURRING PATTERNS</Text>
      <Text style={[look.bigTitle, { color: colors.text }]}>
        The {first}–{last} chain.
      </Text>
      <View style={styles.flow}>
        {chain.steps.map((id, i) => (
          <Fragment key={id}>
            <View
              style={[
                styles.step,
                { backgroundColor: kindOf(id) === 'emotion' ? feelingColor(chain.labels[i]) : KIND_COLOR.trigger },
              ]}>
              <Text style={styles.stepText}>{cap(chain.labels[i])}</Text>
              <Text style={styles.stepDay}>{i === 0 ? 'one day' : i === 1 ? 'the next day' : `${i} days on`}</Text>
            </View>
            {i < chain.steps.length - 1 && <Text style={[styles.arrow, { color: colors.textSecondary }]}>↓</Text>}
          </Fragment>
        ))}
      </View>
      <Text style={[type.entrySmall, { color: colors.text }]}>
        {cap(first)} was followed by {chain.labels.slice(1).join(', then ')} {chain.times} of {chain.of} times.
      </Text>
      <View style={[styles.rule, { backgroundColor: colors.line }]} />
      <Text style={[look.italic, { color: colors.textSecondary }]}>
        What is one small thing you could change on a {first} day, before the rest follows?
      </Text>
      {receipts}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  flow: { alignItems: 'center', gap: 2, marginVertical: space.sm },
  step: { borderRadius: radius.md, paddingVertical: space.sm + 2, paddingHorizontal: space.xl, minWidth: 170, alignItems: 'center' },
  stepText: { color: ON_FEELING, fontFamily: fonts.semibold, fontSize: 15 },
  stepDay: { color: ON_FEELING, opacity: 0.65, fontFamily: fonts.regular, fontSize: 11 },
  arrow: { fontSize: 18, lineHeight: 22 },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: space.xs },
});
