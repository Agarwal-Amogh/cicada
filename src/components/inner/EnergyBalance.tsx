import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import type { EnergyLink, EnergyMap } from '@/insights/explore/energyMap';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { GOOD, HARD, look } from './look';

const ROWS = 3;

// Your energy balance: what drains you on the left, what energises you on the
// right, one bar each, longer for a link that held on more days. Tap a bar to
// see the entries behind it.
export function EnergyBalance({ energy, receipt }: { energy: EnergyMap; receipt: (entryId: string) => ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState<string | null>(null);
  const rows: { link: EnergyLink; side: 'left' | 'right' }[] = [
    ...energy.energising.slice(0, ROWS).map((link) => ({ link, side: 'right' as const })),
    ...energy.draining.slice(0, ROWS).map((link) => ({ link, side: 'left' as const })),
  ];
  const maxDays = Math.max(1, ...rows.map((r) => r.link.days));

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[look.bigTitle, { color: colors.text }]}>Your energy balance.</Text>
      <View style={styles.sides}>
        <Text style={[type.callout, { color: HARD, fontFamily: fonts.regular }]}>Draining</Text>
        <Text style={[type.callout, { color: GOOD, fontFamily: fonts.regular }]}>Energising</Text>
      </View>
      <View>
        <View style={[styles.axis, { backgroundColor: colors.line }]} />
        {rows.map(({ link, side }) => {
          const share = (link.held / link.days) * (0.45 + (0.55 * link.days) / maxDays);
          return (
            <PressableScale
              key={link.id}
              onPress={() => setOpen(open === link.id ? null : link.id)}
              accessibilityRole="button"
              accessibilityLabel={`${link.label}: ${side === 'right' ? 'energised' : 'drained'} ${link.held} of ${link.days} days`}
              style={styles.row}>
              <Text style={[type.callout, { color: colors.text, textAlign: 'center' }]}>{link.label}</Text>
              <View style={styles.barLine}>
                <View style={styles.half}>
                  {side === 'left' && (
                    <>
                      <Text style={[type.caption, { color: colors.textSecondary }]}>
                        {link.held}/{link.days}
                      </Text>
                      <View style={[styles.bar, { width: `${Math.round(share * 80)}%`, backgroundColor: HARD, opacity: 0.6 }]} />
                    </>
                  )}
                </View>
                <View style={[styles.half, styles.right]}>
                  {side === 'right' && (
                    <>
                      <View style={[styles.bar, { width: `${Math.round(share * 80)}%`, backgroundColor: GOOD, opacity: 0.7 }]} />
                      <Text style={[type.caption, { color: colors.textSecondary }]}>
                        {link.held}/{link.days}
                      </Text>
                    </>
                  )}
                </View>
              </View>
              {open === link.id && <View style={styles.receipts}>{link.entryIds.slice(0, 2).map(receipt)}</View>}
            </PressableScale>
          );
        })}
      </View>
      <Text style={[type.caption, { color: colors.textSecondary }]}>
        From days you wrote, and how much energy those entries carried. Tap a bar to see the days.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  sides: { flexDirection: 'row', justifyContent: 'space-around' },
  axis: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1 },
  row: { paddingVertical: space.xs + 2, gap: 4 },
  barLine: { flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: space.xs + 2 },
  right: { justifyContent: 'flex-start' },
  bar: { height: 14, borderRadius: 4 },
  receipts: { paddingTop: space.xs },
});
