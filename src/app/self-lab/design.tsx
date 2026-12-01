import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Body, Card, Chips, IntervalBar, Kind, Label, LabScreen, Loading, Row, Stepper, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { type Candidate, conditionsFor, type ConditionSet, type Design, design, type DesignRequest, type PlanStyle, STATE_LABEL, type StateVar, type Task, useSelfLab } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Goal = { id: Task; label: string; name: string; on: boolean; hours: number; deadline: number | null };
const START: Goal[] = [
  { id: 'learning', label: 'Focused study', name: 'Study', on: true, hours: 3, deadline: null },
  { id: 'analytical', label: 'Deep work', name: 'Deep work', on: false, hours: 2, deadline: null },
  { id: 'creative', label: 'Creative time', name: 'Creative', on: true, hours: 2, deadline: null },
  { id: 'routine', label: 'Admin & chores', name: 'Admin', on: false, hours: 1, deadline: null },
];
const KIND_COLOR: Record<string, string> = { learning: '#9DB0CF', analytical: '#B9A6C9', creative: '#D9B24C', routine: '#C9AE86', social: '#D9A8A0', rest: '#A9BFA6', exercise: '#93AE98' };
const STYLE_TEXT: Record<PlanStyle, [string, string]> = {
  focus: ['Focus-first', 'Puts work where it has gone best for you, even if the day is fuller.'],
  balanced: ['Balanced', 'Good times for work, with a real break and some evening left.'],
  recovery: ['Recovery-first', 'Protects rest and an early finish; adds a rest block.'],
};
const TARGETS: { state: StateVar; label: string }[] = [
  { state: 'energy', label: 'Energy' },
  { state: 'emotion', label: 'Feeling good' },
  { state: 'recovery', label: 'Feeling rested' },
  { state: 'cognition', label: 'Focus' },
];
const hh = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;

function Timeline({ c, wake, bed, fixed }: { c: Candidate; wake: number; bed: number; fixed: DesignRequest['fixed'] }) {
  const colors = useColors();
  const span = bed - wake;
  const pos = (h: number) => `${((h - wake) / span) * 100}%` as const;
  const width = (a: number, b: number) => `${((b - a) / span) * 100}%` as const;
  return (
    <View style={{ gap: 4 }}>
      <View style={[styles.strip, { backgroundColor: colors.elevated }]}>
        {(fixed ?? []).map((f) => (
          <View key={`f${f.start}`} style={[styles.block, { left: pos(f.start), width: width(f.start, f.end), backgroundColor: colors.textSecondary, opacity: 0.45 }]} />
        ))}
        {c.blocks.map((b) => (
          <View key={`${b.name}${b.start}`} style={[styles.block, { left: pos(b.start), width: width(b.start, b.end), backgroundColor: KIND_COLOR[b.kind] }]} />
        ))}
      </View>
      <Row>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{hh(wake)}</Text>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{hh((wake + bed) / 2)}</Text>
        <Text style={[type.caption, { color: colors.textSecondary }]}>{hh(bed)}</Text>
      </Row>
    </View>
  );
}

