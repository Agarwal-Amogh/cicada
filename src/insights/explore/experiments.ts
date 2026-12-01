// Personal experiments: the weekly letter suggests one small change ("phone
// out of the bedroom for a week"). Here the user can start it, and Cicada
// compares the experiment days with the same number of days just before, and
// keeps what the user says about how it went. Stored in the encrypted store's
// meta table as JSON, so no schema change. The comparison is a hint, not proof:
// a week is a small sample and the UI should say so.
import { addDays } from '@/domain/dates';
import type { DayKey, EntryWithTags, HabitCheck } from '@/domain/types';

import type { JournalStore } from '@/data/store';

import { mean, round1 } from './days';
import { isJournal } from './kinds';

const KEY = 'experiments';
const MAX_TEXT = 300;
const MIN_DAYS_EACH_SIDE = 3;
const MIN_GAP = 0.5;

export type Felt = 'helped' | 'no-difference' | 'worse';
export type Experiment = {
  id: string;
  text: string;
  startDay: DayKey;
  /** How many days it runs (1..60). */
  days: number;
  /** Optional habit that is the experiment (its ticks count as doing it). */
  habitId: string | null;
  /** What the user said at the end, and an optional note. */
  felt: Felt | null;
  note: string | null;
};

const isDay = (v: unknown): v is DayKey => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const FELT: Felt[] = ['helped', 'no-difference', 'worse'];

/** Validates one stored or submitted experiment; returns null if it is not well formed. */
export function asExperiment(v: unknown): Experiment | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id || typeof o.text !== 'string' || !o.text.trim() || !isDay(o.startDay)) return null;
  if (typeof o.days !== 'number' || !Number.isInteger(o.days) || o.days < 1 || o.days > 60) return null;
  const felt = o.felt == null ? null : FELT.includes(o.felt as Felt) ? (o.felt as Felt) : undefined;
  if (felt === undefined) return null;
  return {
    id: o.id,
    text: o.text.trim().slice(0, MAX_TEXT),
    startDay: o.startDay,
    days: o.days,
    habitId: typeof o.habitId === 'string' ? o.habitId : null,
    felt,
    note: typeof o.note === 'string' && o.note.trim() ? o.note.trim().slice(0, MAX_TEXT) : null,
  };
}

export async function loadExperiments(store: Pick<JournalStore, 'getMeta'>): Promise<Experiment[]> {
  const raw = await store.getMeta(KEY);
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? list.map(asExperiment).filter((x): x is Experiment => x !== null) : [];
  } catch {
    return [];
  }
}

async function saveAll(store: Pick<JournalStore, 'setMeta'>, list: Experiment[]) {
  await store.setMeta(KEY, JSON.stringify(list));
}

/** Starts (or replaces, by id) an experiment. Throws on bad input. */
export async function saveExperiment(store: Pick<JournalStore, 'getMeta' | 'setMeta'>, input: Experiment): Promise<Experiment> {
  const clean = asExperiment(input);
  if (!clean) throw new Error('invalid experiment');
  const list = (await loadExperiments(store)).filter((x) => x.id !== clean.id);
  await saveAll(store, [...list, clean]);
  return clean;
}

/** Records how the user felt it went. */
export async function reportExperiment(store: Pick<JournalStore, 'getMeta' | 'setMeta'>, id: string, felt: Felt, note: string | null = null): Promise<void> {
  const list = await loadExperiments(store);
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error('no such experiment');
  await saveExperiment(store, { ...found, felt, note });
}

export async function deleteExperiment(store: Pick<JournalStore, 'getMeta' | 'setMeta'>, id: string): Promise<void> {
  await saveAll(store, (await loadExperiments(store)).filter((x) => x.id !== id));
}

// ---------- outcome ----------

export type ExperimentOutcome = {
  id: string;
  status: 'running' | 'finished';
  /** Days so far (or all of them when finished), and the same number of days just before. */
  during: { from: DayKey; to: DayKey; writtenDays: number; mood: number | null; energy: number | null };
  before: { from: DayKey; to: DayKey; writtenDays: number; mood: number | null; energy: number | null };
  /** Share of experiment days the linked habit was ticked, if there is one. */
  habitRate: number | null;
  verdict: 'better' | 'worse' | 'no clear change' | 'too little writing';
};

function windowOf(entries: EntryWithTags[], from: DayKey, to: DayKey) {
  const es = entries.filter((e) => isJournal(e) && e.day >= from && e.day <= to);
  const moods = es.flatMap((e) => (e.tags ? [e.tags.mood] : e.mood !== null ? [e.mood - 3] : []));
  const energies = es.flatMap((e) => (e.tags ? [e.tags.energy] : []));
  const r = (x: number | null) => (x === null ? null : round1(x));
  return { from, to, writtenDays: new Set(es.map((e) => e.day)).size, mood: r(mean(moods)), energy: r(mean(energies)) };
}

export function experimentOutcome(entries: EntryWithTags[], exp: Experiment, today: DayKey, checks: HabitCheck[] = []): ExperimentOutcome {
  const end = addDays(exp.startDay, exp.days - 1);
  const to = end < today ? end : today;
  const ran = Math.max(1, Math.round((Date.parse(to) - Date.parse(exp.startDay)) / 86_400_000) + 1);
  const during = windowOf(entries, exp.startDay, to);
  const before = windowOf(entries, addDays(exp.startDay, -ran), addDays(exp.startDay, -1));
  let habitRate: number | null = null;
  if (exp.habitId) {
    const done = new Set(checks.filter((c) => c.habitId === exp.habitId && c.day >= exp.startDay && c.day <= to).map((c) => c.day)).size;
    habitRate = Math.round((done / ran) * 100) / 100;
  }
  let verdict: ExperimentOutcome['verdict'] = 'too little writing';
  if (during.writtenDays >= MIN_DAYS_EACH_SIDE && before.writtenDays >= MIN_DAYS_EACH_SIDE && during.mood !== null && before.mood !== null) {
    const gap = during.mood - before.mood;
    verdict = gap >= MIN_GAP ? 'better' : gap <= -MIN_GAP ? 'worse' : 'no clear change';
  }
  return { id: exp.id, status: end < today ? 'finished' : 'running', during, before, habitRate, verdict };
}
