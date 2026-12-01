import type { ReactNode } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { riseIn, sinkOut } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';
import { radius, space, useColors } from '@/theme/tokens';

// A card that rises above the bottom bar (the reader's day dock, its ···
// menu, the writing screen's ideas). Render it only while open: it rises in
// and sinks away on its own (riseIn / sinkOut), still with reduce motion.
export function FloatingPane({ bottom, children, style }: { bottom: number; children: ReactNode; style?: ViewStyle }) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  return (
    <Animated.View
      entering={reduceMotion ? undefined : riseIn()}
      exiting={reduceMotion ? undefined : sinkOut}
      style={[styles.pane, { bottom, backgroundColor: colors.surface, borderColor: colors.line, shadowColor: colors.shadow }, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pane: {
    position: 'absolute',
    left: space.sm + 2,
    right: space.sm + 2,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.md,
    elevation: 12,
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    zIndex: 5,
  },
});
