import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Button, Card, Chips, innerStyles, Learning, MoodDot, Receipt, Row, Say, ShareBar } from '@/components/inner/parts';
import { MindMapView } from '@/components/inner/MindMapView';
import { PressableScale } from '@/components/PressableScale';
import { useData, useDays, useEntries, useHabits } from '@/data/DataProvider';
import { addDays, dayKey, formatDay, monthTitle, shortDate } from '@/domain/dates';
import type { EntryWithTags } from '@/domain/types';
import { repeatingChains } from '@/insights/explore/chains';
import { energyMap } from '@/insights/explore/energyMap';
import { evolution } from '@/insights/explore/evolution';
import { type Experiment, experimentOutcome, type Felt, loadExperiments, reportExperiment, saveExperiment } from '@/insights/explore/experiments';
import { gratitude } from '@/insights/explore/gratitude';
import { intentionVsAction, unfinishedChapters } from '@/insights/explore/intentions';
import { decisions, dreamJournal, letters } from '@/insights/explore/kinds';
import { lifeBalance } from '@/insights/explore/lifeBalance';
import { mindMap } from '@/insights/explore/mindMap';
import { mixedFeelings } from '@/insights/explore/mixedFeelings';
import { emotionalProfile } from '@/insights/explore/profile';
import { recovery } from '@/insights/explore/recovery';
import { relationshipTimeline } from '@/insights/explore/relationships';
import { smallWins } from '@/insights/explore/smallWins';
import { repeatedThemes } from '@/insights/explore/themes';
import { PATTERN_WINDOW_DAYS } from '@/insights/weekNote';
import { weeklyLetter } from '@/insights/weeklyLetter';
import { radius, space, type, useColors } from '@/theme/tokens';

