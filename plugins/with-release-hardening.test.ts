import { describe, expect, it } from '@jest/globals';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { releaseManifest, RELEASE_REMOVED } = require('./with-release-hardening') as {
  releaseManifest: () => string;
  RELEASE_REMOVED: string[];
};

describe('release hardening plugin', () => {
  it('removes INTERNET and drawing over other apps from release builds only', () => {
    expect(RELEASE_REMOVED).toEqual(['android.permission.INTERNET', 'android.permission.SYSTEM_ALERT_WINDOW']);
    const xml = releaseManifest();
    for (const p of RELEASE_REMOVED) {
      expect(xml).toContain(`<uses-permission android:name="${p}" tools:node="remove"/>`);
    }
  });
  it('declares the tools namespace the remove marker needs', () => {
    expect(releaseManifest()).toContain('xmlns:tools="http://schemas.android.com/tools"');
  });
});
