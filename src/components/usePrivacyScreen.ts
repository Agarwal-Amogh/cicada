import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { useEffect } from 'react';

const KEY = 'cicada-privacy';

/**
 * True only for a build made to record a demo (EXPO_PUBLIC_ALLOW_SCREEN_CAPTURE=1).
 * Every other build blocks screen capture.
 */
export function captureAllowed(flag: string | undefined = process.env.EXPO_PUBLIC_ALLOW_SCREEN_CAPTURE): boolean {
  return flag === '1';
}

/**
 * Journal text must not show up in screenshots, screen recordings or the
 * recent-apps thumbnail. On Android this sets FLAG_SECURE on the app's window.
 */
export function usePrivacyScreen() {
  useEffect(() => {
    if (captureAllowed()) return;
    preventScreenCaptureAsync(KEY).catch(() => {});
    return () => {
      allowScreenCaptureAsync(KEY).catch(() => {});
    };
  }, []);
}
