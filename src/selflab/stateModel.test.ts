import { describe, expect, it } from '@jest/globals';

import { buildFeatures, stateCoverage } from './features';
import { fitStateModel, structure } from './stateModel';
import { demoEnd, generate, PLANTED } from './synthetic';

const END = '2026-12-01';
const syn = generate({ end: END });
const { days } = buildFeatures(syn.entries, syn.signals);
const model = fitStateModel(days);
const est = (target: string, predictor: string) => model.coefficients.find((c) => c.target === target && c.predictor === predictor)!;

describe('coupled state model on the synthetic 60 days', () => {
  it('uses a Tuesday so the demo loader and the tests see the same journal', () => {
    expect(demoEnd(END)).toBe(END);
    expect(demoEnd('2026-12-06')).toBe(END);
  });

  it('builds the six-state vector per written day and leaves unsaid things missing', () => {
    expect(days).toHaveLength(60);
    const cov = stateCoverage(days);
    expect(cov.energy!).toBeGreaterThan(0.5);
    expect(cov.energy!).toBeLessThan(1);
    // Rhythm needs five earlier nights, so the first five days have none: no future data is used.
    expect(days.slice(0, 5).every((d) => d.state.rhythm === undefined)).toBe(true);
  });

  it('recovers the planted input effects with the right sign', () => {
    const lines = Object.entries(PLANTED.B).flatMap(([t, row]) => Object.entries(row ?? {}).map(([p, v]) => `${t} <- ${p}: planted ${v}, fitted ${est(t, p)?.estimate} [${est(t, p)?.low}, ${est(t, p)?.high}]`));
    console.log(lines.join('\n'));
    expect(est('energy', 'sleep').estimate).toBeGreaterThan(0.25);
    expect(est('energy', 'sleep').supported).toBe(true);
    expect(est('energy', 'workload').estimate).toBeLessThan(-0.15);
    expect(est('recovery', 'rest').estimate).toBeGreaterThan(0.2);
    expect(est('emotion', 'workload').estimate).toBeLessThan(0);
  });

  it('beats the mean, yesterday and 7-day-average baselines on held-out days for most states', () => {
    console.log(model.evaluation.map((e) => `${e.target}: model ${e.maeModel} | mean ${e.maeMean} | yesterday ${e.maePersistence} | 7-day ${e.maeMovingAverage} (n=${e.n})`).join('\n'));
    expect(model.evaluation.filter((e) => e.beatsBaselines).length).toBeGreaterThanOrEqual(3);
    expect(model.status).toBe('validated');
  });

  it('starts small: links between states are only added once there are enough days', () => {
    const early = structure(days.slice(0, 20), 40);
    expect(early.energy.filter((p) => p.startsWith('prev.'))).toEqual(['prev.energy']);
    expect(structure(days, 40).energy.filter((p) => p.startsWith('prev.')).length).toBe(6);
    expect(early.rhythm).not.toContain('sleep');
  });

  it('says it cannot fit with only a week of writing', () => {
    const small = fitStateModel(buildFeatures(syn.entries.slice(0, 7), syn.signals).days);
    expect(small.status).toBe('insufficient_data');
    expect(small.coefficients).toHaveLength(0);
  });

  it('is reproducible', () => {
    expect(fitStateModel(days).modelVersion).toBe(model.modelVersion);
  });
});
