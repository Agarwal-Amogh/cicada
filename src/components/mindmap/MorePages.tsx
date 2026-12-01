import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Marker, Path, Text as SvgText } from 'react-native-svg';

import { PressableScale } from '@/components/PressableScale';
import { RevealView } from '@/components/reveal/Reveal';
import { shortDate } from '@/domain/dates';
import { useMindMap } from '@/mindMap/mindMap';
import type { Loop, MindMap } from '@/mindMap/types';
import { closer } from '@/mindMap/words';
import { fonts, radius, space, type, useColors, useMoodColor } from '@/theme/tokens';

import { Breathing, Button, CardTitle, Early, Ends, Label, MCard, MindPage, Note, Said, Steps, Track } from './parts';

function Loading() {
  return (
    <>
      <Breathing height={160} />
      <Breathing height={220} />
    </>
  );
}

function useMap(): MindMap | null {
  return useMindMap();
}

// Your manual (Board 7, round 5): one sentence per line, grouped by topic.
// "Not me" sets a line aside for now (the real model should weigh it less).
export function ManualPage() {
  const colors = useColors();
  const map = useMap();
  const [hidden, setHidden] = useState<string[]>([]);
  const topics = map ? [...new Set(map.manual.map((m) => m.topic))] : [];
  return (
    <MindPage title="Your manual." blurb="What your journal says about how you work. Tap Not me on a line that doesn’t fit.">
      {!map ? (
        <Loading />
      ) : (
        <Steps>
          {topics.flatMap((t) => [
            <Text key={`h-${t}`} style={[type.label, styles.topic, { color: colors.textSecondary }]}>
              {t.toUpperCase()}
            </Text>,
            ...map.manual
              .filter((m) => m.topic === t)
              .map((m) => (
                <MCard key={m.id} style={hidden.includes(m.id) && styles.faded}>
                  <Said>{m.text}</Said>
                  <View style={styles.foot}>
                    {m.entryIds.length > 0 && <Note>{`${m.entryIds.length} ${m.entryIds.length === 1 ? 'entry' : 'entries'}`}</Note>}
                    {m.early && <Early />}
                    <View style={{ flex: 1 }} />
                    <PressableScale
                      accessibilityRole="button"
                      hitSlop={8}
                      onPress={() => setHidden((h) => (h.includes(m.id) ? h.filter((x) => x !== m.id) : [...h, m.id]))}>
                      <Text style={[type.caption, { color: colors.textSecondary, fontFamily: fonts.medium }]}>
                        {hidden.includes(m.id) ? 'Undo' : 'Not me'}
                      </Text>
                    </PressableScale>
                  </View>
                </MCard>
              )),
          ])}
        </Steps>
      )}
    </MindPage>
  );
}

// Break the loop (Board 7, round 5): the strongest loop, how often each link
// followed, one small change, and mood from one day to the next.
export function LoopPage() {
  const map = useMap();
  const [trying, setTrying] = useState(false);
  return (
    <MindPage title="Break the loop." blurb="What keeps following what in your days, and one small place to step in.">
      {!map ? (
        <Loading />
      ) : !map.loop ? (
        <Steps>
          <MCard>
            <CardTitle>No loop yet.</CardTitle>
            <Note>Nothing in your entries keeps coming back round to itself so far. Cicada looks again as you write.</Note>
          </MCard>
        </Steps>
      ) : (
        <Steps>
          <MCard>
            <CardTitle right={map.loop.early ? <Early /> : null}>Your strongest loop.</CardTitle>
            <LoopDrawing loop={map.loop} />
            {map.loop.steps.map((s, i) => (
              <StepRow key={i} first={i === 0} title={`${s.from} → ${s.to}`} note={`Followed ${s.followed} of ${s.times} times, ${s.when} · about ${Math.round(s.lift)}× more often than usual`} />
            ))}
          </MCard>
          <MCard tint>
            <Label>ONE SMALL CHANGE TO TRY</Label>
            <Said>{map.loop.change.text}</Said>
            <Note>{trying ? 'Started. Keep writing as usual; Cicada will tell you in a week.' : map.loop.change.check}</Note>
            <Button label={trying ? 'Trying it this week' : 'Try it for a week'} quiet={trying} onPress={() => setTrying((t) => !t)} />
          </MCard>
          <NextDay loop={map.loop} />
          <MCard>
            <CardTitle>Other ways to read it.</CardTitle>
            {map.loop.otherReadings.map((r) => (
              <Note key={r}>{`· ${r}`}</Note>
            ))}
          </MCard>
        </Steps>
      )}
    </MindPage>
  );
}

function StepRow({ title, note, first }: { title: string; note: string; first: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.step, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
      <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{title}</Text>
      <Text style={[type.caption, { color: colors.textSecondary }]}>{note}</Text>
    </View>
  );
}

