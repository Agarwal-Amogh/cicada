import * as Crypto from 'expo-crypto';
import { StyleSheet, Text, View } from 'react-native';

import { addDays, shortDate } from '@/domain/dates';
import type { DaySignals, EntryWithTags, HabitCheck } from '@/domain/types';
import { type Experiment, experimentOutcome, type Felt, reportExperiment, saveExperiment } from '@/insights/explore/experiments';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { look } from './look';
import { Button, innerStyles } from './parts';

const DAYS = 7;
const FELT: { felt: Felt; label: string }[] = [
  { felt: 'helped', label: 'It helped' },
  { felt: 'no-difference', label: 'No difference' },
  { felt: 'worse', label: 'Made it worse' },
];

type Store = Parameters<typeof saveExperiment>[0];

function avgSleep(signals: DaySignals[], from: string, to: string): number | null {
  const s = signals.filter((d) => d.day >= from && d.day <= to && d.sleepMinutes !== null).map((d) => d.sleepMinutes!);
  return s.length >= 2 ? s.reduce((a, b) => a + b, 0) / s.length : null;
}
const hm = (min: number | null) => (min === null ? '—' : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`);
const num = (x: number | null) => (x === null ? '—' : x > 0 ? `+${x}` : `${x}`);

// Your personal laboratory: one small change for a week, then an honest
// before-and-after from your own entries and sleep. A week is a small sample,
// and the card says so.
export function ExperimentLab({
  experiments,
  suggestion,
  entries,
  checks,
  signals,
  today,
  store,
  onChanged,
}: {
  experiments: Experiment[];
  suggestion: string | null;
  entries: EntryWithTags[];
  checks: HabitCheck[];
  signals: DaySignals[];
  today: string;
  store: Store | null;
  onChanged: () => void;
}) {
  const colors = useColors();
  const current = [...experiments].reverse().find((x) => !x.felt) ?? null;
  const past = [...experiments].reverse().filter((x) => x.felt).slice(0, 3);

  const start = async (text: string) => {
    if (!store) return;
    await saveExperiment(store, { id: Crypto.randomUUID(), text, startDay: today, days: DAYS, habitId: null, felt: null, note: null });
    onChanged();
  };
  const report = async (id: string, felt: Felt) => {
    if (!store) return;
    await reportExperiment(store, id, felt);
    onChanged();
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[type.label, { color: colors.textSecondary }]}>YOUR PERSONAL EXPERIMENT</Text>
      {!current && !suggestion && (
        <>
          <Text style={[look.bigTitle, { color: colors.text }]}>Nothing to try yet.</Text>
          <Text style={[look.italic, { color: colors.textSecondary }]}>
            When the weekly letter finds something worth testing, you can run it here for a week.
          </Text>
        </>
      )}
      {!current && suggestion && (
        <>
          <Text style={[look.bigTitle, { color: colors.text }]}>A week to try.</Text>
          <Text style={[type.entrySmall, { color: colors.text }]}>{suggestion}</Text>
          <View style={innerStyles.buttons}>
            <Button label="Start this week" onPress={() => start(suggestion)} />
          </View>
        </>
      )}
      {current && <Running exp={current} entries={entries} checks={checks} signals={signals} today={today} onReport={report} />}
      {past.length > 0 && (
        <View style={[styles.past, { borderColor: colors.line }]}>
          <Text style={[type.label, { color: colors.textSecondary }]}>EARLIER EXPERIMENTS</Text>
          {past.map((x) => (
            <Text key={x.id} style={[type.caption, { color: colors.text }]}>
              {shortDate(x.startDay)} · {x.text} — you said {FELT.find((f) => f.felt === x.felt)?.label.toLowerCase()}.
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function Running({
  exp,
  entries,
  checks,
  signals,
  today,
  onReport,
}: {
  exp: Experiment;
  entries: EntryWithTags[];
  checks: HabitCheck[];
  signals: DaySignals[];
  today: string;
  onReport: (id: string, felt: Felt) => void;
}) {
  const colors = useColors();
  const o = experimentOutcome(entries, exp, today, checks);
  const elapsed = Math.min(exp.days, Math.round((Date.parse(o.during.to) - Date.parse(exp.startDay)) / 86_400_000) + 1);
  const sleepBefore = avgSleep(signals, o.before.from, o.before.to);
  const sleepDuring = avgSleep(signals, o.during.from, o.during.to);
  const tiles = [
    { icon: '☾', label: 'Sleep', before: hm(sleepBefore), now: hm(sleepDuring) },
    { icon: '☺', label: 'Mood', before: num(o.before.mood), now: num(o.during.mood) },
    { icon: 'ϟ', label: 'Energy', before: num(o.before.energy), now: num(o.during.energy) },
  ];
  const verdict =
    o.verdict === 'too little writing'
      ? 'Keep writing: Cicada needs three days on each side to compare.'
      : o.verdict === 'no clear change'
        ? 'No clear change in your entries so far.'
        : `Your entries were ${o.verdict === 'better' ? 'brighter' : 'heavier'} than in the days before.`;
  return (
    <>
      <Text style={[look.bigTitle, { color: colors.text }]}>{o.status === 'running' ? 'In progress.' : 'Finished.'}</Text>
      <Text style={[type.entrySmall, { color: colors.text }]}>{exp.text}</Text>
      <View style={styles.dots}>
        {[...Array(exp.days)].map((_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i < elapsed ? colors.accent : colors.elevated }]} />
        ))}
      </View>
      <Text style={[type.caption, { color: colors.textSecondary }]}>
        Day {elapsed} of {exp.days} · started {shortDate(exp.startDay)} · ends {shortDate(addDays(exp.startDay, exp.days - 1))} · {o.during.writtenDays}{' '}
        {o.during.writtenDays === 1 ? 'day' : 'days'} written
      </Text>
      <View style={[styles.rule, { backgroundColor: colors.line }]} />
      <Text style={[type.headline, { color: colors.text }]}>What we&apos;re watching</Text>
      <View style={styles.tiles}>
        {tiles.map((t) => (
          <View key={t.label} style={[styles.tile, { backgroundColor: colors.page }]}>
            <Text style={[styles.icon, { color: colors.text }]}>{t.icon}</Text>
            <Text style={[type.caption, { color: colors.text }]}>{t.label}</Text>
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {t.before} → {t.now}
            </Text>
          </View>
        ))}
      </View>
      <Text style={[type.entrySmall, { color: colors.text }]}>{verdict}</Text>
      {o.status === 'finished' && (
        <>
          <Text style={[type.callout, { color: colors.text }]}>How did it feel to you?</Text>
          <View style={innerStyles.buttons}>
            {FELT.map((f) => (
              <Button key={f.felt} quiet label={f.label} onPress={() => onReport(exp.id, f.felt)} />
            ))}
          </View>
        </>
      )}
      <Text style={[look.italic, { color: colors.textSecondary }]}>
        Before: the {exp.days} days before you started. A week is a small sample, so treat this as a hint.
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  dots: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  dot: { width: 22, height: 22, borderRadius: 11 },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: space.xs },
  tiles: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, borderRadius: radius.md, alignItems: 'center', paddingVertical: space.md, gap: 2 },
  icon: { fontFamily: fonts.regular, fontSize: 18 },
  past: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, gap: space.xs, marginTop: space.xs },
});