export default function DesignTomorrow() {
  const colors = useColors();
  const lab = useSelfLab();
  const [goals, setGoals] = useState(START);
  const [wake, setWake] = useState(7);
  const [bed, setBed] = useState(23);
  const [noWorkAfter, setNoWorkAfter] = useState(22);
  const [fixed, setFixed] = useState<NonNullable<DesignRequest['fixed']>>([{ label: 'Classes', start: 10, end: 13 }]);
  const [exercise, setExercise] = useState(true);
  const [social, setSocial] = useState(false);
  const [style, setStyle] = useState<PlanStyle>('balanced');
  const [result, setResult] = useState<{ d: Design; req: DesignRequest } | null>(null);
  const [want, setWant] = useState<Partial<Record<StateVar, number>>>({ energy: 0.5 });
  const [conditions, setConditions] = useState<ConditionSet[] | null>(null);

  const set = (i: number, patch: Partial<Goal>) => setGoals(goals.map((g, k) => (k === i ? { ...g, ...patch } : g)));
  const run = () => {
    if (!lab) return;
    const req: DesignRequest = { wake, bed, fixed, exercise, social, noWorkAfter, tasks: goals.filter((g) => g.on).map((g) => ({ name: g.name, kind: g.id, hours: g.hours, deadline: g.deadline ?? undefined })) };
    setResult({ d: design(req, { rhythm: lab.rhythm, model: lab.model, inertia: lab.inertia, energy: lab.energy, recovery: lab.recovery, today: lab.latest }), req });
  };
  const solveConditions = () => {
    if (!lab) return;
    setConditions(conditionsFor(lab.model, lab.latest, Object.entries(want).map(([state, atLeast]) => ({ state: state as StateVar, atLeast: atLeast! }))).options);
  };
  const toggle = (on: boolean, flip: () => void, text: string) => (
    <PressableScale onPress={flip} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={styles.check}>
      <View style={[styles.box, { borderColor: colors.accent, backgroundColor: on ? colors.accent : 'transparent' }]} />
      <Text style={[type.callout, { color: colors.text }]}>{text}</Text>
    </PressableScale>
  );
  const plan = result?.d.candidates.find((c) => c.style === style);

  return (
    <LabScreen label="Self Lab · inverse modelling" title="Design tomorrow." line="Tell it the day you want. It works backwards through your own patterns to plans that fit.">
      {!lab ? (
        <Loading />
      ) : (
        <>
          <Card>
            <Label>How do you want tomorrow to feel?</Label>
            <Body dim>Cicada searches the things you control (sleep, workload, exercise, people, rest) for the mix most likely to get there, using your fitted model.</Body>
            {TARGETS.map((t) => (
              <Row key={t.state}>
                {toggle(want[t.state] !== undefined, () => setWant((w) => (w[t.state] === undefined ? { ...w, [t.state]: 0.5 } : Object.fromEntries(Object.entries(w).filter(([k]) => k !== t.state)))), t.label)}
                {want[t.state] !== undefined && <Stepper value={want[t.state]!} min={-1} max={1.5} step={0.5} onChange={(v) => setWant((w) => ({ ...w, [t.state]: v }))} format={(v) => `≥ ${v}`} />}
              </Row>
            ))}
            <PressableScale onPress={solveConditions} accessibilityRole="button" style={[styles.go2, { borderColor: colors.accent }]}>
              <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>Work backwards to the conditions</Text>
            </PressableScale>
            {conditions && conditions.length === 0 && <Body dim>The model is not fitted yet, or nothing in your journal reaches those targets.</Body>}
            {conditions?.map((o, i) => (
              <View key={i} style={{ gap: 2, paddingVertical: space.xs }}>
                <Row>
                  <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{`${Math.round(o.probability * 100)}% likely`}</Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{o.change === 0 ? 'your usual day' : `${o.change} change${o.change === 1 ? '' : 's'} from usual`}</Text>
                </Row>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  {`${o.plan.sleep} h sleep · ${o.plan.workload === 1 ? 'heavy' : o.plan.workload === -1 ? 'light' : 'normal'} day${o.plan.exercise ? ' · exercise' : ''}${o.plan.social ? ' · see people' : ''}${o.plan.rest ? ' · a nap or walk' : ''}`}
                </Text>
              </View>
            ))}
            {conditions && conditions.length > 0 && (
              <>
                <Kind kind="simulation" />
                <Body dim>Each option was run 150 times through your model with its uncertainty. Only options that nothing else beats on both likelihood and how much you&apos;d change are shown.</Body>
              </>
            )}
          </Card>

          <Card>
            <Label>What needs doing?</Label>
            {goals.map((g, i) => (
              <View key={g.id} style={{ gap: 4 }}>
                <Row>
                  {toggle(g.on, () => set(i, { on: !g.on }), g.label)}
                  {g.on && <Stepper value={g.hours} min={1} max={6} onChange={(v) => set(i, { hours: v })} format={(v) => `${v} h`} />}
                </Row>
                {g.on && (
                  <Row>
                    <Body dim>{g.deadline === null ? 'No deadline' : `Done by ${hh(g.deadline)}`}</Body>
                    <Stepper value={g.deadline ?? 24} min={9} max={24} onChange={(v) => set(i, { deadline: v >= 24 ? null : v })} format={(v) => (v >= 24 ? 'none' : hh(v))} />
                  </Row>
                )}
              </View>
            ))}
            <Row>
              {toggle(exercise, () => setExercise(!exercise), 'Exercise')}
              {toggle(social, () => setSocial(!social), 'See people')}
            </Row>
          </Card>

          <Card>
            <Label>Your day</Label>
            <Row>
              <Body>Wake up</Body>
              <Stepper value={wake} min={5} max={11} onChange={setWake} format={hh} />
            </Row>
            <Row>
              <Body>Bed</Body>
              <Stepper value={bed} min={20} max={26} onChange={setBed} format={hh} />
            </Row>
            <Row>
              <Body>No work after</Body>
              <Stepper value={noWorkAfter} min={16} max={bed} onChange={setNoWorkAfter} format={hh} />
            </Row>
            <Body dim>{`That leaves ${24 - (bed - wake)} h for sleep. Plans never go under 7 h.`}</Body>
            <Label>Fixed commitments</Label>
            {fixed.map((f, i) => (
              <View key={i} style={{ gap: 4 }}>
                <Row>
                  <TextInput value={f.label} onChangeText={(t) => setFixed(fixed.map((x, k) => (k === i ? { ...x, label: t } : x)))} style={[styles.input, { color: colors.text, borderColor: colors.line }]} />
                  <PressableScale onPress={() => setFixed(fixed.filter((_, k) => k !== i))} accessibilityRole="button" accessibilityLabel="Remove">
                    <Text style={[type.caption, { color: colors.danger }]}>Remove</Text>
                  </PressableScale>
                </Row>
                <Row>
                  <Stepper value={f.start} min={wake} max={f.end - 1} onChange={(v) => setFixed(fixed.map((x, k) => (k === i ? { ...x, start: v } : x)))} format={hh} />
                  <Text style={[type.caption, { color: colors.textSecondary }]}>to</Text>
                  <Stepper value={f.end} min={f.start + 1} max={bed} onChange={(v) => setFixed(fixed.map((x, k) => (k === i ? { ...x, end: v } : x)))} format={hh} />
                </Row>
              </View>
            ))}
            <PressableScale onPress={() => setFixed([...fixed, { label: 'Meeting', start: 15, end: 16 }])} accessibilityRole="button">
              <Text style={[type.callout, { color: colors.accent, fontFamily: fonts.semibold }]}>+ Add a commitment</Text>
            </PressableScale>
          </Card>

          <PressableScale onPress={run} accessibilityRole="button" style={[styles.go, { backgroundColor: colors.accent }]}>
            <Text style={[type.headline, { color: colors.onAccent }]}>Design my day</Text>
          </PressableScale>

          {result && !result.d.feasible && (
            <Card>
              <Text style={[type.headline, { color: colors.text }]}>That day doesn&apos;t fit.</Text>
              {result.d.problems.map((p) => (
                <Body key={p}>{`• ${p}`}</Body>
              ))}
            </Card>
          )}

          {result && result.d.feasible && (
            <>
              <Chips options={(['focus', 'balanced', 'recovery'] as const).map((id) => ({ id, label: STYLE_TEXT[id][0] }))} value={style} onChange={setStyle} />
              {result.d.warnings.map((w) => (
                <Card key={w} style={{ backgroundColor: colors.elevated }}>
                  <Body>{w}</Body>
                </Card>
              ))}
              {plan && (
                <Card>
                  <Row>
                    <Label>{STYLE_TEXT[plan.style][0]}</Label>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>{result.d.mode === 'learned' ? 'from your patterns' : 'constraints only'}</Text>
                  </Row>
                  <Body dim>{STYLE_TEXT[plan.style][1]}</Body>
                  <Timeline c={plan} wake={result.req.wake} bed={result.req.bed} fixed={result.req.fixed} />
                  {plan.blocks.map((b) => (
                    <Row key={`${b.name}${b.start}`}>
                      <View style={[styles.swatch, { backgroundColor: KIND_COLOR[b.kind] }]} />
                      <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{b.name}</Text>
                      <Text style={[type.callout, { color: colors.textSecondary }]}>{`${hh(b.start)}–${hh(b.end)}`}</Text>
                    </Row>
                  ))}
                  <Label>Why it looks like this</Label>
                  {plan.reasons.map((r) => (
                    <Body key={r} dim>{`• ${r}`}</Body>
                  ))}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {plan.modules.map((m) => (
                      <View key={m} style={{ borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, backgroundColor: colors.elevated }}>
                        <Text style={[type.caption, { color: colors.text, fontSize: 11 }]}>{m}</Text>
                      </View>
                    ))}
                  </View>
                  {plan.forecast?.ok && (
                    <>
                      <Label>What your model expects tomorrow</Label>
                      <Kind kind="simulation" />
                      {(['energy', 'emotion', 'recovery', 'cognition'] as const).map((k) => {
                        const b = plan.forecast!.days[0][k];
                        return (
                          <View key={k} style={{ gap: 4 }}>
                            <Row>
                              <Body>{STATE_LABEL[k]}</Body>
                              <Text style={[type.caption, { color: colors.textSecondary }]}>{`${b.mean} (likely ${b.low} to ${b.high})`}</Text>
                            </Row>
                            <IntervalBar value={b.mean} low={b.low} high={b.high} />
                          </View>
                        );
                      })}
                      {plan.forecast.warnings.map((w) => (
                        <Body key={w} dim>{w}</Body>
                      ))}
                    </>
                  )}
                </Card>
              )}
              <Why version={lab.model.modelVersion} n={lab.timed.length} limitations={result.d.limitations} />
            </>
          )}
        </>
      )}
    </LabScreen>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 4 },
  box: { width: 20, height: 20, borderRadius: 6, borderWidth: 2 },
  input: { flex: 1, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 6, fontFamily: fonts.regular, fontSize: 15 },
  go: { borderRadius: radius.pill, paddingVertical: space.md + 2, alignItems: 'center' },
  go2: { borderRadius: radius.pill, paddingVertical: space.sm + 2, alignItems: 'center', borderWidth: 1.5 },
  strip: { height: 30, borderRadius: 8, overflow: 'hidden' },
  block: { position: 'absolute', top: 0, bottom: 0, borderRadius: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
});
