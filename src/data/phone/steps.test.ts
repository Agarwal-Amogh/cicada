import { describe, expect, it, jest } from '@jest/globals';

import { stepsFrom } from './healthConnect';

// Hoisted above the import by Jest: the native Health Connect module is not needed for this pure helper.
jest.mock('react-native-health-connect', () => ({}));

describe('stepsFrom', () => {
  it('reads the total when a data source is behind it', () => {
    expect(stepsFrom({ COUNT_TOTAL: 2764, dataOrigins: ['com.sec.android.app.shealth'] })).toBe(2764);
    expect(stepsFrom({ COUNT_TOTAL: 0, dataOrigins: ['com.sec.android.app.shealth'] })).toBe(0);
  });
  it('treats a 0 with no data source as unknown, not "0 steps" (QA, 1 Dec 2026)', () => {
    expect(stepsFrom({ COUNT_TOTAL: 0, dataOrigins: [] })).toBeNull();
    expect(stepsFrom({ COUNT_TOTAL: 0 })).toBeNull();
  });
});
