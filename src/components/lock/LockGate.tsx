import { StyleSheet, View } from 'react-native';

import { useData } from '@/data/DataProvider';
import { useColors } from '@/theme/tokens';

import { LockScreen } from './LockScreen';

// Covers the whole app until the journal is open. The screens underneath stay
// mounted (a half-written entry survives an auto-lock), but they have no store
// while locked, so nothing can be read or written.
export function LockGate() {
  const { lock } = useData();
  const colors = useColors();
  if (lock === 'open') return null;
  if (lock === 'checking') return <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, zIndex: 100, elevation: 100 }]} />;
  return <LockScreen />;
}