function LoopDrawing({ loop }: { loop: Loop }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const [w, setW] = useState(0);
  const H = 210;
  const r = 34;
  const pts = [
    { x: w / 2, y: 40, fill: colors.mindRhythm },
    { x: w * 0.8, y: 160, fill: colors.mindCognition },
    { x: w * 0.2, y: 160, fill: moodColor(-2) },
  ];
  // An arc from one circle to the next, bowed outward, stopping short of the circle.
  const arc = (a: (typeof pts)[0], b: (typeof pts)[0]) => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const cx = mx + (mx - w / 2) * 0.5;
    const cy = my + (my - 120) * 0.5;
    const pull = (p: { x: number; y: number }, toward: { x: number; y: number }, d: number) => {
      const len = Math.hypot(toward.x - p.x, toward.y - p.y) || 1;
      return { x: p.x + ((toward.x - p.x) / len) * d, y: p.y + ((toward.y - p.y) / len) * d };
    };
    const s = pull(a, { x: cx, y: cy }, r + 4);
    const e = pull(b, { x: cx, y: cy }, r + 8);
    return `M${s.x} ${s.y} Q ${cx} ${cy} ${e.x} ${e.y}`;
  };
  const words = (t: string) => {
    const parts = t.split(' ');
    const half = Math.ceil(parts.length / 2);
    return [parts.slice(0, half).join(' '), parts.slice(half).join(' ')];
  };
  return (
    <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`${loop.nodes.join(', then ')}, and back.`}>
      {w > 0 && (
        <Svg width={w} height={H}>
          <Defs>
            <Marker id="head" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <Path d="M0 0 8 4 0 8z" fill={colors.accent} />
            </Marker>
          </Defs>
          {pts.map((p, i) => (
            <Path key={`a${i}`} d={arc(p, pts[(i + 1) % 3])} stroke={colors.accent} strokeWidth={1.6} fill="none" markerEnd="url(#head)" />
          ))}
          {pts.map((p, i) => {
            const [l1, l2] = words(loop.nodes[i]);
            return [
              <Circle key={`c${i}`} cx={p.x} cy={p.y} r={r} fill={p.fill} />,
              <SvgText key={`t${i}`} x={p.x} y={p.y - 2} fontSize={10.5} fontFamily={fonts.semibold} fill={colors.text} textAnchor="middle">
                {l1}
              </SvgText>,
              <SvgText key={`u${i}`} x={p.x} y={p.y + 11} fontSize={10.5} fontFamily={fonts.semibold} fill={colors.text} textAnchor="middle">
                {l2}
              </SvgText>,
            ];
          })}
        </Svg>
      )}
    </View>
  );
}

function NextDay({ loop }: { loop: Loop }) {
  const colors = useColors();
  const moodColor = useMoodColor();
  const names = ['low', 'okay', 'good'];
  // Darker green for more likely: the share picks one of the five mood shades.
  const shade = (v: number) => moodColor(Math.min(2, Math.round(v * 6) - 2));
  return (
    <MCard>
      <CardTitle>Mood the next day.</CardTitle>
      <View style={styles.gridRow}>
        <View style={styles.gridLabel} />
        {names.map((n) => (
          <Text key={n} style={[type.caption, styles.gridHead, { color: colors.textSecondary }]}>
            {n}
          </Text>
        ))}
      </View>
      {loop.nextDay.map((row, i) => (
        <View key={i} style={styles.gridRow}>
          <Text style={[type.caption, styles.gridLabel, { color: colors.textSecondary }]}>{names[i]}</Text>
          {row.map((v, j) => (
            <View key={j} style={[styles.cell, { backgroundColor: shade(v), borderColor: colors.moodRing }]}>
              <Text style={[styles.cellText, { color: v >= 0.5 ? colors.surface : colors.text }]}>{Math.round(v * 100)}%</Text>
            </View>
          ))}
        </View>
      ))}
      <Note>{`Each row is a day; across is the day after. From ${loop.pairs} pairs of days. Darker means more likely.`}</Note>
    </MCard>
  );
}

