import { type Href, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { Stagger } from '@/components/reveal/Reveal';
import { useMindMap } from '@/mindMap/mindMap';
import { fonts, space, type, useColors } from '@/theme/tokens';

import { Breathing, MCard, Note } from './parts';
import { SystemsMap } from './SystemsMap';

type Page = 'ask' | 'tomorrow' | 'whatif' | 'decide' | 'loop' | 'manual' | 'time' | 'fitted';
// A row's page slides in from the right, the way its › points (founder,
// 2026-12-02). Only the circles grow into their page.
const slideTo = (p: Page) => router.push({ pathname: '/mind/[page]', params: { page: p, via: 'slide' } } as unknown as Href);

// The tools, grouped by what you want to do (Board 7, 1A). Cognitive
// navigator opens Your manual until it has a page of its own.
const GROUPS: { label: string; rows: { icon: IconName; title: string; note: string; to: Page }[] }[] = [
  {
    label: 'PLAN',
    rows: [
      { icon: 'calendar', title: 'Design tomorrow', note: 'Say what you want from tomorrow; get days that fit you', to: 'tomorrow' },
      { icon: 'branch', title: 'What if', note: 'Change tonight’s sleep, see the next three days', to: 'whatif' },
      { icon: 'scale', title: 'Decision lab', note: 'Weigh options on what matters to you', to: 'decide' },
    ],
  },
  {
    label: 'ASK',
    rows: [{ icon: 'search', title: 'Ask your days', note: '“Days I felt focused without being exhausted”', to: 'ask' }],
  },
  {
    label: 'CHANGE',
    rows: [
      { icon: 'loop', title: 'Break the loop', note: 'What keeps following what, and one small step', to: 'loop' },
      { icon: 'compass', title: 'Cognitive navigator', note: 'When each kind of work goes best', to: 'manual' },
      { icon: 'book', title: 'Your manual', note: 'What your journal says about how you work', to: 'manual' },
    ],
  },
  {
    label: 'UNDER THE HOOD',
    rows: [
      { icon: 'clock', title: 'How you’ve changed', note: 'Your model at earlier points', to: 'time' },
      { icon: 'gauge', title: 'How it’s fitted', note: 'How it was tested, against simple guesses', to: 'fitted' },
    ],
  },
];

/** Mind map on You (Decision 0020): your three systems on the page, then one list of tools. */
export function MindMapSection({ active }: { active: boolean }) {
  const colors = useColors();
  const map = useMindMap();

  if (!map) {
    return (
      <>
        <Breathing height={250} />
        <Note style={styles.foot}>Fitting your model on this phone…</Note>
      </>
    );
  }

  return (
    <Stagger>
      <View>
        <SystemsMap systems={map.systems} ties={map.ties} active={active} />
        <Note style={styles.under}>Bigger means you write about it more. Thicker lines are stronger links. Tap one to see what moves it.</Note>
      </View>

      <MCard style={styles.listCard}>
        {GROUPS.map((g) => (
          <View key={g.label}>
            <Text style={[type.label, styles.group, { color: colors.textSecondary }]}>{g.label}</Text>
            {g.rows.map((r, i) => (
              <PressableScale
                key={r.title}
                onPress={() => slideTo(r.to)}
                accessibilityRole="button"
                accessibilityLabel={r.title}
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
                <RowFace icon={r.icon} title={r.title} note={r.note} />
              </PressableScale>
            ))}
          </View>
        ))}
        {/* The body graphs lived on Patterns; they stay one tap away here. */}
        <PressableScale
          onPress={() => router.push('/patterns' as Href)}
          accessibilityRole="button"
          style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
          <RowFace icon="patterns" title="Sleep, steps and screen time" note="How your body’s days line up with how you feel" />
        </PressableScale>
      </MCard>

      <Note style={styles.foot}>Cicada maps what you write, not your health. Links are not causes.</Note>
    </Stagger>
  );
}

function RowFace({ icon, title, note }: { icon: IconName; title: string; note: string }) {
  const colors = useColors();
  return (
    <View style={styles.face}>
      <View style={[styles.icon, { backgroundColor: colors.accentTint }]}>
        <Icon name={icon} size={18} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.textSecondary }]} numberOfLines={2}>
          {note}
        </Text>
      </View>
      <Icon name="next" size={14} color={colors.textSecondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  under: { paddingHorizontal: space.sm, alignItems: 'center' },
  listCard: { gap: space.xs },
  group: { paddingTop: space.sm, paddingBottom: space.xs },
  row: { paddingVertical: space.sm + 2 },
  face: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  foot: { alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.xs },
});
