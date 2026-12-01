import { usePreventRemove } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { type MorphOrigin, takeMorphOrigin } from '@/components/morph/origin';
import { morph, morphLanding, reduceFade } from '@/theme/motionCurves';

// A screen that grows out of what was tapped and shrinks back into it
// (Motion: `morph`). The + grows as a circle until it covers the screen; a
// card grows into the full page. Leaving by any route (Back, a close button,
// saving, deleting) plays it in reverse first, then the screen goes.
//
// Only a plain shape moves (Motion rule 16: the card shape is an absolute,
// childless view, so its frame can animate without a layout pass). The page
// itself fades in once the shape has mostly grown, and out first on the way back.
//
// The route needs `presentation: 'transparentModal'` and `animation: 'none'`,
// so the screen under it stays visible while the shape grows.
export function MorphScreen({ color, children }: { color: string; children: ReactNode }) {
  const { width: W, height: H } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [origin] = useState<MorphOrigin>(
    () =>
      takeMorphOrigin() ?? {
        // Opened from somewhere with no origin: grow gently from the middle.
        x: W * 0.06,
        y: H * 0.06,
        width: W * 0.88,
        height: H * 0.88,
        radius: 24,
        color,
        shape: 'card',
      },
  );
  const p = useSharedValue(0);
  const [leaving, setLeaving] = useState(false);
  // Set while shrinking home, on the UI thread.
  const closing = useSharedValue(false);
  const repeatRef = useRef<(() => void) | null>(null);
  // Lets the screen go, once: from the landing below, or the spring's end.
  const release = () => {
    const repeat = repeatRef.current;
    repeatRef.current = null;
    repeat?.();
  };

  useEffect(() => {
    p.set(reduced ? withTiming(1, reduceFade.in) : withSpring(1, morph.open));
  }, [p, reduced]);

  // Any way of leaving is held until the shape has shrunk back, then repeated.
  usePreventRemove(!leaving, ({ repeat }) => {
    repeatRef.current = repeat;
    setLeaving(true);
    Keyboard.dismiss();
    closing.set(true);
    const done = () => {
      'worklet';
      scheduleOnRN(release);
    };
    p.set(reduced ? withTiming(0, reduceFade.out, done) : withSpring(0, morph.close, done));
  });

  // The circle: a disc big enough to cover the screen from the +'s centre,
  // scaled down to the + at the start. Uniform scale keeps it round.
  const cx = origin.x + origin.width / 2;
  const cy = origin.y + origin.height / 2;
  const reach = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
  const disc = reach * 2;
  const startScale = origin.width / disc;

  // The shape has landed when it is within half a pixel of the card or the +:
  // let the screen go then, not after the spring's last, invisible creep.
  // Measured in pixels, since 2% of a screen-sized move is still a visible jump.
  const span =
    origin.shape === 'circle'
      ? disc - origin.width
      : Math.max(W - origin.width, H - origin.height, origin.x, origin.y);
  const landedAt = morphLanding.releasePx / Math.max(1, span);
  useAnimatedReaction(
    () => closing.get() && p.get() <= landedAt,
    (landed, was) => {
      if (landed && !was) scheduleOnRN(release);
    },
  );

  // Plain numbers and strings for the worklets below: the origin also holds
  // React elements (the face, the cover), which can't be copied to the UI
  // thread, and copying them each frame logged warnings and cost time.
  const { x: oX, y: oY, width: oW, height: oH, radius: oRadius, color: oColor, border: oBorder, shape: oShape } = origin;

  const shell = useAnimatedStyle(() => {
    const v = p.get();
    const backgroundColor = interpolateColor(v, [0, 0.5], [oColor, color]);
    if (reduced) return { backgroundColor: color, opacity: v };
    if (oShape === 'circle') {
      return {
        backgroundColor,
        transform: [{ scale: interpolate(v, [0, 1], [startScale, 1]) }],
      };
    }
    return {
      backgroundColor,
      // The card's hairline edge, melting into the page as it grows.
      borderColor: oBorder ? interpolateColor(v, [0, 0.5], [oBorder, color]) : 'transparent',
      left: interpolate(v, [0, 1], [oX, 0]),
      top: interpolate(v, [0, 1], [oY, 0]),
      width: interpolate(v, [0, 1], [oW, W]),
      height: interpolate(v, [0, 1], [oH, H]),
      borderRadius: interpolate(v, [0, 1], [oRadius, 0]),
    };
  });

  // The tapped thing's face (the card's words, the + mark) rides on the shape:
  // in the card's top-left corner as its frame grows or closes around it, or
  // at the centre of the circle. It shows while the shape is near the thing's
  // size, so the shape grows out of the thing and lands as the thing itself.
  const face = useAnimatedStyle(() => {
    const v = p.get();
    const opacity = interpolate(v, [0, morphLanding.face], [1, 0], Extrapolation.CLAMP);
    if (oShape === 'circle') return { opacity };
    return {
      opacity,
      transform: [
        { translateX: interpolate(v, [0, 1], [oX, 0]) },
        { translateY: interpolate(v, [0, 1], [oY, 0]) },
      ],
    };
  });

  // The things over the card where it lives (dock, +, fade) stay on top of
  // it while it is near its own size, and give way as it grows.
  const cover = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, morphLanding.face], [1, 0], Extrapolation.CLAMP),
  }));

  // The page shows once the shape has mostly covered the screen, settling in
  // from just under full size; on the way back it goes first.
  const page = useAnimatedStyle(() => {
    const v = p.get();
    if (reduced) return { opacity: v };
    return {
      opacity: interpolate(v, [0.5, 0.95], [0, 1], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(v, [0.5, 1], [0.97, 1], Extrapolation.CLAMP) }],
    };
  });

  return (
    <View style={StyleSheet.absoluteFill}>
      {origin.shape === 'circle' && !reduced ? (
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', width: disc, height: disc, borderRadius: disc / 2, left: cx - disc / 2, top: cy - disc / 2 },
            shell,
          ]}
        />
      ) : (
        // The card's frame is animated, so it is pinned by its top left only.
        <Animated.View
          pointerEvents="none"
          style={[reduced ? StyleSheet.absoluteFill : [styles.card, { borderWidth: origin.border ? StyleSheet.hairlineWidth : 0 }], shell]}
        />
      )}
      {origin.face && !reduced && (
        <Animated.View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[
            styles.face,
            { width: origin.width, height: origin.height },
            origin.shape === 'circle' && { left: origin.x, top: origin.y },
            face,
          ]}>
          {origin.face}
        </Animated.View>
      )}
      {origin.cover && !reduced && (
        <Animated.View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[StyleSheet.absoluteFill, cover]}>
          {origin.cover}
        </Animated.View>
      )}
      <Animated.View
        style={[StyleSheet.absoluteFill, page]}
        pointerEvents={leaving ? 'none' : 'auto'}
        importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={leaving}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute' },
  face: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
});
