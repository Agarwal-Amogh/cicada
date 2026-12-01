import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

// Dev builds only. The synthetic-data loader is required inside this __DEV__
// check, so release bundles leave it out and the link just goes home.
const DevLab: ComponentType | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/DevLabScreen').default
  : null;

export default function DevLabRoute() {
  return DevLab ? <DevLab /> : <Redirect href="/" />;
}
