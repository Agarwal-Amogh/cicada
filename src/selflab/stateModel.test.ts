import { describe, expect, it } from '@jest/globals';

import { buildFeatures, coverage } from './features';
import { fitStateModel } from './stateModel';
import { generate, PLANTED } from './synthetic';

const syn = generate({ end: '2026-11-30' });
const { days } = buildFeatures(syn.entries, syn.signals);
const model = fitStateModel(days);
const est = (target: string, predictor: string) => model.coefficients.find((c) => c.target === target && c.predictor === predictor)!;

describe('state model on the synthetic 60 days', () => {
  it('builds one row per written day and leaves unsaid things missing', () => {
    expect(days).toHaveLength(60);
    const cov = coverage(days);
    expect(cov.sleep).toBe(1);
    expect(cov.energy!).toBeLessThan(1);
    expect(cov.energy!).toBeGreaterThan(0.6);
  });

  it('recovers the planted effects with the right sign', () => {
    // Print the comparison so the run doubles as the evaluation report.
    const lines = (Object.entries(PLANTED.B) as [string, Record<string, number>][]).flatMap(([t, row]) =>
      Object.entries(row).map(([p, v]) => `${t} <- ${p}: planted ${v}, fitted ${est(t, p).estimate} [${est(t, p).low}, ${est(t, p).high}]`),
    );
    console.log(lines.join('\n'));
    expect(est('energy', 'sleep').estimate).toBeGreaterThan(0.2);
    expect(est('energy', 'workload').estimate).toBeLessThan(-0.15);
    expect(est('stress', 'workload').estimate).toBeGreaterThan(0.4);
    expect(est('mood', 'social').estimate).toBeGreaterThan(0);
    expect(est('energy', 'exercise').supported).toBe(true);
    expect(est('stress', 'workload').supported).toBe(true);
  });

  it('beats the mean and yesterday baselines on held-out days', () => {
    console.log(model.evaluation.map((e) => `${e.target}: model ${e.maeModel} vs mean ${e.maeMean} vs yesterday ${e.maePersistence} (n=${e.n})`).join('\n'));
    expect(model.evaluation.filter((e) => e.beatsBaselines).length).toBeGreaterThanOrEqual(3);
    expect(model.status).toBe('validated');
  });

  it('says it cannot fit with only a week of writing', () => {
    const week = buildFeatures(syn.entries.slice(0, 7), syn.signals).days;
    const small = fitStateModel(week);
    expect(small.status).toBe('insufficient_data');
    expect(small.coefficients).toHaveLength(0);
  });

  it('is reproducible', () => {
    expect(fitStateModel(days).modelVersion).toBe(model.modelVersion);
  });
});
