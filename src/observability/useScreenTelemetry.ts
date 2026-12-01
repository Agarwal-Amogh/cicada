import { useSegments } from 'expo-router';
import { useEffect } from 'react';

import { record } from './telemetry';

/**
 * Records each screen opened as `screen.<route>`, using the route pattern
 * (e.g. `screen.entry/[id]`), never the id or anything on the screen.
 */
export function useScreenTelemetry() {
  const segments = useSegments() as string[];
  const route = segments.filter((s) => !s.startsWith('(')).join('/') || 'journal';
  useEffect(() => {
    record(`screen.${route}`, true, 0, 'view');
  }, [route]);
}
