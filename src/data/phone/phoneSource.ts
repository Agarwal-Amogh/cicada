import { usageEvents } from '../../../modules/cicada-usage';

import { addDays, daysBetween, startOfDay } from '@/domain/dates';
import type { DayKey, DaySignals } from '@/domain/types';

import type { SignalSource } from '../store';
import { healthDay, healthStatus } from './healthConnect';
import { phoneDay } from './phoneDays';

/**
 * The real phone as a signal source (ticket 09): screen events from usage
 * stats, steps and any watch data from Health Connect. Same shape as the
 * sample month, so the screens don't know which one they're showing.
 */
export function phoneSignalSource(): SignalSource {
  return {
    async readDays(from: DayKey, to: DayKey): Promise<DaySignals[]> {
      const now = Date.now();
      // From 9 PM the evening before the first day, for that first night's sleep.
      const events = await usageEvents(startOfDay(from).getTime() - 3 * 3600_000, Math.min(now, startOfDay(addDays(to, 1)).getTime()));
      const health = (await healthStatus()) === 'connected';
      const rows: DaySignals[] = [];
      for (const day of daysBetween(from, to)) {
        rows.push(phoneDay(day, events, health ? await healthDay(day) : null, now));
      }
      return rows;
    },
  };
}