/** Most views look at the last three months; "how you've changed" looks at six. */
const WINDOW_DAYS = 90;
const CHANGE_DAYS = 180;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`;
const FELT: { felt: Felt; label: string }[] = [
  { felt: 'helped', label: 'It helped' },
  { felt: 'no-difference', label: 'No difference' },
  { felt: 'worse', label: 'Made it worse' },
];

// Your inner world: everything Cicada can see across your journal, on one page.
// Each card only speaks once there is enough writing behind it, and its lines
// open the entries they came from. Nothing here is a diagnosis: these are the
// patterns in what you wrote, worked out on this phone.
export default function InnerWorldScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const entries = useEntries();
  const { store, version, changed } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const from = addDays(today, -(WINDOW_DAYS - 1));
  const habits = useHabits(addDays(today, -(CHANGE_DAYS - 1)), today);
  const letterDays = useDays(addDays(today, -(PATTERN_WINDOW_DAYS - 1)), today);
  const [experiments, setExperiments] = useState<Experiment[]>([]);

  useEffect(() => {
    if (!store) return;
    let live = true;
    loadExperiments(store).then((x) => live && setExperiments(x));
    return () => {
      live = false;
    };
  }, [store, version]);

  const v = useMemo(() => {
    if (!entries || !habits) return null;
    return {
      profile: emotionalProfile(entries, from, today, habits),
      map: mindMap(entries, from, today, habits),
      chains: repeatingChains(entries, from, today),
      people: relationshipTimeline(entries, from, today),
      mixed: mixedFeelings(entries, from, today),
      energy: energyMap(entries, from, today, habits),
      recovery: recovery(entries, from, today),
      balance: lifeBalance(entries, from, today),
      themes: repeatedThemes(entries.filter((e) => e.kind !== 'dream'), from, today),
      thanks: gratitude(entries, from, today),
      wins: smallWins(entries, from, today),
      unfinished: unfinishedChapters(entries, from, today),
      said: intentionVsAction(entries, from, today, habits),
      change: evolution(entries, addDays(today, -(CHANGE_DAYS - 1)), today),
      dreams: dreamJournal(entries, addDays(today, -365), today),
      decisions: decisions(entries, today),
      letters: letters(entries, today),
    };
  }, [entries, habits, from, today]);

  const suggestion = useMemo(
    () => (entries && letterDays && habits ? weeklyLetter(entries, letterDays, today, habits).experiment : null),
    [entries, letterDays, habits, today],
  );
  const byId = useMemo(() => new Map((entries ?? []).map((e) => [e.id, e])), [entries]);
  const receipt = (id: string) => {
    const e = byId.get(id);
    return e ? <Receipt key={id} entryId={id} day={e.day} text={e.body} mood={e.tags?.mood ?? null} /> : null;
  };

  const startExperiment = async (text: string) => {
    if (!store) return;
    await saveExperiment(store, { id: Crypto.randomUUID(), text, startDay: today, days: 7, habitId: null, felt: null, note: null });
    changed();
  };
  const report = async (id: string, felt: Felt) => {
    if (!store) return;
    await reportExperiment(store, id, felt);
    changed();
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.sm,
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: space.md + 2,
          gap: space.sm + 2,
        }}>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={[styles.round, { backgroundColor: colors.surface }]}>
          <Icon name="back" color={colors.text} />
        </PressableScale>
        <View style={styles.header}>
          <Text style={[type.largeTitle, { color: colors.text }]} accessibilityRole="header">
            Your inner world
          </Text>
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            What keeps coming up in your journal, and how it connects. From the last three months, worked out on this phone. Patterns,
            never diagnoses.
          </Text>
        </View>

        {!v && <Learning>Reading your journal…</Learning>}
        {v && (
          <>
            {/* Emotional DNA */}
            <Card label="YOUR EMOTIONAL DNA">
              {!v.profile.ready ? (
                <Learning>
                  This fills in after {v.profile.needDays} days of writing. {v.profile.writtenDays} so far.
                </Learning>
              ) : (
                <>
                  <Say>
                    You most often feel{' '}
                    {v.profile.feelings
                      .slice(0, 3)
                      .map((f) => `${f.emotion} (${pct(f.share)} of days)`)
                      .join(', ')}
                    .
                  </Say>
                  {v.profile.lifts.length > 0 && <Row first left="Lifts you" right={v.profile.lifts.map((l) => l.label).join(', ')} dot={2} />}
                  {v.profile.weighs.length > 0 && <Row left="Weighs on you" right={v.profile.weighs.map((l) => l.label).join(', ')} dot={-1} />}
                  {v.profile.energisers.length > 0 && <Row left="Gives you energy" right={v.profile.energisers.join(', ')} />}
                  {v.profile.recoveryDays !== null && (
                    <Row left="A hard spell usually lasts" right={v.profile.recoveryDays <= 1 ? 'about a day' : `about ${v.profile.recoveryDays} days`} />
                  )}
                  {v.profile.mixed && (
                    <Row
                      left="Often mixed"
                      right={`${v.profile.mixed.good} + ${v.profile.mixed.hard}${v.profile.mixed.about ? ` · ${v.profile.mixed.about}` : ''}`}
                    />
                  )}
                  <Say quiet>This is a picture of the writing so far, not a type. It changes as you do.</Say>
                </>
              )}
            </Card>

            {/* Mind map */}
            <Card label="YOUR MIND MAP">
              {v.map.nodes.length < 3 ? (
                <Learning>Once a few people, feelings or situations come up on more than one day, they connect here.</Learning>
              ) : (
                <MindMapView map={v.map} />
              )}
            </Card>

            {/* Loops */}
            {v.chains.length > 0 && (
              <Card label="LOOPS YOU MIGHT NOT NOTICE">
                {v.chains.slice(0, 3).map((c, i) => (
                  <View key={c.steps.join('>')} style={i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingTop: space.sm } : undefined}>
                    <Text style={[type.callout, { color: colors.text }]}>{c.labels.join('  →  ')}</Text>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>
                      Happened {times(c.times)}, out of {c.of} chances.
                    </Text>
                  </View>
                ))}
                {v.chains[0].receipts.slice(0, 2).map(receipt)}
              </Card>
            )}

            {/* People */}
            <Card label="PEOPLE IN YOUR ENTRIES">
              {v.people.length === 0 ? (
                <Learning>People you mention in 3 or more entries get a timeline here.</Learning>
              ) : (
                v.people.slice(0, 5).map((p, i) => (
                  <View key={p.person} style={[styles.person, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
                    <View style={styles.personHead}>
                      <Text style={[type.headline, { color: colors.text, flex: 1 }]}>{p.person}</Text>
                      <Text style={[type.caption, { color: colors.textSecondary }]}>
                        {p.entries} entries
                        {p.trend === 'warmer' ? ' · lighter lately' : p.trend === 'cooler' ? ' · heavier lately' : ''}
                      </Text>
                    </View>
                    <View style={styles.dots}>
                      {p.points.slice(-24).map((pt) => (
                        <MoodDot key={pt.entryId} mood={pt.mood} size={12} />
                      ))}
                    </View>
                    {p.feelings.length > 0 && (
                      <Text style={[type.caption, { color: colors.textSecondary }]}>
                        Often: {p.feelings.map((f) => f.emotion).join(', ')}
                      </Text>
                    )}
                  </View>
                ))
              )}
              {v.people.some((p) => p.trend === 'cooler') && (
                <Say quiet>These lines describe your entries, not the people in them.</Say>
              )}
            </Card>

            {/* Mixed feelings */}
            {v.mixed.recurring.length > 0 && (
              <Card label="MIXED FEELINGS">
                <Say>
                  {v.mixed.mixedEntries} of your {v.mixed.taggedEntries} entries held a good and a hard feeling at once. These keep coming back:
                </Say>
                {v.mixed.recurring.slice(0, 4).map((m, i) => (
                  <Row
                    key={`${m.about?.value}-${m.good}-${m.hard}`}
                    first={i === 0}
                    left={`${m.good} and ${m.hard}${m.about ? `, about ${m.about.value}` : ''}`}
                    right={times(m.entryIds.length)}
                  />
                ))}
              </Card>
            )}

            {/* Energy */}
            {(v.energy.energising.length > 0 || v.energy.draining.length > 0) && (
              <Card label="WHAT GIVES AND TAKES ENERGY">
                {v.energy.energising.slice(0, 3).map((l, i) => (
                  <Row key={l.id} first={i === 0} left={l.label} right={`energised ${l.held} of ${l.days} days`} dot={2} />
                ))}
                {v.energy.draining.slice(0, 3).map((l, i) => (
                  <Row key={l.id} first={i === 0 && v.energy.energising.length === 0} left={l.label} right={`drained ${l.held} of ${l.days} days`} dot={-2} />
                ))}
              </Card>
            )}

            {/* Recovery */}
            {v.recovery.feelings.length > 0 && (
              <Card label="HOW LONG HARD FEELINGS LAST">
                {v.recovery.feelings.slice(0, 4).map((r, i) => (
                  <Row
                    key={r.emotion}
                    first={i === 0}
                    left={r.emotion}
                    right={`usually ${r.typicalDays <= 1 ? 'a day' : `${r.typicalDays} days`} · ${r.spells} times`}
                  />
                ))}
              </Card>
            )}

            {/* Life balance */}
            <Card label="WHERE YOUR ATTENTION GOES">
              {!v.balance ? (
                <Learning>After a week of writing, this shows how your journal divides between study, people, health and everyday life.</Learning>
              ) : (
                <>
                  {v.balance.areas.map((a) => (
                    <ShareBar
                      key={a.area}
                      label={a.area}
                      share={a.share}
                      mood={a.mood}
                      note={`${pct(a.share)} of days${a.mood !== null ? ` · ${a.mood >= 0.5 ? 'mostly good' : a.mood <= -0.5 ? 'mostly hard' : 'mixed'}` : ''}`}
                    />
                  ))}
                  {v.balance.quiet.length > 0 && <Say quiet>Rarely in your journal lately: {v.balance.quiet.join(', ')}.</Say>}
                </>
              )}
            </Card>

            {/* Themes */}
            <Card label="ON YOUR MIND">
              {v.themes.length === 0 ? (
                <Learning>Words and topics that come back on three or more days show up here.</Learning>
              ) : (
                <>
                  <Chips items={v.themes.map((t) => `${t.phrase} · ${t.days}`)} />
                  {v.themes.some((t) => t.recent) && (
                    <Say quiet>
                      Still coming up this week:{' '}
                      {v.themes
                        .filter((t) => t.recent)
                        .slice(0, 3)
                        .map((t) => t.phrase)
                        .join(', ')}
                      .
                    </Say>
                  )}
                </>
              )}
            </Card>

            {/* Gratitude and small wins */}
            {(v.thanks.entries.length > 0 || v.wins.length > 0) && (
              <Card label="GOOD THINGS YOU WROTE DOWN">
                {v.thanks.sources.length > 0 && (
                  <Say>You keep being thankful for {v.thanks.sources.slice(0, 3).map((s) => s.value).join(', ')}.</Say>
                )}
                {v.wins.length > 0 && (
                  <Say>
                    {v.wins.length} small {v.wins.length === 1 ? 'win' : 'wins'} in three months. The latest:
                  </Say>
                )}
                {v.wins.slice(0, 3).map((w) => (
                  <Receipt key={w.entryId} entryId={w.entryId} day={w.day} text={w.excerpt} />
                ))}
              </Card>
            )}

            {/* Experiments */}
            <Card label="SMALL EXPERIMENTS" tint>
              {experiments.length === 0 && !suggestion && <Learning>When the weekly letter suggests something to try, you can run it here for a week.</Learning>}
              {suggestion && !experiments.some((e) => e.text === suggestion && !e.felt) && (
                <>
                  <Say>Try for a week: {suggestion}</Say>
                  <View style={innerStyles.buttons}>
                    <Button label="Start this week" onPress={() => startExperiment(suggestion)} />
                  </View>
                </>
              )}
              {[...experiments].reverse().slice(0, 3).map((x) => (
                <ExperimentRow key={x.id} exp={x} entries={entries ?? []} checks={habits?.checks ?? []} today={today} onReport={report} />
              ))}
            </Card>

            {/* Unfinished chapters */}
            {(v.unfinished.intentions.length > 0 || v.unfinished.lowNotes.length > 0) && (
              <Card label="STILL ON YOUR MIND?">
                <Say quiet>Things you wrote and never came back to. Some may simply not matter now, and that is fine.</Say>
                {v.unfinished.intentions.slice(0, 3).map((i) => (
                  <Receipt key={`${i.entryId}-${i.text}`} entryId={i.entryId} day={i.day} text={`“${i.text}”`} />
                ))}
                {v.unfinished.lowNotes.slice(0, 2).map((l) => (
                  <Row key={l.trigger} left={`Last time you wrote about ${l.trigger}, it was a hard day`} right={shortDate(l.lastDay)} />
                ))}
              </Card>
            )}

            {/* Intention vs action */}
            {(v.said.said.total > 0 || v.said.habits.length > 0) && (
              <Card label="WHAT YOU SAID, WHAT HAPPENED">
                {v.said.said.total > 0 && (
                  <Say>
                    You wrote {v.said.said.total} plans. {v.said.said.done} came back as done, {v.said.said.mentioned} came up again, and{' '}
                    {v.said.said.open} you never mentioned again.
                  </Say>
                )}
                {v.said.habits.map((h) => (
                  <ShareBar key={h.habitId} label={h.name} share={h.rate} note={`${h.doneDays} of ${h.trackedDays} days`} />
                ))}
              </Card>
            )}

            {/* Evolution */}
            <Card label="HOW YOU'VE CHANGED">
              {!v.change.ready ? (
                <Learning>
                  This compares your months once two of them have at least six days of writing ({v.change.monthsWithEnoughWriting} so far).
                </Learning>
              ) : (
                <>
                  <Say>
                    From {monthTitle(`${v.change.first}-01`)} to {monthTitle(`${v.change.latest}-01`)}
                    {v.change.mood
                      ? `, your entries went from ${v.change.mood.before} to ${v.change.mood.after} on average (−2 to +2).`
                      : ', your average mood stayed about the same.'}
                  </Say>
                  {v.change.feelingsGrew.length > 0 && <Row first left="More often" right={v.change.feelingsGrew.slice(0, 3).map((s) => s.value).join(', ')} />}
                  {v.change.feelingsFaded.length > 0 && <Row left="Less often" right={v.change.feelingsFaded.slice(0, 3).map((s) => s.value).join(', ')} />}
                  {v.change.situationsGrew.length > 0 && <Row left="Writing more about" right={v.change.situationsGrew.slice(0, 3).map((s) => s.value).join(', ')} />}
                  {v.change.situationsFaded.length > 0 && <Row left="Writing less about" right={v.change.situationsFaded.slice(0, 3).map((s) => s.value).join(', ')} />}
                  {v.change.newThemes.length > 0 && <Row left="New lately" right={v.change.newThemes.slice(0, 3).join(', ')} />}
                </>
              )}
            </Card>

            {/* Dreams, decisions, letters */}
            <Card label="DREAMS, DECISIONS AND LETTERS">
              <View style={innerStyles.buttons}>
                <Button quiet label="Log a dream" onPress={() => router.push('/compose?kind=dream')} />
                <Button quiet label="Record a decision" onPress={() => router.push('/compose?kind=decision')} />
                <Button quiet label="Letter to future me" onPress={() => router.push('/compose?kind=letter')} />
              </View>
              {v.dreams.dreams > 0 && (
                <Section title={`Dreams · ${v.dreams.dreams}`}>
                  {v.dreams.themes.length > 0 ? (
                    <Chips items={v.dreams.themes.map((t) => `${t.phrase} · ${t.days}`)} />
                  ) : (
                    <Learning>Things that come back in 3 or more dreams show up here. No meanings, only what repeats.</Learning>
                  )}
                  {v.dreams.feelings.length > 0 && (
                    <Say quiet>Dreams often felt: {v.dreams.feelings.slice(0, 3).map((f) => f.emotion).join(', ')}.</Say>
                  )}
                </Section>
              )}
              {v.decisions.length > 0 && (
                <Section title="Decisions">
                  {v.decisions.slice(0, 4).map((d) => (
                    <View key={d.entryId}>
                      <Receipt entryId={d.entryId} day={d.day} text={d.excerpt} />
                      {d.outcomes.map((o) => (
                        <Text key={o.entryId} style={[type.caption, { color: colors.textSecondary, paddingLeft: space.lg }]}>
                          How it turned out ({shortDate(o.day)}): {o.excerpt}
                        </Text>
                      ))}
                      {d.outcomes.length === 0 && (
                        <PressableScale onPress={() => router.push(`/compose?kind=decision&followsUp=${d.entryId}`)} accessibilityRole="button">
                          <Text style={[type.caption, { color: colors.accent, paddingLeft: space.lg }]}>
                            {d.dueForReview ? 'A month on: how did it turn out? ›' : 'Add how it turned out ›'}
                          </Text>
                        </PressableScale>
                      )}
                    </View>
                  ))}
                </Section>
              )}
              {v.letters.length > 0 && (
                <Section title="Letters to future you">
                  {v.letters.map((l) =>
                    l.sealed ? (
                      <Row key={l.entryId} first left={`Written ${formatDay(l.writtenOn)}`} right={`sealed until ${shortDate(l.revealOn)}`} />
                    ) : (
                      <Receipt key={l.entryId} entryId={l.entryId} day={l.writtenOn} text={l.opensToday ? 'Opens today. Tap to read it.' : 'Opened'} />
                    ),
                  )}
                </Section>
              )}
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.section, { borderColor: colors.line }]}>
      <Text style={[type.headline, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

function ExperimentRow({
  exp,
  entries,
  checks,
  today,
  onReport,
}: {
  exp: Experiment;
  entries: EntryWithTags[];
  checks: { habitId: string; day: string }[];
  today: string;
  onReport: (id: string, felt: Felt) => void;
}) {
  const colors = useColors();
  const o = experimentOutcome(entries, exp, today, checks);
  const verdict =
    o.verdict === 'too little writing'
      ? 'Not enough writing yet to compare.'
      : o.verdict === 'no clear change'
        ? 'No clear change in your entries.'
        : `Your entries were ${o.verdict === 'better' ? 'brighter' : 'heavier'} than the ${o.during.writtenDays === 1 ? 'day' : 'days'} before (${o.before.mood} → ${o.during.mood}).`;
  return (
    <View style={[styles.section, { borderColor: colors.line }]}>
      <Text style={[type.callout, { color: colors.text }]}>{exp.text}</Text>
      <Text style={[type.caption, { color: colors.textSecondary }]}>
        {o.status === 'running' ? `Running since ${shortDate(exp.startDay)}` : `Ran ${shortDate(exp.startDay)} – ${shortDate(o.during.to)}`} · {verdict}
      </Text>
      {o.status === 'finished' && !exp.felt && (
        <View style={innerStyles.buttons}>
          {FELT.map((f) => (
            <Button key={f.felt} quiet label={f.label} onPress={() => onReport(exp.id, f.felt)} />
          ))}
        </View>
      )}
      {exp.felt && (
        <Text style={[type.caption, { color: colors.accent }]}>You said: {FELT.find((f) => f.felt === exp.felt)?.label.toLowerCase()}.</Text>
      )}
      <Text style={[type.caption, { color: colors.textSecondary }]}>A week is a small sample. Treat this as a hint.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  header: { gap: space.xs, paddingHorizontal: space.xs, paddingBottom: space.sm },
  person: { gap: space.xs + 2, paddingVertical: space.sm },
  personHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  section: { gap: space.xs + 2, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, marginTop: space.xs },
});