// How you've changed (Board 7, round 6): the model's versions as a timeline,
// and what moved: a hollow dot for then, a solid one for now.
export function TimePage() {
  const colors = useColors();
  const map = useMap();
  return (
    <MindPage title="How you’ve changed." blurb="Your model at earlier points, and what moved between them.">
      {!map ? (
        <Loading />
      ) : (
        <Steps>
          <MCard>
            {map.versions.map((v, i) => {
              const now = i === map.versions.length - 1;
              return (
                <View key={v.day} style={styles.version}>
                  <View style={styles.rail}>
                    <View style={[styles.node, { borderColor: now ? colors.accent : colors.textSecondary, backgroundColor: now ? colors.accent : colors.surface }]} />
                    {!now && <View style={[styles.railLine, { backgroundColor: colors.line }]} />}
                  </View>
                  <View style={styles.versionText}>
                    <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>
                      {now ? `Now · ${shortDate(v.day)}` : i === 0 ? `${shortDate(v.day)} · first version` : shortDate(v.day)}
                    </Text>
                    <Note>{`${v.days} days of entries. ${v.note}`}</Note>
                  </View>
                </View>
              );
            })}
          </MCard>
          {map.moved && (
            <MCard>
              <Label>WHAT MOVED</Label>
              <CardTitle>{map.moved.title}</CardTitle>
              <Track value={map.moved.now} was={map.moved.was} />
              <Ends left={map.moved.low} mid="no effect" right={map.moved.high} />
              <Note>○ a month ago   ● now</Note>
              <Said>{map.moved.text}</Said>
            </MCard>
          )}
          <Note style={styles.center}>Different, not better or worse. A model of you is meant to change when you do.</Note>
        </Steps>
      )}
    </MindPage>
  );
}

// How it's fitted (Board 7, round 6): the one page with numbers. The test that
// matters, drawn: the model's misses against two simple guesses.
export function FittedPage() {
  const colors = useColors();
  const map = useMap();
  return (
    <MindPage title="How it’s fitted." blurb="What the model is, and how it did on days it hadn’t seen.">
      {!map ? (
        <Loading />
      ) : (
        <Steps>
          <MCard>
            <Label>THE EQUATION</Label>
            <View style={[styles.eq, { backgroundColor: colors.background }]}>
              <Text style={[type.callout, { color: colors.text, textAlign: 'center' }]}>{map.fit.equation}</Text>
            </View>
            <Note>{map.fit.about}</Note>
          </MCard>
          <MCard>
            <CardTitle>Tested on days it hadn’t seen.</CardTitle>
            <Note>Each day predicted from earlier days only. Shorter bars mean smaller misses.</Note>
            {map.fit.tests.map((t, i) => (
              <View key={t.state} style={[styles.test, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
                <View style={styles.testHead}>
                  <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold, flex: 1 }]}>{t.state}</Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`${closer(t.model, t.average, t.yesterday)}% closer than the best guess`}</Text>
                </View>
                <MissBar label="Your model" miss={t.model} index={i * 3} />
                <MissBar label="Your average" miss={t.average} index={i * 3 + 1} quiet />
                <MissBar label="Same as yesterday" miss={t.yesterday} index={i * 3 + 2} quiet />
                <Note>{`${t.days} days predicted`}</Note>
              </View>
            ))}
          </MCard>
          <MCard>
            <CardTitle>What it can’t tell you.</CardTitle>
            <Note>{map.fit.cannot}</Note>
          </MCard>
        </Steps>
      )}
    </MindPage>
  );
}

/** One row of the test: a label beside a bar as long as the average miss. */
function MissBar({ label, miss, index, quiet }: { label: string; miss: number; index: number; quiet?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.miss}>
      <Text style={[type.caption, styles.missLabel, { color: quiet ? colors.textSecondary : colors.text, fontFamily: quiet ? fonts.regular : fonts.semibold }]}>
        {label}
      </Text>
      <View style={[styles.missTrack, { backgroundColor: colors.elevated }]}>
        <RevealView
          variant="bar"
          index={index}
          style={[styles.missFill, { width: `${Math.min(100, Math.round(miss * 100))}%`, backgroundColor: quiet ? colors.textSecondary : colors.accent, opacity: quiet ? 0.45 : 1 }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  miss: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  missLabel: { width: 118 },
  missTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  missFill: { height: 6, borderRadius: 3 },
  topic: { paddingHorizontal: space.xs, paddingTop: space.sm },
  faded: { opacity: 0.45 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: { gap: 2, paddingVertical: space.sm },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  gridLabel: { width: 44 },
  gridHead: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, borderRadius: radius.sm - 2, paddingVertical: space.sm, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth },
  cellText: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  version: { flexDirection: 'row', gap: space.md },
  rail: { width: 12, alignItems: 'center' },
  node: { width: 11, height: 11, borderRadius: 6, borderWidth: 1.5, marginTop: 4 },
  railLine: { width: 1.5, flex: 1, marginTop: 2 },
  versionText: { flex: 1, gap: 2, paddingBottom: space.md },
  eq: { borderRadius: radius.sm, padding: space.md },
  test: { gap: 4, paddingTop: space.sm },
  testHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  center: { alignItems: 'center', paddingHorizontal: space.lg },
});
