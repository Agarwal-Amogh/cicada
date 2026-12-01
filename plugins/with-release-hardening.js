// Release builds can't reach the network: Cicada promises that nothing leaves
// the phone, and with INTERNET removed Android itself enforces that. Debug
// (development) builds keep it, because they load code from the dev server.
// Drawing over other apps (SYSTEM_ALERT_WINDOW) comes from Expo's defaults
// and is never used, so release builds drop it too.
//
// Android merges src/release/AndroidManifest.xml into release builds only;
// tools:node="remove" takes the permission out of the merged manifest.

const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const RELEASE_REMOVED = ['android.permission.INTERNET', 'android.permission.SYSTEM_ALERT_WINDOW'];

function releaseManifest() {
  const lines = RELEASE_REMOVED.map((p) => `  <uses-permission android:name="${p}" tools:node="remove"/>`);
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<!-- Written by plugins/with-release-hardening.js. Release builds only. -->',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">',
    ...lines,
    '</manifest>',
    '',
  ].join('\n');
}

function withReleaseHardening(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const dir = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'release');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), releaseManifest());
      return mod;
    },
  ]);
}

module.exports = withReleaseHardening;
module.exports.releaseManifest = releaseManifest;
module.exports.RELEASE_REMOVED = RELEASE_REMOVED;
