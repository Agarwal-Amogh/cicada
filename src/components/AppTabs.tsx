import { type Href, router, usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { memo, type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOCK_SIDE, TAB_BAR_HEIGHT, TAB_WIDTH, tabBarBottom } from '@/components/dock';
import { PlusFace, WriteButton } from '@/components/journal/WriteButton';
import { appOpened } from '@/components/Opening';
import { PressableScale } from '@/components/PressableScale';
import { RevealPage } from '@/components/reveal/Reveal';
import { pageRubberBand, reduceFade, revealReplayAfter, springs } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { fonts, radius, useColors } from '@/theme/tokens';

// The dock (Decisions 0013 and 0014, Board 3 4C): a Deep Ocean capsule at the
// bottom left with Journal, Habits and You, a cream knob sliding between them. The +
// sits at the right on the same line (WriteButton), where the thumb rests.
// The reader and the writing screen put their own bar in this same spot.
export { DOCK_SIDE, TAB_BAR_HEIGHT, TAB_WIDTH, tabBarBottom };
const PAD = 4;
// Swipes don't start this close to the screen's sides, which belong to
// Android's Back gesture (Motion rule 13).
const EDGE = 16;
// A flick this fast turns the page even if it moved less than half way.
const FLICK = 500;

// The dock's pages, left to right. "/" is Journal at runtime; the generated
// route types leave it out.
const PAGES = [
  { name: 'index', href: '/' as Href, label: 'Journal' },
  { name: 'habits', href: '/habits' as Href, label: 'Habits' },
  { name: 'you', href: '/you' as Href, label: 'You' },
] as const;
const LAST = PAGES.length - 1;
// Which dock page an address is, or null for a screen opened over the pages
// (an entry, a Mind map page). Those keep the page they opened from, so
// nothing moves behind a screen while it grows in or shrinks home.
const pageOf = (path: string) => (path === '/' ? 0 : path.startsWith('/habits') ? 1 : path.startsWith('/you') ? 2 : null);

// Journal, Habits and You sit side by side as pages. A sideways swipe
// anywhere moves them with the finger and can stop half way; letting go
// settles on the nearer page, or the next one it was flicked towards. One
// progress (0 Journal, 1 Habits, 2 You) drives the pages, the knob, the
// labels and the + together (Motion rule 8).
export function AppTabs() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const here = pageOf(usePathname());
  const [page, setPage] = useState(here ?? 0);
  if (here !== null && here !== page) setPage(here);
  const progress = useSharedValue(page);
  // The page a swipe let go towards, so the route change it causes doesn't
  // restart the settle.
  const settling = useSharedValue(page);
  const start = useSharedValue(0);

  // A tap on a tab, or a link to a page, moves the pages there.
  useEffect(() => {
    if (settling.get() === page) return;
    settling.set(page);
    progress.set(reduceMotion ? withTiming(page, reduceFade.in) : withSpring(page, springs.page));
  }, [page, reduceMotion, progress, settling]);

  const goTo = (to: number) => router.navigate(PAGES[to].href);

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    // A mostly vertical drag is a scroll, not a swipe.
    failOffsetY: [-12, 12],
    hitSlop: { left: -EDGE, right: -EDGE },
    onActivate: () => {
      'worklet';
      // Catches the pages wherever they are, even mid-settle.
      start.set(progress.get());
    },
    onUpdate: (e) => {
      'worklet';
      let v = start.get() - e.translationX / width;
      if (v < 0) v *= pageRubberBand;
      else if (v > LAST) v = LAST + (v - LAST) * pageRubberBand;
      progress.set(v);
    },
    onDeactivate: (e) => {
      'worklet';
      const v = progress.get();
      let to = Math.round(v);
      if (e.velocityX < -FLICK) to = Math.floor(v) + 1;
      else if (e.velocityX > FLICK) to = Math.ceil(v) - 1;
      to = Math.min(LAST, Math.max(0, to));
      settling.set(to);
      progress.set(
        reduceMotion
          ? withTiming(to, reduceFade.in)
          : withSpring(to, { ...springs.page, velocity: -e.velocityX / width }),
      );
      scheduleOnRN(goTo, to);
    },
  });

  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.min(LAST, Math.max(0, progress.get())) * TAB_WIDTH }],
  }));

  return (
    <Tabs>
      <GestureDetector gesture={pan}>
        <View style={styles.pages}>
          <TabSlot
            detachInactiveScreens={false}
            renderFn={(descriptor, { isFocused }) => (
              <Page
                key={descriptor.route.key}
                index={Math.max(0, PAGES.findIndex((p) => p.name === descriptor.route.name))}
                focused={isFocused}
                progress={progress}
                width={width}>
                <PageBody descriptor={descriptor} />
              </Page>
            )}
          />
        </View>
      </GestureDetector>
      <TabList asChild>
        <View
          // TabList's slot only takes a flat style object.
          style={StyleSheet.flatten([
            styles.bar,
            { bottom: tabBarBottom(insets.bottom), left: DOCK_SIDE + insets.left, backgroundColor: colors.dock },
          ])}
          accessibilityRole="tablist">
          <Animated.View style={[styles.knob, { backgroundColor: colors.knob }, knob]} />
          {PAGES.map((p, i) => (
            <TabTrigger key={p.name} name={p.name} href={p.href} asChild>
              <TabButton label={p.label} index={i} progress={progress} />
            </TabTrigger>
          ))}
        </View>
      </TabList>
      <WriteButton progress={progress} page={page} />
    </Tabs>
  );
}

