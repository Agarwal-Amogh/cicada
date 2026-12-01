// Run with: npm run test:dashboard   (kept out of Jest: plain node --test)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { percentile, snapshot, validEvent } from './metrics.mjs';

const NOW = 1_800_000_000_000;
const dev = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const ev = (o) => ({ op: 'store.listEntries', kind: 'request', ok: true, ms: 10, t: NOW - 1000, device: dev, ...o });

test('refuses events with extra fields or free text', () => {
  assert.equal(validEvent(ev({}), NOW), true);
  assert.equal(validEvent({ ...ev({}), body: 'dear diary' }, NOW), false);
  assert.equal(validEvent(ev({ op: 'I felt sad today' }), NOW), false);
  assert.equal(validEvent(ev({ device: 'Shashwat' }), NOW), false);
  assert.equal(validEvent(ev({ kind: 'other' }), NOW), false);
  assert.equal(validEvent(ev({ ms: -1 }), NOW), false);
});

test('percentile uses nearest rank', () => {
  const s = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentile(s, 95), 95);
  assert.equal(percentile([7], 95), 7);
  assert.equal(percentile([], 95), null);
});

test('snapshot derives the four metrics from events', () => {
  const other = 'ffffffff-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const events = [
    ev({ t: NOW - 10 * 60_000, device: other }), // old: outside every window
    ev({ ms: 10 }),
    ev({ ms: 30, ok: false, op: 'mindmap.whatIf' }),
    ev({ ms: 0, kind: 'view', op: 'screen.write' }),
    ev({ ms: 0, kind: 'presence', op: 'app.presence' }),
  ];
  const s = snapshot(events, NOW);
  assert.equal(s.requestsLastMinute, 3); // two requests and one view; presence is not a request
  assert.equal(s.failedWindow, 1);
  assert.equal(s.errorRate, 1 / 3);
  assert.equal(s.avgMs, 20); // views carry no latency
  assert.equal(s.p95Ms, 30);
  assert.equal(s.activeDevices, 1);
  assert.equal(s.devicesSeen, 2);
  assert.equal(s.perMinute.reduce((n, r) => n + r.ok + r.failed, 0), 4); // the old one is still inside 30 minutes
  assert.equal(s.ops.find((o) => o.op === 'mindmap.whatIf').failed, 1);
});

test('an empty server shows zeros, not made-up numbers', () => {
  const s = snapshot([], NOW);
  assert.equal(s.requestsLastMinute, 0);
  assert.equal(s.avgMs, null);
  assert.equal(s.activeDevices, 0);
});
