import {
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';

import { addDays, startOfDay } from '@/domain/dates';
import type { DayKey } from '@/domain/types';

import type { HealthDay } from './phoneDays';

// Health Connect: steps from the phone (Samsung Health or Google Fit write
// them there), and sleep and resting heart rate when a watch provides them.
// Read only. Nothing is written back.

const WANTED = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'SleepSession' },
  { accessType: 'read', recordType: 'RestingHeartRate' },
] as const;

export type HealthStatus = 'unavailable' | 'needs-update' | 'not-connected' | 'connected';

let ready: Promise<boolean> | null = null;
const init = () => (ready ??= initialize().catch(() => false));

export async function healthStatus(): Promise<HealthStatus> {
  try {
    const sdk = await getSdkStatus();
    if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'unavailable';
    if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needs-update';
    if (!(await init())) return 'unavailable';
    const granted = await getGrantedPermissions();
    return granted.some((p) => 'recordType' in p && p.recordType === 'Steps') ? 'connected' : 'not-connected';
  } catch {
    return 'unavailable';
  }
}

/** Shows Health Connect's own permission screen. Returns whether steps were allowed. */
export async function connectHealth(): Promise<boolean> {
  if (!(await init())) return false;
  const granted = await requestPermission([...WANTED]);
  return granted.some((p) => 'recordType' in p && p.recordType === 'Steps');
}

/**
 * Steps from a Health Connect total. Health Connect answers 0 both for a day with no steps and for
 * a day it has no data about; with no data source behind the total, it is unknown (null), not 0.
 */
export function stepsFrom(result: { COUNT_TOTAL?: number | null; dataOrigins?: string[] }): number | null {
  if (!result.dataOrigins?.length) return null;
  return result.COUNT_TOTAL ?? null;
}

/** One day's steps, watch sleep and resting heart rate. Missing parts are null. */
export async function healthDay(day: DayKey): Promise<HealthDay> {
  const start = startOfDay(day);
  const end = startOfDay(addDays(day, 1));
  const range = { operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() };
  const out: HealthDay = { steps: null, sleepMinutes: null, bedAt: null, wakeAt: null, restingHeartRate: null };

  try {
    out.steps = stepsFrom(await aggregateRecord({ recordType: 'Steps', timeRangeFilter: range }));
  } catch {}

  try {
    // The night that ended this morning: sessions ending between midnight and noon.
    const night = {
      operator: 'between' as const,
      startTime: new Date(start.getTime() - 12 * 3600_000).toISOString(),
      endTime: new Date(start.getTime() + 12 * 3600_000).toISOString(),
    };
    const { records } = await readRecords('SleepSession', { timeRangeFilter: night });
    const longest = records
      .map((r) => ({ bed: Date.parse(r.startTime), wake: Date.parse(r.endTime) }))
      .filter((r) => r.wake >= start.getTime())
      .sort((a, b) => b.wake - b.bed - (a.wake - a.bed))[0];
    if (longest) {
      out.bedAt = longest.bed;
      out.wakeAt = longest.wake;
      out.sleepMinutes = Math.round((longest.wake - longest.bed) / 60_000);
    }
  } catch {}

  try {
    const { records } = await readRecords('RestingHeartRate', { timeRangeFilter: range });
    if (records.length) out.restingHeartRate = Math.round(records.at(-1)!.beatsPerMinute);
  } catch {}

  return out;
}
