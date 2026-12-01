import { afterAll, beforeEach, expect, jest, test } from '@jest/globals';
import { _resetTelemetry, flush, instrument, pendingEvents, record, track, trackSync } from './telemetry';

const DEVICE = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const okFetch = () => jest.fn(async () => ({ ok: true }) as Response);

beforeEach(() => _resetTelemetry({ url: 'http://laptop:8090/events', device: DEVICE }));
afterAll(() => _resetTelemetry({ url: null }));

const requests = () => pendingEvents().filter((e) => e.kind === 'request');

test('sends nothing when there is nowhere to send to', () => {
  _resetTelemetry({ url: null });
  record('store.listEntries', true, 5);
  expect(pendingEvents()).toHaveLength(0);
});

test('track records success, duration and passes the value through', async () => {
  const v = await track('mindmap.whatIf', async () => 42);
  expect(v).toBe(42);
  expect(requests()).toEqual([expect.objectContaining({ op: 'mindmap.whatIf', ok: true, kind: 'request' })]);
  expect(requests()[0].ms).toBeGreaterThanOrEqual(0);
});

test('track records a failure and rethrows', async () => {
  await expect(track('store.addEntry', async () => Promise.reject(new Error('disk full')))).rejects.toThrow('disk full');
  expect(requests()[0]).toMatchObject({ op: 'store.addEntry', ok: false });
});

test('track can call an answer that is not an answer a failure', async () => {
  await track('mindmap.askDays', async () => ({ days: [] }), () => false);
  expect(requests()[0].ok).toBe(false);
});

test('trackSync times synchronous work', () => {
  expect(trackSync('selflab.fit', () => 'lab')).toBe('lab');
  expect(requests()[0]).toMatchObject({ op: 'selflab.fit', ok: true });
});

test('instrument records every method call by name, never its arguments', async () => {
  const store = { listEntries: async () => ['secret entry'], fails: async (_: string) => Promise.reject(new Error('x')), n: 3 };
  const s = instrument(store, 'store');
  expect(await s.listEntries()).toEqual(['secret entry']);
  await expect(s.fails('dear diary')).rejects.toThrow();
  expect(s.n).toBe(3);
  const sent = JSON.stringify(pendingEvents());
  expect(sent).not.toMatch(/secret|diary/);
  expect(requests().map((e) => [e.op, e.ok])).toEqual([
    ['store.listEntries', true],
    ['store.fails', false],
  ]);
});

test('refuses operation names that look like free text', () => {
  record('I felt awful today', true);
  expect(requests()).toHaveLength(0);
});

test('flush posts only the six fields, and keeps events if the laptop is unreachable', async () => {
  record('store.getMeta', true, 1.234);
  const down = jest.fn(async () => {
    throw new Error('offline');
  });
  await flush(down as unknown as typeof fetch);
  expect(requests()).toHaveLength(1);

  const send = okFetch();
  await flush(send as unknown as typeof fetch);
  expect(pendingEvents()).toHaveLength(0);
  const [, init] = send.mock.calls[0] as unknown as [string, RequestInit];
  const body = JSON.parse(String(init.body));
  const req = body.find((e: { op: string }) => e.op === 'store.getMeta');
  expect(Object.keys(req).sort()).toEqual(['device', 'kind', 'ms', 'ok', 'op', 't']);
  expect(req).toMatchObject({ device: DEVICE, ms: 1.2 });
});
