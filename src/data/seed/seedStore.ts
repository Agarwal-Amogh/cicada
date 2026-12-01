import type { DayKey } from '@/domain/types';

import type { JournalStore } from '../store';
import { buildSeedMonth } from './seedMonth';

const SEEDED = 'seeded';

/** Fills an empty store with the sample month, once. Returns whether it seeded. */
export async function seedIfEmpty(store: JournalStore, today: DayKey): Promise<boolean> {
  if (await store.getMeta(SEEDED)) return false;
  const month = buildSeedMonth(today);
  await store.transaction(async () => {
    await store.upsertDays(month.days);
    for (const { entry, tags } of month.entries) {
      await store.addEntry(entry);
      await store.saveTags(entry.id, tags);
    }
    await writeHabits(store, month);
    await store.setMeta(SEEDED, today);
  });
  return true;
}

const SEEDED_HABITS = 'seeded-habits';

async function writeHabits(store: JournalStore, month: ReturnType<typeof buildSeedMonth>) {
  for (const h of month.habits) await store.addHabit(h);
  for (const c of month.checks) await store.setHabitCheck(c.habitId, c.day, true);
  await store.setMeta(SEEDED_HABITS, '1');
}

/**
 * Sample months seeded before habits existed get the sample habits too,
 * dated to the month they were seeded for, so the stories still line up.
 */
export async function seedHabitsIfMissing(store: JournalStore): Promise<boolean> {
  const seededOn = await store.getMeta(SEEDED);
  if (!seededOn || (await store.getMeta(SEEDED_HABITS))) return false;
  const month = buildSeedMonth(seededOn);
  await store.transaction(() => writeHabits(store, month));
  return true;
}
