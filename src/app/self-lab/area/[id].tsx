import { type Href, router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { Body, Card, Empty, IntervalBar, Kind, Label, LabScreen, Loading, Maths, Mono, Row, ShareBar, Sparkline, StatusPill, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { formatDay } from '@/domain/dates';
import { clock, label, type SelfLab, STATE_LABEL, TERM_LABEL, useCorrections, useSelfLab, type Variable } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

const LINE: Record<string, string> = {
  cognition: 'Focus and motivation: how your work went, when, and what kept it going.',
  emotion: 'How you felt, what lingers, and what tends to go with it.',
  rhythm: 'Energy, sleep regularity and recovery: the body side of your days.',
};

function CognitionModules({ lab }: { lab: SelfLab }) {
  const colors = useColors();
  const i = lab.inertia;
  const a = lab.attention;
  const m = lab.momentum;
  return (
    <>
      <Card>
        <Row>
          <Label>Getting started and staying on task</Label>
          <StatusPill status={i.status} n={i.n} />
        </Row>
        {i.medianSpan ? <Text style={[type.entry, { color: colors.text }]}>{`Your focus usually holds about ${i.medianSpan < 1 ? `${Math.round(i.medianSpan * 60)} minutes` : `${i.medianSpan} hours`}.`}</Text> : <Body dim>Not enough stated focus spans yet.</Body>}
        {i.survival && i.survival.map((s) => <ShareBar key={s.hours} label={`Still focused after ${s.hours} h`} share={s.p} />)}
        {i.switchingCost && <Body>{`Work went ${Math.abs(i.switchingCost.estimate)} points ${i.switchingCost.estimate < 0 ? 'worse' : 'better'} on days you switched between tasks (${i.switchingCost.nWith} blocks vs ${i.switchingCost.nWithout}).`}</Body>}
        {i.hardStartByEnergy && <Body>{`Starting was hard ${Math.round(i.hardStartByEnergy.low * 100)}% of the time on low-energy days, ${Math.round(i.hardStartByEnergy.other * 100)}% otherwise.`}</Body>}
        {i.advice.map((t) => <Body key={t} dim>{`• ${t}`}</Body>)}
        <Maths>
          <Mono>{`dF/dt = kₐ(1 − F) − k_d·F\nk_d = events / time watched = ${i.kd ?? '-'} per hour  [${i.kdInterval?.join(', ') ?? '-'}]\n${i.spans.events} "lost focus" events, ${i.spans.censored} still going (censored)\nmedian span = ln2 / k_d = ${i.medianSpan ?? '-'} h\nstart-up: discrete (hard-start rate ${i.hardStartRate ?? '-'})`}</Mono>
        </Maths>
        <Why n={i.n} limitations={i.limitations} />
      </Card>
      <Card>
        <Row>
          <Label>Where your attention went</Label>
          <StatusPill status={a.status} n={a.n} />
        </Row>
        {a.distribution.slice(0, 6).map((d) => <ShareBar key={d.category} label={d.category.replace(/^(goal|concern):/, '')} share={d.share} note={`${Math.round(d.share * 100)}% of mentions${d.hours ? ` · ${d.hours} h stated` : ''}`} />)}
        {a.relations.map((r) => <Body key={r.outcome}>{`More spread-out days: ${r.outcome} ${r.diff >= 0 ? '+' : ''}${r.diff} (80% range ${r.low} to ${r.high}).`}</Body>)}
        {a.fragmented.length > 0 && <Body dim>{`${a.fragmented.length} days were both spread out and mention switching.`}</Body>}
        <Maths>
          <Mono>{`H = −Σ pᵢ log₂ pᵢ, normalised by log₂ K\nmention-based on ${a.days.length} days; duration-weighted on ${a.days.filter((d) => d.duration !== null).length}`}</Mono>
        </Maths>
        <Why n={a.n} limitations={a.limitations} />
      </Card>
      <Card>
        <Row>
          <Label>Motivation momentum</Label>
          <StatusPill status={m.status} n={m.n} />
        </Row>
        {m.alpha !== null ? <Body>{`Progress today lifts tomorrow's motivation by about ${m.beta}; getting stuck lowers it by about ${m.gamma}. About ${Math.round(m.alpha * 100)}% of today's motivation carries into tomorrow.`}</Body> : <Body dim>Not enough days that mention motivation twice in a row.</Body>}
        {m.goals.slice(0, 5).map((g) => (
          <Row key={g.name}>
            <Body>{g.name}</Body>
            <Text style={[type.caption, { color: colors.textSecondary }]}>{`${g.progress} progress · ${g.obstacles} stuck · ${g.active ? 'active' : `not mentioned since ${formatDay(g.lastDay)}`}`}</Text>
          </Row>
        ))}
        {m.conditions.map((c) => <Body key={c.condition} dim>{`Progress on days with ${c.condition}: ${Math.round(c.withRate * 100)}% vs ${Math.round(c.withoutRate * 100)}% without.`}</Body>)}
        <Maths>
          <Mono>{`M(t+1) = α·M(t) + β·P(t) − γ·B(t) + c\nα = ${m.alpha} [${m.intervals.alpha?.join(', ') ?? '-'}]\nβ = ${m.beta} [${m.intervals.beta?.join(', ') ?? '-'}]\nγ = ${m.gamma} [${m.intervals.gamma?.join(', ') ?? '-'}]\nheld-out error ${m.maeModel ?? '-'} vs ${m.maePersistence ?? '-'} (same as today)`}</Mono>
        </Maths>
        <Why n={m.n} limitations={m.limitations} />
      </Card>
    </>
  );
}

function EmotionModules({ lab }: { lab: SelfLab }) {
  const colors = useColors();
  const p = lab.persistence;
  const hyps = lab.hypotheses.hypotheses.filter((h) => h.outcome === 'emotion').slice(0, 4);
  const rec = lab.recovery.states.find((s) => s.state === 'emotion');
  return (
    <>
      <Card>
        <Row>
          <Label>What lingers</Label>
          <StatusPill status={p.status} n={p.n} />
        </Row>
        {p.concerns.length === 0 && <Body dim>No concern has been written about more than once yet.</Body>}
        {p.concerns.slice(0, 4).map((c) => (
          <View key={c.name} style={{ gap: 2, paddingVertical: space.xs }}>
            <Row>
              <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{c.name}</Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{{ fading: 'fading', recurring: 'keeps coming back', 'one-off': 'once', unclear: 'unclear' }[c.kind]}</Text>
            </Row>
            <Sparkline values={c.mentions.map((m) => m.intensity)} min={0} max={2} height={36} color="#D9A8A0" />
            <Body dim>
              {c.halfLifeDays ? `Half as strong every ~${c.halfLifeDays} days. ` : ''}
              {c.resolvedOn ? `You wrote that you made peace with it on ${formatDay(c.resolvedOn)}.` : `Still open: last mentioned ${formatDay(c.lastDay)}.`}
            </Body>
            {c.easedWith.map((e) => <Body key={e.activity} dim>{`Eased after ${e.activity} ${e.drops} of ${e.of} times.`}</Body>)}
          </View>
        ))}
        <Maths>
          <Mono>{`I(t) = I₀·e^(−λt), fitted as log I = log I₀ − λt\nT½ = ln2 / λ\n${p.concerns.filter((c) => c.lambda !== null).map((c) => `${c.name}: λ = ${c.lambda}, R² = ${c.fit}`).join('\n') || 'no decay fitted'}`}</Mono>
        </Maths>
        <Why n={p.n} limitations={p.limitations} />
      </Card>
      <Card>
        <Label>What goes with how you feel</Label>
        {hyps.length === 0 && <Body dim>Nothing has held up yet.</Body>}
        {hyps.map((h) => (
          <View key={h.id} style={{ gap: 2 }}>
            <Body>{h.text}</Body>
            <Text style={[type.caption, { color: colors.textSecondary }]}>{h.status === 'explained' ? `Probably explained by ${h.alternatives[0]?.factor}` : h.status}</Text>
          </View>
        ))}
        <PressableScale onPress={() => router.push('/self-lab/maths' as Href)} accessibilityRole="button">
          <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>All hypotheses ›</Text>
        </PressableScale>
      </Card>
      {rec && (
        <Card>
          <Label>Bouncing back</Label>
          <Body>{rec.halfLifeDays ? `A dip in emotion tends to halve in about ${rec.halfLifeDays} days.` : 'No clear recovery rate yet.'}</Body>
          {rec.medianDays !== null && <Body>{`Typical dip lasts about ${rec.medianDays} days (${rec.episodes.length} dips followed).`}</Body>}
          {rec.helpers.map((h) => <Body key={h.activity} dim>{`After a dip, ${h.activity}: next day +${h.withRise} vs +${h.withoutRise} without.`}</Body>)}
        </Card>
      )}
    </>
  );
}

function RhythmModules({ lab }: { lab: SelfLab }) {
  const colors = useColors();
  const e = lab.energy;
  const curve = lab.rhythm.find((r) => r.task === 'energy')!;
  return (
    <>
      <Card>
        <Row>
          <Label>Energy through the day</Label>
          <StatusPill status={curve.status} n={curve.n} />
        </Row>
        {curve.peak ? <Body>{`Highest around ${clock(curve.peak.hour)}${curve.trough ? `, lowest around ${clock(curve.trough.hour)}` : ''}.`}</Body> : <Body dim>{curve.limitations[curve.limitations.length - 1]}</Body>}
        {curve.curve && <Sparkline values={curve.curve.map((c) => c.value)} color="#A9BFA6" />}
        <PressableScale onPress={() => router.push('/self-lab/navigator' as Href)} accessibilityRole="button">
          <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>All daily curves ›</Text>
        </PressableScale>
      </Card>
      <Card>
        <Row>
          <Label>Energy budget</Label>
          <StatusPill status={e.status} n={e.n} />
        </Row>
        {e.capacityHours ? <Text style={[type.entry, { color: colors.text }]}>{`After about ${e.capacityHours} hours of focused work, your energy tends to drop noticeably by the next entry.`}</Text> : <Body dim>No clear capacity yet.</Body>}
        {e.effects.map((x) => (
          <View key={x.term} style={{ gap: 3, opacity: x.supported ? 1 : 0.5 }}>
            <Row>
              <Body>{TERM_LABEL[x.term]}</Body>
              <Text style={[type.caption, { color: colors.textSecondary }]}>{`${x.estimate > 0 ? '+' : ''}${x.estimate}`}</Text>
            </Row>
            <IntervalBar value={x.estimate} low={x.low} high={x.high} min={-1} max={1} />
          </View>
        ))}
        {e.sustainable.length > 0 && <Body dim>{`Mixes not expected to drain you: ${e.sustainable.slice(0, 3).map((s) => `${s.taskHours} h work${s.exercise ? ' + exercise' : ''}${s.rest ? ' + rest' : ''}`).join('; ')}.`}</Body>}
        <Maths>
          <Mono>{`G(t+1) − G(t) = c − Σ d·D + Σ q·Q\nheld-out error ${e.maeBudget ?? '-'} vs ${e.maePersistence ?? '-'} (same as yesterday)`}</Mono>
        </Maths>
        <Why n={e.n} limitations={e.limitations} />
      </Card>
      <Card>
        <Row>
          <Label>Recovery</Label>
          <StatusPill status={lab.recovery.status} />
        </Row>
        {lab.recovery.states.map((s) => (
          <View key={s.state} style={{ gap: 2 }}>
            <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{STATE_LABEL[s.state]}</Text>
            <Body>{s.halfLifeDays ? `Back halfway to your usual in about ${s.halfLifeDays} days; typical dip ${s.medianDays ?? '?'} days (${s.episodes.length} dips, ${s.episodes.filter((x) => x.censored).length} with no end in your writing).` : 'No clear rate yet.'}</Body>
            {s.helpers.map((h) => <Body key={h.activity} dim>{`After a dip, ${h.activity}: next day ${h.withRise >= 0 ? '+' : ''}${h.withRise} vs ${h.withoutRise >= 0 ? '+' : ''}${h.withoutRise} without (${h.n} days).`}</Body>)}
          </View>
        ))}
        <Maths>
          <Mono>{`dX/dt = −k(X − X_base) + U(t)  →  X(t+1) − b = ρ(X(t) − b) + …, ρ = e^(−k)\n${lab.recovery.states.map((s) => `${s.state}: k = ${s.k ?? '-'} [${s.kInterval?.join(', ') ?? '-'}], chosen ${s.chosen}, errors ${JSON.stringify(s.mae)}`).join('\n')}`}</Mono>
        </Maths>
        <Why limitations={lab.recovery.limitations} />
      </Card>
    </>
  );
}

export default function AreaScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lab = useSelfLab();
  const { add } = useCorrections();
  const region = lab?.regions.find((r) => r.id === id);
  const passages = lab && region ? lab.days.flatMap((d) => (['focus', 'motivation', 'mood', 'stress', 'energy', 'recovery'] as Variable[]).filter((v) => (region.id === 'cognition' ? ['focus', 'motivation'] : region.id === 'emotion' ? ['mood', 'stress'] : ['energy', 'recovery']).includes(v)).flatMap((v) => (d.evidence[v] ?? []).filter((o) => o.evidence === 'text'))).slice(-5).reverse() : [];
  return (
    <LabScreen label="Self Lab · system" title={`${region?.label ?? 'System'}.`} line={LINE[id ?? '']}>
      {!lab ? (
        <Loading />
      ) : !region ? (
        <Empty title="Not found" text="This system does not exist." />
      ) : (
        <>
          <Card>
            <Row>
              <Label>Now</Label>
              <StatusPill status={region.status} />
            </Row>
            {region.now.map((n) => (
              <View key={n.state} style={{ gap: 4, paddingVertical: 2 }}>
                <Row>
                  <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{STATE_LABEL[n.state]}</Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${Math.round((region.coverage[n.state] ?? 0) * 100)}% of days`}</Text>
                </Row>
                <Sparkline values={(region.history[n.state] ?? []).slice(-30).map((h) => h.value)} />
                <Row>
                  <View style={{ gap: 2 }}>
                    <Kind kind="observed" />
                    <Text style={[type.caption, { color: colors.text }]}>{n.reported === null ? 'Not mentioned lately' : `${n.reported > 0 ? '+' : ''}${n.reported} on ${formatDay(n.reportedOn!)}`}</Text>
                  </View>
                  {n.tomorrow && (
                    <View style={{ gap: 2, alignItems: 'flex-end' }}>
                      <Kind kind="estimate" />
                      <Text style={[type.caption, { color: colors.text }]}>{`tomorrow ${n.tomorrow.mean} (${n.tomorrow.low} to ${n.tomorrow.high})`}</Text>
                    </View>
                  )}
                </Row>
              </View>
            ))}
          </Card>
          <Card>
            <Label>What moves it</Label>
            {region.links.length === 0 && <Body dim>No link is clear enough yet.</Body>}
            {region.links.slice(0, 8).map((l) => (
              <PressableScale key={`${l.from}-${l.to}`} onPress={() => router.push({ pathname: '/self-lab/link', params: { from: l.from, to: l.to } } as never)} accessibilityRole="button" style={{ gap: 4 }}>
                <Row>
                  <Text style={[type.callout, { color: colors.text, flex: 1, fontFamily: l.crossRegion ? fonts.semibold : fonts.regular }]}>{`${label(l.from)} → ${STATE_LABEL[l.to].toLowerCase()}${l.crossRegion ? '  ⟷' : ''}`}</Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${l.estimate > 0 ? '+' : ''}${l.estimate} ›`}</Text>
                </Row>
                <IntervalBar value={l.estimate} low={l.low} high={l.high} min={-1} max={1} />
              </PressableScale>
            ))}
            <Body dim>⟷ marks a link from another system.</Body>
          </Card>
          {region.id === 'cognition' && <CognitionModules lab={lab} />}
          {region.id === 'emotion' && <EmotionModules lab={lab} />}
          {region.id === 'rhythm' && <RhythmModules lab={lab} />}
          <Card>
            <Label>In your words</Label>
            {passages.map((p, i) => (
              <View key={i} style={{ gap: 2, paddingVertical: space.xs }}>
                <PressableScale onPress={() => p.entryId && router.push({ pathname: '/entry/[id]', params: { id: p.entryId } })} accessibilityRole="button">
                  <Text style={[type.entrySmall, { color: colors.text }]}>“{p.quote}”</Text>
                </PressableScale>
                <Row>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${formatDay(p.day)} · read as ${p.variable} ${p.value > 0 ? '+' : ''}${p.value}`}</Text>
                  <PressableScale onPress={() => add({ kind: 'drop', entryId: p.entryId, variable: p.variable })} accessibilityRole="button" accessibilityLabel="This reading is wrong">
                    <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>Not right</Text>
                  </PressableScale>
                </Row>
              </View>
            ))}
            <Body dim>&quot;Not right&quot; removes that reading everywhere and refits every model.</Body>
          </Card>
        </>
      )}
    </LabScreen>
  );
}
