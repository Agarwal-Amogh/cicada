import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { openAt, type ViewRef } from '@/components/morph/origin';
import { PressableScale } from '@/components/PressableScale';
import { addDays, startOfDay } from '@/domain/dates';
import type { Bloom } from '@/insights/explore/bloom';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { look } from './look';

const H = 480;
const FLOWER_Y = 92;
const TOP = 170; // newest
const BOTTOM = H - 46; // oldest
const COLORS = ['#B9A6C9', '#C9AE86', '#93AE98', '#9DB0CF'];
const GOLD = '#D9B24C';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type Pt = { x: number; y: number };

/** A smooth curve through the points (Catmull-Rom as cubic Béziers). */
function smooth(p: Pt[]): string {
  if (p.length < 2) return '';
  let d = `M ${p[0].x} ${p[0].y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i];
    const b = p[i];
    const c = p[i + 1];
    const e = p[i + 2] ?? c;
    d += ` C ${b.x + (c.x - a.x) / 6} ${b.y + (c.y - a.y) / 6}, ${c.x - (e.x - b.x) / 6} ${c.y - (e.y - b.y) / 6}, ${c.x} ${c.y}`;
  }
  return d;
}

const time = (day: string) => startOfDay(day).getTime();

/** Solves A·x = b for a small square system (Gaussian elimination with pivoting). */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const m = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-9) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map((row, i) => (Math.abs(row[i]) < 1e-9 ? 0 : row[n] / row[i]));
}

function Flower({ x, petals, shape, color, scale }: { x: number; petals: number; shape: number; color: string; scale: number }) {
  const rx = (11 + shape * 6) * scale;
  const ry = (30 - shape * 8) * scale;
  return (
    <G>
      {[...Array(petals)].map((_, k) => (
        <Ellipse
          key={k}
          cx={x}
          cy={FLOWER_Y - ry * 0.62}
          rx={rx}
          ry={ry}
          fill={color}
          fillOpacity={0.55}
          stroke={color}
          strokeWidth={1}
          transform={`rotate(${(k * 360) / petals} ${x} ${FLOWER_Y})`}
        />
      ))}
      <Circle cx={x} cy={FLOWER_Y} r={7 * scale} fill={GOLD} fillOpacity={0.9} />
    </G>
  );
}

// Bloom & Thread: each person a flower, their thread running down through time
// (newest at the top). Leaves are entries about them (golden on a great day),
// knots are entries you shared with two of them, buds are plans not yet done.
// Tap a name to isolate their thread; tap a leaf or knot to open that entry.
export function BloomThread({ data }: { data: NonNullable<Bloom> }) {
  const colors = useColors();
  const [w, setW] = useState(0);
  const [only, setOnly] = useState<string | null>(null);
  const n = data.strands.length;
  const colX = (i: number) => (w * (i + 0.5)) / n;

  const layout = useMemo(() => {
    const t0 = time(data.from);
    const t1 = Math.max(time(data.to), t0 + 86_400_000);
    const pad = (t1 - t0) * 0.08;
    const y = (day: string) => BOTTOM - ((time(day) - t0 + pad) / (t1 - t0 + 2 * pad)) * (BOTTOM - TOP);
    const knotAt = new Map(data.knots.map((k) => [k.entryId, k]));
    const xOf = (p: string) => colX(data.strands.findIndex((s) => s.person === p));
    const knots = data.knots.map((k) => ({
      ...k,
      x: k.people.reduce((a, p) => a + xOf(p), 0) / k.people.length,
      y: y(k.day),
      color: COLORS[data.strands.findIndex((s) => s.person === k.people[0]) % COLORS.length],
    }));
    // Each thread leans towards the knots it is part of and back, along a bell
    // curve, so two threads cross in a smooth X instead of kinking sideways.
    const SPREAD = 62;
    const bell = (a: number, b: number) => Math.exp(-((a - b) ** 2) / (2 * SPREAD * SPREAD));
    const strands = data.strands.map((s, i) => {
      const mine = knots.filter((k) => k.people.includes(s.person));
      // Weights chosen so the thread passes exactly through every one of its
      // knots, even when two knots are close enough for their bells to overlap.
      const pull = solve(
        mine.map((a) => mine.map((b) => bell(a.y, b.y))),
        mine.map((k) => k.x - colX(i)),
      );
      const xAt = (yy: number) => colX(i) + mine.reduce((a, k, j) => a + pull[j] * bell(yy, k.y), 0);
      const seen = new Map<string, number>();
      const points: (Pt & { leaf?: (typeof s.leaves)[number]; knot?: boolean })[] = s.leaves.map((leaf) => {
        // Several entries on one day sit a little apart.
        const nth = seen.get(leaf.day) ?? 0;
        seen.set(leaf.day, nth + 1);
        const yy = y(leaf.day) - nth * 14;
        return { x: xAt(yy), y: yy, leaf, knot: knotAt.has(leaf.entryId) };
      });
      const path: Pt[] = [];
      for (let yy = BOTTOM + 30; yy >= FLOWER_Y + 8; yy -= 8) if (!mine.some((k) => Math.abs(k.y - yy) < 4)) path.push({ x: xAt(yy), y: yy });
      for (const k of mine) path.push({ x: k.x, y: k.y });
      path.sort((a, b) => b.y - a.y);
      return { s, i, points, path: smooth(path), color: COLORS[i % COLORS.length], buds: s.buds.map((b) => ({ ...b, x: xAt(y(b.day) - 18) + 8, y: y(b.day) - 18 })) };
    });
    // Time marks: month starts for long ranges, a few dates for short ones.
    const days = Math.round((t1 - t0) / 86_400_000);
    const marks: { y: number; label: string }[] = [];
    if (days > 45) {
      for (let m = new Date(t0); m.getTime() <= t1; m.setMonth(m.getMonth() + 1, 1)) {
        const start = new Date(m.getFullYear(), m.getMonth(), 1);
        if (start.getTime() >= t0) marks.push({ y: y(start.toISOString().slice(0, 10)), label: MONTHS[start.getMonth()] });
      }
    } else {
      const step = Math.max(1, Math.ceil(days / 4));
      for (let d = data.from; d <= data.to; d = addDays(d, step)) marks.push({ y: y(d), label: `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}` });
    }
    return { strands, knots, marks };
    // colX depends on w and n
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, w, n]);

  const dim = (person: string | string[]) => (only && !(Array.isArray(person) ? person.includes(only) : person === only) ? 0.15 : 1);
  // The entry grows out of the leaf or knot that was tapped, as a circle in its
  // colour, and shrinks back into it on the way back (Motion: `morph`).
  const [box, setBox] = useState<ViewRef | null>(null);
  const open = (entryId: string, x: number, y: number, color: string) =>
    openAt(box, { x: x - 12, y: y - 12, width: 24, height: 24 }, { radius: 12, color, shape: 'circle' }, () =>
      router.push({ pathname: '/entry/[id]', params: { id: entryId } }),
    );
  const maxLeaves = Math.max(...data.strands.map((s) => s.leaves.length));
  // Every tappable spot, in the same places the drawing puts them. A dimmed
  // thread's spots are left out, so taps reach only the thread being followed.
  const show = (people: string[]) => !only || people.includes(only);
  const targets = [
    ...layout.strands.flatMap(({ s, points, color }) =>
      show([s.person])
        ? points
            .filter((p) => !p.knot)
            .map((p, k) => ({ id: p.leaf!.entryId, person: s.person, x: p.x + (k % 2 ? -9 : 9), y: p.y - 4, color: p.leaf!.golden ? GOLD : color, label: `Entry about ${s.person}, ${p.leaf!.day}` }))
        : [],
    ),
    ...layout.strands.flatMap(({ s, buds, color }) => (show([s.person]) ? buds.map((b) => ({ id: b.entryId, person: s.person, x: b.x, y: b.y, color, label: `Plan with ${s.person}` })) : [])),
    ...layout.knots.filter((k) => show(k.people)).map((k) => ({ id: k.entryId, person: k.people.join('+'), x: k.x, y: k.y, color: k.color, label: `Shared memory with ${k.people.join(' and ')}, ${k.day}` })),
  ];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[type.label, { color: colors.textSecondary }]}>PEOPLE IN YOUR STORY</Text>
      <Text style={[look.bigTitle, { color: colors.text }]}>Intertwined.</Text>
      <Text style={[look.italic, { color: colors.textSecondary }]}>Some people become part of our story.</Text>
      <View ref={setBox} collapsable={false} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
        {w > 0 && (
          <Svg width={w} height={H}>
            {layout.marks.map((m) => (
              <G key={`${m.label}-${m.y}`}>
                <Line x1={34} x2={w} y1={m.y} y2={m.y} stroke={colors.line} strokeDasharray="2 5" />
                <SvgText x={0} y={m.y + 4} fontSize={10} fontFamily={fonts.regular} fill={colors.textSecondary}>
                  {m.label}
                </SvgText>
              </G>
            ))}
            {layout.strands.map(({ s, path, color }) => (
              <Path key={`p-${s.person}`} d={path} stroke={color} strokeWidth={1.8} fill="none" opacity={dim(s.person)} />
            ))}
            {layout.strands.map(({ s, points, color }) =>
              points
                .filter((p) => !p.knot)
                .map((p, k) => {
                  const cx = p.x + (k % 2 ? -9 : 9);
                  const cy = p.y - 4;
                  const fill = p.leaf!.golden ? GOLD : color;
                  return (
                    <Ellipse
                      key={`l-${p.leaf!.entryId}-${s.person}`}
                      cx={cx}
                      cy={cy}
                      rx={10}
                      ry={4.5}
                      fill={fill}
                      fillOpacity={p.leaf!.golden ? 0.95 : 0.75}
                      opacity={dim(s.person)}
                      transform={`rotate(${k % 2 ? 35 : -35} ${cx} ${cy})`}
                    />
                  );
                }),
            )}
            {layout.strands.map(({ s, buds, color }) =>
              buds.map((b) => <Ellipse key={`b-${b.entryId}`} cx={b.x} cy={b.y} rx={4} ry={7} fill={color} fillOpacity={0.35} stroke={color} opacity={dim(s.person)} />),
            )}
            {layout.knots.map((k, i) => (
              <G key={`k-${k.entryId}`} opacity={dim(k.people)}>
                {/* A small ring in the thread's own colour, with a seed in the middle. */}
                <Circle cx={k.x} cy={k.y} r={9} fill={colors.surface} stroke={k.color} strokeWidth={2} />
                <Circle cx={k.x} cy={k.y} r={3.2} fill={k.color} />
                {/* Only the first knot is labelled; the key below explains the rest. */}
                {i === 0 && (
                  <SvgText x={k.x + 14} y={k.y - 16} fontSize={11} fontFamily={fonts.regular} fill={colors.textSecondary}>
                    Shared memory
                  </SvgText>
                )}
              </G>
            ))}
            {layout.strands.map(({ s, i, color }) => (
              <G key={`f-${s.person}`} opacity={dim(s.person)} onPress={() => setOnly(only === s.person ? null : s.person)}>
                <Flower x={colX(i)} petals={s.petals} shape={s.shape} color={color} scale={0.78 + 0.22 * (s.leaves.length / maxLeaves)} />
                <SvgText x={colX(i)} y={22} fontSize={13} fontFamily={fonts.medium} fill={colors.text} textAnchor="middle">
                  {s.person}
                </SvgText>
              </G>
            ))}
          </Svg>
        )}
        {/* Taps on SVG shapes are unreliable under the tab swipe, so ordinary
            buttons, finger-sized and invisible, sit over every leaf, bud and knot. */}
        {w > 0 &&
          targets.map((t) => (
            <Pressable
              key={`t-${t.id}-${t.person}`}
              onPress={() => open(t.id, t.x, t.y, t.color)}
              accessibilityRole="button"
              accessibilityLabel={t.label}
              hitSlop={4}
              style={{ position: 'absolute', left: t.x - 20, top: t.y - 20, width: 40, height: 40, borderRadius: 20 }}
            />
          ))}
      </View>
      <View style={styles.legend}>
        {layout.strands.map(({ s, color }) => (
          <PressableScale key={s.person} onPress={() => setOnly(only === s.person ? null : s.person)} accessibilityRole="button" accessibilityState={{ selected: only === s.person }} style={[styles.chip, only === s.person && { backgroundColor: colors.elevated }]}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text style={[type.callout, { color: colors.text }]}>{s.person}</Text>
          </PressableScale>
        ))}
      </View>
      <View style={[styles.rule, { backgroundColor: colors.line }]} />
      <Text style={[type.caption, { color: colors.textSecondary }]}>
        Leaves are entries, knots are memories you shared with two of them, gold is a great day, buds are plans still to come. Tap a name to follow one thread; tap a leaf to read it.
      </Text>
      <Text style={[look.italic, { color: colors.textSecondary, textAlign: 'center' }]}>Different flowers. Intertwined stories.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.xs + 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.pill },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: space.xs },
});
