import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

// Dev builds and the demo build only (EXPO_PUBLIC_DEMO=1 at build time). The
// synthetic-data loader is required inside this check, so ordinary release
// bundles leave it out and the link just goes home.
const DevLab: ComponentType | null = __DEV__ || process.env.EXPO_PUBLIC_DEMO === '1'
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/DevLabScreen').default
  : null;

export default function DevLabRoute() {
  return DevLab ? <DevLab /> : <Redirect href="/" />;
}
