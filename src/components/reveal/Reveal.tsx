import { Children, createContext, isValidElement, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import type { StyleProp, ViewProps, ViewStyle } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { curves, reveal } from '@/theme/motionCurves';

// Pages that build themselves as they arrive (Motion: `reveal`).
//
// A page (Journal, You) owns an `arrival` count on the UI thread, bumped each
// time the page starts coming into view. Every RevealView on it hides and
// plays its entrance again when the count changes, staggered by its place in
// the page, so the whole page grows in piece by piece without re-rendering
// (Motion rules 6 and 7). Pieces that mount later (data loading, a new
// section) play their entrance as they mount.

type Arrival = { arrival: SharedValue<number>; next: () => number };

const ArrivalContext = createContext<Arrival | null>(null);
// The same count as React state, for the few things that animate on the JS
// side (CountUp). Kept apart so a bump re-renders only those.
const ArrivalCountContext = createContext(1);

/** Gives a page its arrival count. `arrival` is bumped by whoever moves the page. */
export function RevealPage({ arrival, count, children }: { arrival: SharedValue<number>; count: number; children: ReactNode }) {
  const counter = useRef(0);
  const [value] = useState<Arrival>(() => ({ arrival, next: () => counter.current++ }));
  return (
    <ArrivalContext.Provider value={value}>
      <ArrivalCountContext.Provider value={count}>{children}</ArrivalCountContext.Provider>
    </ArrivalContext.Provider>
  );
}

/**
 * Starts the stagger again from the first step, for a part of a page that is
 * swapped as a whole (a You section). Key it by what it shows.
 */
export function RevealScope({ children }: { children: ReactNode }) {
  const parent = useContext(ArrivalContext);
  const counter = useRef(0);
  const [value] = useState<Arrival | null>(() =>
    parent ? { arrival: parent.arrival, next: () => counter.current++ } : null,
  );
  return <ArrivalContext.Provider value={value}>{children}</ArrivalContext.Provider>;
}

/** The page's arrival count, for JS-side animations that should replay with it. */
export function useArrivalCount() {
  return useContext(ArrivalCountContext);
}

type Variant = keyof typeof reveal;

/**
 * An Animated.View that plays its entrance when its page arrives. Without an
 * `index` it takes the next step on its page, in the order pieces mount.
 */
export function RevealView({
  variant = 'block',
  index,
  style,
  ...props
}: Omit<ViewProps, 'style'> & { variant?: Variant; index?: number; style?: StyleProp<ViewStyle> }) {
  const ctx = useContext(ArrivalContext);
  const reduced = useReducedMotion();
  const [step] = useState(() => index ?? ctx?.next() ?? 0);
  const cfg = reveal[variant];
  // Past the last step a piece is below the fold: it just shows (Motion: `reveal`).
  const still = reduced || step > cfg.maxSteps;
  const t = useSharedValue(still ? 1 : 0);
  const delay = cfg.delay + step * cfg.stagger;

  const play = () => {
    'worklet';
    t.set(0);
    t.set(withDelay(delay, withTiming(1, { duration: cfg.duration, easing: curves.out })));
  };

  // On a page: play each time it arrives, and on mount if it already has.
  useAnimatedReaction(
    () => (ctx ? ctx.arrival.get() : -1),
    (now, before) => {
      if (still || now === -1) return;
      if (before === null ? now > 0 : now !== before) play();
    },
  );
  // Off any page (a screen of the stack): play once on mount.
  useEffect(() => {
    if (!ctx && !still) {
      t.set(withDelay(delay, withTiming(1, { duration: cfg.duration, easing: curves.out })));
    }
    // Mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const anim = useAnimatedStyle(() => {
    if (still) return {};
    const v = t.get();
    if (variant === 'dot') return { opacity: v, transform: [{ scale: reveal.dot.scale + (1 - reveal.dot.scale) * v }] };
    if (variant === 'bar') return { opacity: v, transform: [{ scaleX: reveal.bar.scale + (1 - reveal.bar.scale) * v }] };
    return {
      opacity: v,
      transform: [
        { translateY: (1 - v) * reveal.block.rise },
        { scale: reveal.block.scale + (1 - reveal.block.scale) * v },
      ],
    };
  });

  return <Animated.View {...props} style={[style, anim]} />;
}

/** Wraps each child in a RevealView, so they arrive one after another in order. */
export function Stagger({ children }: { children: ReactNode }) {
  return (
    <>
      {Children.toArray(children).map((child, i) => (
        <RevealView key={isValidElement(child) && child.key != null ? child.key : i}>{child}</RevealView>
      ))}
    </>
  );
}
