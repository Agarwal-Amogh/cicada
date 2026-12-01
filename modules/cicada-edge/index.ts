import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

type Native = {
  keepRightEdge(top: number, height: number, width: number): void;
  release(): void;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('CicadaEdge') : null;

/**
 * Keeps a strip of the right edge (in points, from the top) for the app, so a
 * swipe in from there is the app's and not Android's Back. No-op elsewhere.
 */
export function keepRightEdge(top: number, height: number, width: number) {
  native?.keepRightEdge(top, height, width);
}

/** Gives the right edge back to Android's Back gesture. */
export function releaseRightEdge() {
  native?.release();
}
