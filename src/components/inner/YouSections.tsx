import { type Href, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { formatDay, shortDate } from '@/domain/dates';
import { letGo, letGoId } from '@/insights/explore/letGo';
import { plansSentence } from '@/insights/explore/plansSentence';
import { fonts, space, type, useColors } from '@/theme/tokens';

import { BloomThread } from './BloomThread';
import { ChainCard } from './ChainCard';
import { EnergyBalance } from './EnergyBalance';
import { ExperimentLab } from './ExperimentLab';
import { cap } from './look';
import { Button, Card, Chips, innerStyles, Learning, Receipt, Row, Say, ShareBar } from './parts';
import { PersonCard } from './PersonCard';
import { ThenAndNowCard } from './ThenAndNowCard';
import type { InnerWorld } from './useInnerWorld';
import { WorldMap } from './WorldMap';

const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`;

function useReceipt(w: InnerWorld) {
  const byId = new Map((w.entries ?? []).map((e) => [e.id, e]));
  return function receipt(id: string) {
    const e = byId.get(id);
    return e ? <Receipt key={id} entryId={id} day={e.day} text={e.body} mood={e.tags?.mood ?? null} /> : null;
  };
}

/** Patterns: behaviour chains, energy, mixed feelings, how long hard feelings last, what is on your mind. */
export function PatternsSection({ w }: { w: InnerWorld }) {
  const colors = useColors();
  const receipt = useReceipt(w);
  const v = w.v!;
  return (
    <>
      {v.chains.length === 0 ? (
        <Card label="RECURRING PATTERNS">
          <Learning>When the same few things keep following each other across days, the chain shows up here.</Learning>
        </Card>
      ) : (
        v.chains.slice(0, 2).map((c) => <ChainCard key={c.steps.join('>')} chain={c} receipts={c.receipts.slice(0, 1).map(receipt)} />)
      )}
      {(v.energy.energising.length > 0 || v.energy.draining.length > 0) && <EnergyBalance energy={v.energy} receipt={receipt} />}
      {v.mixed.recurring.length > 0 && (
        <Card label="MIXED FEELINGS">
          <Say>
            {v.mixed.mixedEntries} of your {v.mixed.taggedEntries} entries held a good and a hard feeling at once. These keep coming back:
          </Say>
          {v.mixed.recurring.slice(0, 4).map((m, i) => (
            <Row key={`${m.about?.value}-${m.good}-${m.hard}`} first={i === 0} left={`${cap(m.good)} and ${m.hard}${m.about ? `, about ${m.about.value}` : ''}`} right={times(m.entryIds.length)} />
          ))}
        </Card>
      )}
      {v.recovery.feelings.length > 0 && (
        <Card label="HOW LONG HARD FEELINGS LAST">
          {v.recovery.feelings.slice(0, 4).map((r, i) => (
            <Row key={r.emotion} first={i === 0} left={cap(r.emotion)} right={`usually ${r.typicalDays <= 1 ? 'a day' : `${r.typicalDays} days`} · ${times(r.spells)}`} />
          ))}
          <Say quiet>Counted from the first day you wrote it to the next day you wrote without it. Stretches you never wrote about are left out.</Say>
        </Card>
      )}
      <Card label="ON YOUR MIND">
        {v.themes.length === 0 ? (
          <Learning>Topics that come back on three or more days show up here.</Learning>
        ) : (
          <>
            <Chips items={v.themes.map((t) => `${t.phrase} · ${t.days}`)} />
            {v.themes.some((t) => t.recent) && (
              <Say quiet>
                Still coming up this week: {v.themes.filter((t) => t.recent).slice(0, 3).map((t) => t.phrase).join(', ')}.
              </Say>
            )}
          </>
        )}
      </Card>
      <Card label="WHERE YOUR ATTENTION GOES">
        {!v.balance ? (
          <Learning>After a week of writing, this shows how your journal divides between study, people, health and everyday life.</Learning>
        ) : (
          <>
            {v.balance.areas.map((a) => (
              <ShareBar
                key={a.area}
                label={cap(a.area)}
                share={a.share}
                mood={a.mood}
                note={`${Math.round(a.share * 100)}% of days${a.mood !== null ? ` · ${a.mood >= 0.5 ? 'mostly good' : a.mood <= -0.5 ? 'mostly hard' : 'mixed'}` : ''}`}
              />
            ))}
            {v.balance.quiet.length > 0 && <Say quiet>Rarely in your journal lately: {v.balance.quiet.join(', ')}.</Say>}
          </>
        )}
      </Card>
      <PressableScale onPress={() => router.push('/patterns' as Href)} accessibilityRole="button" style={styles.link}>
        <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>Sleep, steps and screen-time patterns ›</Text>
      </PressableScale>
    </>
  );
}

/** People: your world map, a card per person, and who you are thankful for. */
export function PeopleSection({ w }: { w: InnerWorld }) {
  const v = w.v!;
  return (
    <>
      {v.bloom ? (
        <BloomThread data={v.bloom} />
      ) : (
        <Card label="PEOPLE IN YOUR STORY">
          <Learning>When you write about someone, they appear here as a flower, with a thread through the days you wrote about them.</Learning>
        </Card>
      )}
      {v.map.nodes.length < 3 ? (
        <Card label="YOUR WORLD">
          <Learning>Once a few people, feelings or situations come up on more than one day, your world takes shape here.</Learning>
        </Card>
      ) : (
        <WorldMap map={v.map} />
      )}
      {v.people.length === 0 ? (
        <Card label="PEOPLE IN YOUR WORLD">
          <Learning>Anyone you mention in three or more entries gets a timeline here.</Learning>
        </Card>
      ) : (
        v.people.slice(0, 6).map((p) => <PersonCard key={p.person} person={p} />)
      )}
      {v.thanks.sources.length > 0 && (
        <Card label="GRATITUDE">
          <Say>You keep being thankful for {v.thanks.sources.slice(0, 3).map((s) => s.value).join(', ')}.</Say>
          {v.thanks.entries.slice(0, 2).map((g) => (
            <Receipt key={g.entryId} entryId={g.entryId} day={g.day} text={g.excerpt} />
          ))}
        </Card>
      )}
    </>
  );
}

/** Growth: then and now, your experiment, what is still on your mind, what you said vs did, wins, and the other kinds of writing. */
export function GrowthSection({ w }: { w: InnerWorld }) {
  const colors = useColors();
  const v = w.v!;
  const intentions = v.unfinished.intentions.filter((i) => !w.letGone.has(letGoId('intention', i.entryId, i.text)));
  const worries = v.unfinished.lowNotes.filter((l) => !w.letGone.has(letGoId('worry', l.trigger)));
  const release = async (id: string) => {
    if (!w.store) return;
    await letGo(w.store, id);
    w.changed();
  };
  return (
    <>
      <ThenAndNowCard data={v.change} />
      <ExperimentLab
        experiments={w.experiments}
        suggestion={v.suggestion}
        entries={w.entries ?? []}
        checks={w.habits?.checks ?? []}
        signals={w.signals ?? []}
        today={w.today}
        store={w.store}
        onChanged={w.changed}
      />
      {(intentions.length > 0 || worries.length > 0) && (
        <Card label="STILL ON YOUR MIND?">
          <Say quiet>Things you wrote and never came back to. Some may simply not matter now, and that is fine.</Say>
          {intentions.slice(0, 3).map((i) => (
            <View key={`${i.entryId}-${i.text}`}>
              <Receipt entryId={i.entryId} day={i.day} text={`“${i.text}”`} />
              <View style={innerStyles.buttons}>
                <Button quiet label="Write about it" onPress={() => router.push('/write')} />
                <Button quiet label="Let it go" onPress={() => release(letGoId('intention', i.entryId, i.text))} />
              </View>
            </View>
          ))}
          {worries.slice(0, 2).map((l) => (
            <View key={l.trigger}>
              <Row left={`Last time you wrote about ${l.trigger}, it was a hard day`} right={shortDate(l.lastDay)} />
              <View style={innerStyles.buttons}>
                <Button quiet label="Write about it" onPress={() => router.push('/write')} />
                <Button quiet label="Let it go" onPress={() => release(letGoId('worry', l.trigger))} />
              </View>
            </View>
          ))}
        </Card>
      )}
      {(v.said.said.total > 0 || v.said.habits.length > 0) && (
        <Card label="WHAT YOU SAID, WHAT HAPPENED">
          {v.said.said.total > 0 && (
            <Say>
              {plansSentence(v.said.said)}
            </Say>
          )}
          {v.said.habits.map((h) => (
            <ShareBar key={h.habitId} label={h.name} share={h.rate} note={`${h.doneDays} of ${h.trackedDays} days ticked`} />
          ))}
        </Card>
      )}
      {v.wins.length > 0 && (
        <Card label="SMALL WINS">
          <Say>
            {v.wins.length} {v.wins.length === 1 ? 'moment' : 'moments'} of pride, relief or confidence in three months. The latest:
          </Say>
          {v.wins.slice(0, 3).map((x) => (
            <Receipt key={x.entryId} entryId={x.entryId} day={x.day} text={x.excerpt} />
          ))}
        </Card>
      )}
      <Card label="DREAMS, DECISIONS AND LETTERS">
        <View style={innerStyles.buttons}>
          <Button quiet label="Log a dream" onPress={() => router.push('/compose?kind=dream')} />
          <Button quiet label="Record a decision" onPress={() => router.push('/compose?kind=decision')} />
          <Button quiet label="Letter to future me" onPress={() => router.push('/compose?kind=letter')} />
        </View>
        {v.dreams.dreams > 0 && (
          <View style={[styles.section, { borderColor: colors.line }]}>
            <Text style={[type.headline, { color: colors.text }]}>Dreams · {v.dreams.dreams}</Text>
            {v.dreams.themes.length > 0 ? (
              <Chips items={v.dreams.themes.map((t) => `${t.phrase} · ${t.days}`)} />
            ) : (
              <Learning>Things that come back in three or more dreams show up here. No meanings, only what repeats.</Learning>
            )}
          </View>
        )}
        {v.decisions.length > 0 && (
          <View style={[styles.section, { borderColor: colors.line }]}>
            <Text style={[type.headline, { color: colors.text }]}>Decisions</Text>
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
          </View>
        )}
        {v.letters.length > 0 && (
          <View style={[styles.section, { borderColor: colors.line }]}>
            <Text style={[type.headline, { color: colors.text }]}>Letters to future you</Text>
            {v.letters.map((l) =>
              l.sealed ? (
                <Row key={l.entryId} first left={`Written ${formatDay(l.writtenOn)}`} right={`sealed until ${shortDate(l.revealOn)}`} />
              ) : (
                <Receipt key={l.entryId} entryId={l.entryId} day={l.writtenOn} text={l.opensToday ? 'Opens today. Tap to read it.' : 'Opened'} />
              ),
            )}
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  link: { alignItems: 'center', paddingVertical: space.md },
  section: { gap: space.xs + 2, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, marginTop: space.xs },
});
