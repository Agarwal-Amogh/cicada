import { describe, expect, it } from '@jest/globals';

import type { EntryWithTags, Tags } from '@/domain/types';
import { thenAndNow } from './evolution';
import { letGo, letGoId, loadLetGo } from './letGo';
import { repeatedThemes, stem } from './themes';

const t = (mood: number, emotions: string[] = [], triggers: string[] = []): Tags => ({ mood, energy: 0, emotions, triggers, people: [], tagger: 'rules' });
let n = 0;
const e = (day: string, body: string, tags: Tags = t(0)): EntryWithTags => ({ id: `e${++n}`, createdAt: n, day, title: null, body, mood: null, source: 'user', tags });
const nov = (d: number) => `2026-11-${String(d).padStart(2, '0')}`;
const oct = (d: number) => `2026-10-${String(d).padStart(2, '0')}`;

describe('word folding in themes', () => {
  it('folds forms of a word together', () => {
    expect(['ran', 'run', 'runs', 'running'].map(stem)).toEqual(['run', 'run', 'run', 'run']);
    expect(['class', 'classes', 'focus', 'studied'].map(stem)).toEqual(['class', 'classe', 'focus', 'study']);
  });
  it('counts ran / run / running as one topic, shown in its most used spelling', () => {
    const themes = repeatedThemes([e(nov(1), 'went for a run'), e(nov(2), 'ran 5 km'), e(nov(3), 'running again'), e(nov(4), 'another run')], nov(1), nov(30));
    expect(themes.map((x) => [x.phrase, x.days])).toContainEqual(['run', 4]);
  });
});

describe('thenAndNow', () => {
  it('needs six written days on each side', () => {
    expect(thenAndNow([e(nov(1), 'x')], nov(1), nov(30))).toBeNull();
  });
  it('compares two months, quoting a real entry from each', () => {
    const entries = [
      ...[1, 2, 3, 4, 5, 6].map((d) => e(oct(d), d === 2 ? 'Too much to do. Again.' : 'Assignments and a lab report due.', t(-1, ['overwhelmed'], ['deadline']))),
      ...[1, 2, 3, 4, 5, 6].map((d) => e(nov(d), d === 3 ? 'Took a proper break today. Felt good.' : 'Slow walk after class, then reading.', t(1, ['calm'], ['health']))),
    ];
    const r = thenAndNow(entries, oct(1), nov(30))!;
    expect(r.then).toMatchObject({ label: 'October', feeling: 'overwhelmed', mood: -1, quote: { text: 'Too much to do.' } });
    expect(r.now).toMatchObject({ label: 'November', feeling: 'calm', mood: 1, quote: { text: 'Slow walk after class, then reading.' } });
    expect(r.sentence).toBe("You're writing more about health and less about deadline.");
    expect(r.line).toHaveLength(12);
  });
  it('with one month, compares its earlier and later halves', () => {
    const entries = [...Array(12)].map((_, i) => e(nov(i + 1), 'x', t(i < 6 ? -1 : 1, [i < 6 ? 'tired' : 'happy'])));
    const r = thenAndNow(entries, nov(1), nov(30))!;
    expect([r.then.label, r.now.label]).toEqual(['Early November', 'Late November']);
    expect(r.sentence).toBe('You feel happy more often lately.');
  });
});

describe('letGo', () => {
  it('remembers what the user let go, and survives bad storage', async () => {
    const m = new Map<string, string>();
    const s = { getMeta: async (k: string) => m.get(k) ?? null, setMeta: async (k: string, v: string) => void m.set(k, v) };
    await letGo(s, letGoId('worry', 'family'));
    expect(await loadLetGo(s)).toEqual(new Set(['worry|family|']));
    m.set('let-go', 'nope');
    expect(await loadLetGo(s)).toEqual(new Set());
  });
});
