import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

// Dev builds only. The scoring screen's code is required inside this __DEV__
// check, so release bundles leave it out entirely and the link just goes home.
const DevEval: ComponentType | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/DevEvalScreen').default
  : null;

export default function DevEvalRoute() {
  return DevEval ? <DevEval /> : <Redirect href="/" />;
}
