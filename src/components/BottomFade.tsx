import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useColors } from '@/theme/tokens';

// The soft fade behind the dock (Board 4 mockup), so cards scroll away under
// it instead of colliding with it. A plain gradient: blurring a scrolling
// list every frame stutters on Android (Motion rule 17).
export function BottomFade({ height, color }: { height: number; color?: string }) {
  const colors = useColors();
  const c = color ?? colors.background;
  return (
    <View pointerEvents="none" style={[styles.wrap, { height }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c} stopOpacity={0} />
            <Stop offset="0.7" stopColor={c} stopOpacity={0.92} />
            <Stop offset="1" stopColor={c} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
