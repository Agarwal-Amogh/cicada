import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Body, Card, Chips, IntervalBar, Label, LabScreen, Loading, Row, Stepper, Why } from '@/components/lab/ui';
import { PressableScale } from '@/components/PressableScale';
import { type Candidate, type Design, design, type DesignRequest, type Task, useSelfLab } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

type Goal = { id: Task; label: string; name: string; on: boolean; hours: number };
const START: Goal[] = [
  { id: 'learning', label: 'Focused study', name: 'Study', on: true, hours: 2 },
  { id: 'analytical', label: 'Deep work', name: 'Deep work', on: false, hours: 2 },
  { id: 'creative', label: 'Creative time', name: 'Creative', on: true, hours: 1 },
  { id: 'routine', label: 'Admin & chores', name: 'Admin', on: false, hours: 1 },
];
const KIND_COLOR: Record<string, string> = { learning: '#9DB0CF', analytical: '#B9A6C9', creative: '#D9B24C', routine: '#C9AE86', social: '#D9A8A0' };
const PRIORITY = [
  { id: 'fit', label: 'Best for my rhythm' },
  { id: 'rest', label: 'Most rest' },
  { id: 'evening', label: 'Free evening' },
] as const;
type Priority = (typeof PRIORITY)[number]['id'];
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
          <View key={b.name} style={[styles.block, { left: pos(b.start), width: width(b.start, b.end), backgroundColor: KIND_COLOR[b.kind] }]}>
            <Text numberOfLines={1} style={[type.caption, { color: '#1F2744', fontFamily: fonts.semibold, fontSize: 11 }]}>{b.name}</Text>
          </View>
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
  const [fixed, setFixed] = useState<NonNullable<DesignRequest['fixed']>>([{ label: 'Classes', start: 10, end: 13 }]);
  const [exercise, setExercise] = useState(true);
  const [social, setSocial] = useState(false);
  const [priority, setPriority] = useState<Priority>('fit');
  const [result, setResult] = useState<{ d: Design; req: DesignRequest } | null>(null);

  const set = (i: number, patch: Partial<Goal>) => setGoals(goals.map((g, k) => (k === i ? { ...g, ...patch } : g)));
  const run = () => {
    if (!lab) return;
    const req: DesignRequest = { wake, bed, fixed, exercise, social, tasks: goals.filter((g) => g.on).map((g) => ({ name: g.name, kind: g.id, hours: g.hours })) };
    setResult({ d: design(req, lab.rhythm, lab.model, lab.latest), req });
  };
  const order = (cs: Candidate[]) =>
    [...cs].sort((a, b) => (priority === 'rest' ? b.longestBreak - a.longestBreak : priority === 'evening' ? b.freeEvening - a.freeEvening : b.fit - a.fit));
  const tag = (c: Candidate, all: Candidate[]) =>
    c.fit === Math.max(...all.map((x) => x.fit)) ? 'Best for your rhythm' : c.longestBreak === Math.max(...all.map((x) => x.longestBreak)) ? 'Most rest' : 'Free evening';

  return (
    <LabScreen label="Self Lab · flagship" title="Design tomorrow." line="Tell it the day you want. It works backwards to the plans that fit you.">
      {!lab ? (
        <Loading />
      ) : (
        <>
          <Card>
            <Label>What do you want from tomorrow?</Label>
            {goals.map((g, i) => (
              <Row key={g.id}>
                <PressableScale onPress={() => set(i, { on: !g.on })} accessibilityRole="checkbox" accessibilityState={{ checked: g.on }} style={styles.check}>
                  <View style={[styles.box, { borderColor: colors.accent, backgroundColor: g.on ? colors.accent : 'transparent' }]} />
                  <Text style={[type.callout, { color: colors.text }]}>{g.label}</Text>
                </PressableScale>
                {g.on && <Stepper value={g.hours} min={1} max={5} onChange={(v) => set(i, { hours: v })} format={(v) => `${v} h`} />}
              </Row>
            ))}
            <Row>
              <PressableScale onPress={() => setExercise(!exercise)} accessibilityRole="checkbox" accessibilityState={{ checked: exercise }} style={styles.check}>
                <View style={[styles.box, { borderColor: colors.accent, backgroundColor: exercise ? colors.accent : 'transparent' }]} />
                <Text style={[type.callout, { color: colors.text }]}>Exercise</Text>
              </PressableScale>
              <PressableScale onPress={() => setSocial(!social)} accessibilityRole="checkbox" accessibilityState={{ checked: social }} style={styles.check}>
                <View style={[styles.box, { borderColor: colors.accent, backgroundColor: social ? colors.accent : 'transparent' }]} />
                <Text style={[type.callout, { color: colors.text }]}>See people</Text>
              </PressableScale>
            </Row>
            <Label>What matters most?</Label>
            <Chips options={[...PRIORITY]} value={priority} onChange={setPriority} />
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
            <Body dim>{`That leaves ${24 - (bed - wake)} h for sleep.`}</Body>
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
                <Body key={p}>• {p}</Body>
              ))}
            </Card>
          )}

          {result && result.d.feasible && (
            <>
              <Card style={{ backgroundColor: colors.elevated }}>
                <Text style={[type.headline, { color: colors.text }]}>
                  {result.d.mode === 'learned' ? 'Planned from your own patterns' : 'Planned around your constraints only'}
                </Text>
                <Body dim>
                  {result.d.mode === 'learned'
                    ? `Searched every way to fit ${result.req.tasks.length} tasks into your free hours, scored each against when that kind of work has gone well for you, and kept the plans that nothing else beats on rhythm, rest and free evening at once.`
                    : 'Your entries do not yet say enough about when work goes well, so these plans only respect your hours and commitments.'}
                </Body>
              </Card>
              {order(result.d.candidates).map((c, i, all) => (
                <Card key={i}>
                  <Row>
                    <Label>{`Option ${i + 1}`}</Label>
                    <Text style={[type.caption, { color: colors.accent, fontFamily: fonts.semibold }]}>{tag(c, all)}</Text>
                  </Row>
                  <Timeline c={c} wake={result.req.wake} bed={result.req.bed} fixed={result.req.fixed} />
                  {c.blocks.map((b) => (
                    <Row key={b.name}>
                      <View style={[styles.swatch, { backgroundColor: KIND_COLOR[b.kind] }]} />
                      <Text style={[type.callout, { color: colors.text, flex: 1 }]}>{b.name}</Text>
                      <Text style={[type.callout, { color: colors.textSecondary }]}>{`${hh(b.start)}–${hh(b.end)}`}</Text>
                    </Row>
                  ))}
                  <Row>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>{`Rhythm fit ${c.fit >= 0 ? '+' : ''}${c.fit}`}</Text>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>{`${c.longestBreak} h break`}</Text>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>{`${c.freeEvening} h free evening`}</Text>
                  </Row>
                  {c.reasons.map((r) => (
                    <Body key={r} dim>
                      {`• ${r}`}
                    </Body>
                  ))}
                </Card>
              ))}
              {result.d.forecast?.ok && (
                <Card>
                  <Label>What your model expects for tomorrow</Label>
                  {(['energy', 'mood', 'stress'] as const).map((k) => {
                    const b = result.d.forecast!.days[0][k];
                    return (
                      <View key={k} style={{ gap: 4 }}>
                        <Row>
                          <Body>{k[0].toUpperCase() + k.slice(1)}</Body>
                          <Text style={[type.caption, { color: colors.textSecondary }]}>{`${b.mean} (likely ${b.low} to ${b.high})`}</Text>
                        </Row>
                        <IntervalBar value={b.mean} low={b.low} high={b.high} color={k === 'stress' ? (b.mean > 0 ? '#B0705F' : '#5C8666') : undefined} />
                      </View>
                    );
                  })}
                  <Body dim>On a -2 to 2 scale, from 400 runs of your fitted model with this day&apos;s sleep and workload. A range, not a promise.</Body>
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
  strip: { height: 30, borderRadius: 8, overflow: 'hidden' },
  block: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 4, borderRadius: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
});
