import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';

import type { EmotionalProfile } from '@/insights/explore/profile';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

import { cap, feelingColor, GOOD, HARD, look, ON_FEELING } from './look';

type Bubble = { label: string; share: number; r: number; x: number; y: number };
const GAP = 6;

/** Packs circles: the biggest in the middle, each next one touching the placed ones, as near the middle as fits. */
function pack(items: { label: string; share: number }[], width: number): { bubbles: Bubble[]; height: number } {
  if (!items.length || !width) return { bubbles: [], height: 0 };
  const top = Math.max(...items.map((i) => i.share));
  const base = Math.min(width * 0.21, 86);
  const placed: Bubble[] = [];
  for (const it of items) {
    const r = Math.max(30, base * Math.sqrt(it.share / top));
    if (!placed.length) {
      placed.push({ ...it, r, x: width / 2 - r * 0.35, y: r });
      continue;
    }
    let best: { x: number; y: number; d: number } | null = null;
    for (const p of placed) {
      for (let a = 0; a < 360; a += 10) {
        const t = (a * Math.PI) / 180;
        const x = p.x + Math.cos(t) * (p.r + r + GAP);
        const y = p.y + Math.sin(t) * (p.r + r + GAP);
        if (x - r < 0 || x + r > width) continue;
        if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + r + GAP - 0.5)) continue;
        const d = Math.hypot(x - placed[0].x, y - placed[0].y);
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    if (best) placed.push({ ...it, r, x: best.x, y: best.y });
  }
  const minY = Math.min(...placed.map((b) => b.y - b.r));
  const maxY = Math.max(...placed.map((b) => b.y + b.r));
  return { bubbles: placed.map((b) => ({ ...b, y: b.y - minY })), height: maxY - minY };
}

// Your emotional portrait: the feelings on the most days as soft bubbles
// (bigger = more days), then what lifts you and what weighs on you. A portrait
// of the writing so far, never a type.
export function EmotionalPortrait({ profile }: { profile: EmotionalProfile }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const card = [styles.card, { backgroundColor: colors.surface }];

  if (!profile.ready) {
    return (
      <View style={card}>
        <Text style={[type.label, { color: colors.textSecondary }]}>UNDERSTANDING YOURSELF</Text>
        <Text style={[look.bigTitle, { color: colors.text }]}>Your emotional portrait.</Text>
        <Text style={[look.italic, { color: colors.textSecondary }]}>
          It takes shape after {profile.needDays} days of writing. {profile.writtenDays} so far.
        </Text>
      </View>
    );
  }
  const { bubbles, height } = pack(profile.feelings.map((f) => ({ label: f.emotion, share: f.share })), width);
  return (
    <View style={card}>
      <Text style={[type.label, { color: colors.textSecondary }]}>UNDERSTANDING YOURSELF</Text>
      <Text style={[look.bigTitle, { color: colors.text }]}>Your emotional portrait.</Text>
      <Text style={[look.italic, { color: colors.textSecondary }]}>From your last three months of writing.</Text>
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: height || 220, marginVertical: space.md }}
        accessible
        accessibilityLabel={profile.feelings.map((f) => `${f.emotion} on ${Math.round(f.share * 100)} percent of days`).join(', ')}>
        {bubbles.map((b, i) => (
          <View
            key={b.label}
            style={[styles.bubble, { left: b.x - b.r, top: b.y - b.r, width: b.r * 2, height: b.r * 2, borderRadius: b.r, backgroundColor: feelingColor(b.label) }]}>
            <Text style={[styles.bubbleText, { fontSize: b.r > 50 ? 15 : 12 }]} numberOfLines={1}>
              {cap(b.label)}
            </Text>
            {i < 3 && <Text style={[styles.bubbleText, { fontSize: b.r > 50 ? 15 : 12 }]}>{Math.round(b.share * 100)}%</Text>}
          </View>
        ))}
      </View>
      <View style={[styles.split, { borderColor: colors.line }]}>
        <View style={styles.half}>
          <Text style={[type.callout, { color: colors.textSecondary, fontFamily: fonts.regular }]}>What lifts you</Text>
          <Text style={[styles.big, { color: GOOD }]}>{profile.lifts.length ? profile.lifts.map((l) => l.label).join(', ') : '—'}</Text>
        </View>
        <View style={styles.half}>
          <Text style={[type.callout, { color: colors.textSecondary, fontFamily: fonts.regular }]}>What weighs on you</Text>
          <Text style={[styles.big, { color: HARD }]}>{profile.weighs.length ? profile.weighs.map((l) => l.label).join(', ') : '—'}</Text>
        </View>
      </View>
      {profile.recoveryDays !== null && (
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          A hard spell usually passes in {profile.recoveryDays <= 1 ? 'about a day' : `about ${profile.recoveryDays} days`}.
        </Text>
      )}
      <Text style={[look.italic, { color: colors.textSecondary }]}>A portrait of your recent writing, not a definition of who you are.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.xs + 2 },
  bubble: { position: 'absolute', alignItems: 'center', justifyContent: 'center', padding: 4 },
  bubbleText: { color: ON_FEELING, fontFamily: fonts.medium, textAlign: 'center' },
  split: { flexDirection: 'row', gap: space.md, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md },
  half: { flex: 1, gap: 2 },
  big: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
});
