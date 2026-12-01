// Module 5, emotional persistence. For a concern you keep writing about, test the
// candidate I(t) = I0 e^(-lambda t), fitted as log I = log I0 - lambda t by least
// squares over its repeated mentions; half-life ln2 / lambda. Fitted only with 3+
// mentions of non-zero intensity. Silence is not recovery: a concern that simply
// stops being mentioned stays "open (last seen ...)", and only an explicit
// "made peace with it" closes it.
import { mean, round } from './maths';
import type { DayFeatures, Mention, Meta, Status } from './types';

export type Concern = {
  name: string;
  mentions: { day: string; intensity: number; quote: string; entryId: string }[];
  firstDay: string;
  lastDay: string;
  /** Separate stretches of mentions (a gap over 5 days starts a new one). */
  episodes: number;
  kind: 'fading' | 'recurring' | 'one-off' | 'unclear';
  lambda: number | null;
  halfLifeDays: number | null;
  /** R^2 of the log-linear fit. */
  fit: number | null;
  resolvedOn: string | null;
  /** Things present between mentions where the intensity dropped, vs where it didn't. */
  easedWith: { activity: string; drops: number; of: number }[];
};
export type Persistence = Meta & { concerns: Concern[] };

const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);

export function persistence(mentions: Mention[], days: DayFeatures[], modelVersion = 'm5'): Persistence {
  const byName = new Map<string, Mention[]>();
  for (const m of mentions) if (m.kind === 'concern') byName.set(m.name, [...(byName.get(m.name) ?? []), m]);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const concerns: Concern[] = [];
  for (const [name, ms] of byName) {
    const sorted = [...ms].sort((a, b) => a.day.localeCompare(b.day));
    const resolved = sorted.find((m) => m.value === 0);
    const felt = sorted.filter((m) => m.value > 0);
    if (!felt.length) continue;
    let episodes = 1;
    for (let i = 1; i < felt.length; i++) if (daysBetween(felt[i - 1].day, felt[i].day) > 5) episodes++;
    let lambda: number | null = null;
    let fit: number | null = null;
    if (felt.length >= 3 && episodes === 1) {
      const t = felt.map((m) => daysBetween(felt[0].day, m.day));
      const y = felt.map((m) => Math.log(m.value));
      const tm = mean(t);
      const ym = mean(y);
      const sxx = t.reduce((a, v) => a + (v - tm) ** 2, 0);
      if (sxx > 0) {
        const slope = t.reduce((a, v, i) => a + (v - tm) * (y[i] - ym), 0) / sxx;
        const ssTot = y.reduce((a, v) => a + (v - ym) ** 2, 0);
        const ssRes = y.reduce((a, v, i) => a + (v - (ym + slope * (t[i] - tm))) ** 2, 0);
        fit = ssTot > 0 ? round(1 - ssRes / ssTot) : null;
        lambda = round(-slope, 3);
      }
    }
    const kind: Concern['kind'] = felt.length === 1 ? 'one-off' : episodes > 1 || (lambda !== null && lambda <= 0.02) ? 'recurring' : lambda !== null && lambda > 0.02 && (fit ?? 0) >= 0.5 ? 'fading' : 'unclear';
    const easedWith = (['rest', 'exercise', 'social'] as const).map((a) => {
      let drops = 0;
      let of = 0;
      for (let i = 1; i < felt.length; i++) {
        const between = days.filter((d) => d.day > felt[i - 1].day && d.day <= felt[i].day);
        if (!between.some((d) => byDay.get(d.day)?.values[a] === 1)) continue;
        of++;
        if (felt[i].value < felt[i - 1].value) drops++;
      }
      return { activity: a, drops, of };
    }).filter((x) => x.of >= 2);
    concerns.push({
      name,
      mentions: sorted.map((m) => ({ day: m.day, intensity: m.value, quote: m.quote, entryId: m.entryId })),
      firstDay: felt[0].day,
      lastDay: felt[felt.length - 1].day,
      episodes,
      kind,
      lambda: kind === 'fading' ? lambda : null,
      halfLifeDays: kind === 'fading' && lambda ? round(Math.log(2) / lambda, 1) : null,
      fit,
      resolvedOn: resolved?.day ?? null,
      easedWith,
    });
  }
  concerns.sort((a, b) => b.mentions.length - a.mentions.length);
  const status: Status = concerns.some((c) => c.lambda !== null) ? 'exploratory' : 'insufficient_data';
  return {
    concerns,
    status,
    n: concerns.reduce((a, c) => a + c.mentions.length, 0),
    modelVersion,
    limitations: [
      'Not mentioning something later does not mean it stopped mattering; only "made peace with it" closes a concern.',
      'Intensity comes from words like "really", "still" and "a bit", so it is rough.',
      'Decay is fitted only with 3+ mentions in one stretch.',
    ],
  };
}