/**
 * A still copy of the dock on Journal (knob on Journal) and the +, for a
 * growing entry to land under, as the real card sits under them.
 */
export function DockFace() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <>
      <View style={[styles.bar, { bottom: tabBarBottom(insets.bottom), left: DOCK_SIDE + insets.left, backgroundColor: colors.dock }]}>
        <View style={[styles.knob, { backgroundColor: colors.knob }]} />
        {PAGES.map((p, i) => (
          <View key={p.name} style={styles.tab}>
            <Text style={[styles.label, { color: i === 0 ? colors.onKnob : colors.onDockSecondary }]}>{p.label}</Text>
          </View>
        ))}
      </View>
      <PlusFace />
    </>
  );
}

// A page's screen, rendered once per route. A tab change re-renders the
// navigator, but not the screens: each updates from its own data and
// context, so switching tabs never rebuilds the pages you aren't on.
type Descriptor = Parameters<NonNullable<Parameters<typeof TabSlot>[0]['renderFn']>>[0];
const PageBody = memo(
  function PageBody({ descriptor }: { descriptor: Descriptor }) {
    return descriptor.render();
  },
  (a, b) => a.descriptor.route.key === b.descriptor.route.key,
);

// One page, placed beside the other and moved by the shared progress. Both
// stay mounted so a swipe always has the next page to show.
function Page({
  index,
  focused,
  progress,
  width,
  children,
}: {
  index: number;
  focused: boolean;
  progress: SharedValue<number>;
  width: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (index - progress.get()) * width }] }));
  // Each time the page starts coming into view, it builds itself again
  // (RevealPage): the count goes up on the UI thread, and as React state for
  // the few JS-side animations.
  const arrival = useSharedValue(0);
  const leftAt = useSharedValue(0);
  const [count, setCount] = useState(0);
  useAnimatedReaction(
    // The first page waits for the opening screen to start fading.
    () => appOpened.get() === 1 && Math.abs(index - progress.get()) < 0.999,
    (seen, was) => {
      if (!seen && was) leftAt.set(Date.now());
      // Quick back and forth on the dock: show the page as it was.
      if (seen && !was && arrival.get() > 0 && Date.now() - leftAt.get() < revealReplayAfter) return;
      if (seen && !was) {
        const n = arrival.get() + 1;
        arrival.set(n);
        scheduleOnRN(setCount, n);
      }
    },
  );
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!focused}>
      <RevealPage arrival={arrival} count={count}>
        {children}
      </RevealPage>
    </Animated.View>
  );
}

type TabButtonProps = TabTriggerSlotProps & { label: string; index: number; progress: SharedValue<number> };

function TabButton({ label, index, progress, isFocused, onPress, onLongPress }: TabButtonProps) {
  const colors = useColors();
  // The label turns as the knob slides under it, not when the page settles.
  const tint = useAnimatedStyle(() => {
    const near = 1 - Math.min(1, Math.abs(progress.get() - index));
    return { color: interpolateColor(near, [0, 1], [colors.onDockSecondary, colors.onKnob]) };
  });
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      style={styles.tab}>
      <Animated.Text style={[styles.label, tint]}>{label}</Animated.Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pages: { flex: 1, overflow: 'hidden' },
  bar: {
    position: 'absolute',
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    padding: PAD,
    borderRadius: radius.pill,
  },
  knob: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    width: TAB_WIDTH,
    height: TAB_BAR_HEIGHT - PAD * 2,
    borderRadius: radius.pill,
  },
  tab: { width: TAB_WIDTH, height: TAB_BAR_HEIGHT - PAD * 2, justifyContent: 'center', alignItems: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: 15 },
});
