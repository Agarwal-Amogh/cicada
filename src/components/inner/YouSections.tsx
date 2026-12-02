import { type Href, router } from 'expo-router';
import { Text } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { Stagger } from '@/components/reveal/Reveal';
import { fonts, type, useColors } from '@/theme/tokens';

import { BloomThread } from './BloomThread';
import { EnergyBalance } from './EnergyBalance';
import { ExperimentLab } from './ExperimentLab';
import { Card, Chips, Learning, Receipt, Say } from './parts';
import { PersonCard } from './PersonCard';
import { ThenAndNowCard } from './ThenAndNowCard';
import type { InnerWorld } from './useInnerWorld';

function useReceipt(w: InnerWorld) {
  const byId = new Map((w.entries ?? []).map((e) => [e.id, e]));
  return function receipt(id: string) {
    const e = byId.get(id);
    return e ? <Receipt key={id} entryId={id} day={e.day} text={e.body} mood={e.tags?.mood ?? null} /> : null;
  };
}

/** Patterns: what gives and drains energy, what is on your mind, and the body graphs. (Cut to keep You calm, 2026-12-01: chains, mixed feelings, how long hard feelings last, where attention goes.) */
export function PatternsSection({ w }: { w: InnerWorld }) {
  const colors = useColors();
  const receipt = useReceipt(w);
  const v = w.v!;
  return (
    <Stagger>
      {(v.energy.energising.length > 0 || v.energy.draining.length > 0) && <EnergyBalance energy={v.energy} receipt={receipt} />}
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
      {/* The body data is what sets Cicada apart (Decision 0006), so it gets a card, not a link. */}
      <PressableScale onPress={() => router.push('/patterns' as Href)} accessibilityRole="button" accessibilityHint="Opens the graphs">
        <Card label="SLEEP, STEPS AND SCREEN TIME">
          <Say>How your body&apos;s days line up with how you feel.</Say>
          <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>See the graphs ›</Text>
        </Card>
      </PressableScale>
    </Stagger>
  );
}

/** People: a card for each of the three people you write about most. (Cut 2026-12-01: the world map, gratitude.) */
export function PeopleSection({ w }: { w: InnerWorld }) {
  const v = w.v!;
  return (
    <Stagger>
      {v.bloom ? (
        <BloomThread data={v.bloom} />
      ) : (
        <Card label="PEOPLE IN YOUR STORY">
          <Learning>When you write about someone, they appear here as a flower, with a thread through the days you wrote about them.</Learning>
        </Card>
      )}
      {v.people.length === 0 ? (
        <Card label="PEOPLE IN YOUR WORLD">
          <Learning>Anyone you mention in three or more entries gets a timeline here.</Learning>
        </Card>
      ) : (
        v.people.slice(0, 3).map((p) => <PersonCard key={p.person} person={p} />)
      )}
    </Stagger>
  );
}

/** Growth: then and now, your experiment, small wins. (Cut 2026-12-01: still on your mind, what you said vs did; dreams, decisions and letters moved to the writing page's ··· menu.) */
export function GrowthSection({ w }: { w: InnerWorld }) {
  const v = w.v!;
  return (
    <Stagger>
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
    </Stagger>
  );
}
