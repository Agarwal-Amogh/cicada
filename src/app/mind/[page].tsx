import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AskPage } from '@/components/mindmap/AskPage';
import { DecisionPage, WhatIfPage } from '@/components/mindmap/LabPages';
import { FittedPage, LoopPage, ManualPage, TimePage } from '@/components/mindmap/MorePages';
import { SystemPage } from '@/components/mindmap/SystemPage';
import { TomorrowPage } from '@/components/mindmap/TomorrowPage';
import { MorphScreen } from '@/components/morph/MorphScreen';
import { SlideScreen } from '@/components/morph/SlideScreen';
import { useMindMap } from '@/mindMap/mindMap';
import type { SystemId } from '@/mindMap/types';
import { useColors } from '@/theme/tokens';

const SYSTEMS: SystemId[] = ['emotion', 'cognition', 'rhythm'];

// A Mind map page (Decision 0020). Opened from a circle it grows out of it and
// shrinks back (Motion: `morph`); opened from a list row it slides in from the right.
export default function MindScreen() {
  const colors = useColors();
  // Starts (or reuses) the model fit, so a page opened straight from a link can answer too.
  useMindMap();
  const { page, sys, via } = useLocalSearchParams<{ page: string; sys?: string; via?: string }>();
  const start = SYSTEMS.includes(sys as SystemId) ? (sys as SystemId) : 'emotion';
  const body = (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {page === 'system' && <SystemPage start={start} />}
        {page === 'tomorrow' && <TomorrowPage />}
        {page === 'ask' && <AskPage />}
        {page === 'whatif' && <WhatIfPage />}
        {page === 'decide' && <DecisionPage />}
        {page === 'manual' && <ManualPage />}
        {page === 'loop' && <LoopPage />}
        {page === 'time' && <TimePage />}
        {page === 'fitted' && <FittedPage />}
      </View>
  );
  // From a list row it slides in from the right (Motion: `push`); from a
  // circle it grows out of the circle (Motion: `morph`).
  return via === 'slide' ? <SlideScreen>{body}</SlideScreen> : <MorphScreen color={colors.background}>{body}</MorphScreen>;
}
