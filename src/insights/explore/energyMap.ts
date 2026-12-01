// Energy map: which people, triggers and habits come with energised days and
// which with drained ones. Emotions are left out on purpose: "energetic" comes
// with high energy by definition. Same bar as the pattern finder: enough days
// on both sides, a clear gap, and holding most of the time.
import type { DayKey, EntryWithTags } from '@/domain/types';

import type { HabitInput } from '../dailyRows';
import { type Day, type ItemKind, itemKind, mean, round1, writtenDays } from './days';

export type EnergyLink = {
  id: string;
  kind: ItemKind;
  label: string;
  /** Days it came up on (with an energy reading), and how many were on the expected side. */
  days: number;
  held: number;
  /** Average energy on those days and on the other written days, -2..2. */
  energy: number;
  otherEnergy: number;
  entryIds: string[];
};
export type EnergyMap = { energising: EnergyLink[]; draining: EnergyLink[] };

const MIN_DAYS = 3;
const MIN_GAP = 0.8;
const MIN_HELD = 0.66;

export function energyMap(entries: EntryWithTags[], from: DayKey, to: DayKey, habits?: HabitInput): EnergyMap {
  const days = writtenDays(entries, from, to, habits).filter((d) => d.energy !== null);
  const habitName = new Map((habits?.habits ?? []).map((h) => [h.id, h.name]));
  const ids = new Set(days.flatMap((d) => [...d.items]).filter((id) => itemKind(id) !== 'emotion'));

  const found: (EnergyLink & { strength: number })[] = [];
  for (const id of ids) {
    const inside = days.filter((d) => d.items.has(id));
    const outside = days.filter((d) => !d.items.has(id));
    if (inside.length < MIN_DAYS || outside.length < MIN_DAYS) continue;
    const a = mean(inside.map((d) => d.energy!))!;
    const b = mean(outside.map((d) => d.energy!))!;
    const gap = a - b;
    if (Math.abs(gap) < MIN_GAP) continue;
    const held = inside.filter((d: Day) => (gap > 0 ? d.energy! > b : d.energy! < b)).length;
    if (held / inside.length < MIN_HELD) continue;
    const value = id.slice(id.indexOf(':') + 1);
    const kind = itemKind(id);
    found.push({
      id,
      kind,
      label: kind === 'habit' ? (habitName.get(value) ?? value) : value,
      days: inside.length,
      held,
      energy: round1(a),
      otherEnergy: round1(b),
      entryIds: [...new Set(inside.flatMap((d) => d.receipts.get(id) ?? []))],
      strength: Math.abs(gap) * (held / inside.length) * Math.sqrt(inside.length),
    });
  }
  const strip = ({ strength: _, ...link }: EnergyLink & { strength: number }): EnergyLink => link;
  const byStrength = (x: { strength: number }, y: { strength: number }) => y.strength - x.strength;
  return {
    energising: found.filter((f) => f.energy > f.otherEnergy).sort(byStrength).map(strip),
    draining: found.filter((f) => f.energy < f.otherEnergy).sort(byStrength).map(strip),
  };
}
