import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * One phone event from Android's usage stats.
 * kind: 'on' | 'off' (screen became interactive / not), 'unlock' (keyguard
 * dismissed), 'resume' | 'pause' (an app came to / left the foreground).
 */
export type UsageEvent = { t: number; kind: 'on' | 'off' | 'unlock' | 'resume' | 'pause'; pkg?: string };

type Native = {
  hasPermission(): boolean;
  openSettings(): void;
  events(startMs: number, endMs: number): Promise<UsageEvent[]>;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('CicadaUsage') : null;

/** Whether the user has turned on usage access for Cicada in Settings. */
export function hasUsageAccess(): boolean {
  return native?.hasPermission() ?? false;
}

/** Opens Android's usage access settings, where the user turns it on. */
export function openUsageAccessSettings(): void {
  native?.openSettings();
}

/** Screen, unlock and app events between two moments. Empty without access. */
export async function usageEvents(startMs: number, endMs: number): Promise<UsageEvent[]> {
  if (!native || !native.hasPermission()) return [];
  return native.events(startMs, endMs);
}
