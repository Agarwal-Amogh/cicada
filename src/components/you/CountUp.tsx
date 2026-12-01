import { useEffect, useState } from 'react';
import { Text, type TextStyle } from 'react-native';

import { useArrivalCount } from '@/components/reveal/Reveal';
import { countUp } from '@/theme/motionCurves';
import { useReduceMotion } from '@/theme/useReduceMotion';

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

// A number that counts up when it first appears, and again each time its
// page arrives (Decision 0013, from the "kept" video). Only this small Text re-renders while it counts, never
// the screen (Motion rule 7). Reduce motion shows the final value at once.
export function CountUp({ value, style, format }: { value: number; style?: TextStyle | TextStyle[]; format?: (n: number) => string }) {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(0);
  const arrival = useArrivalCount();
  useEffect(() => {
    // Not seen yet (a page still out of view): wait at zero.
    if (reduceMotion || arrival === 0) return;
    let frame = 0;
    const t0 = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / countUp.duration);
      setShown(Math.round(value * easeOut(p)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduceMotion, arrival]);
  return (
    <Text style={[{ fontVariant: ['tabular-nums'] }, style]} accessibilityLabel={String(value)}>
      {format ? format(reduceMotion ? value : shown) : reduceMotion ? value : shown}
    </Text>
  );
}
