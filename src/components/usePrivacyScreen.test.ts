import { describe, expect, it } from '@jest/globals';

import { captureAllowed } from './usePrivacyScreen';

describe('captureAllowed', () => {
  it('blocks screen capture unless a build explicitly allows it for recording a demo', () => {
    expect(captureAllowed(undefined)).toBe(false);
    expect(captureAllowed('')).toBe(false);
    expect(captureAllowed('true')).toBe(false);
    expect(captureAllowed('1')).toBe(true);
  });
});
