// Pure maths for the observability dashboard: events in, numbers out.
// Every number shown on the dashboard comes from here, and every input is an
// event the Cicada app sent after a real operation finished on the phone.

export const ACTIVE_MS = 60_000; // a device counts as active if it was heard from in the last minute
export const LATENCY_WINDOW_MS = 5 * 60_000;
export const ERROR_WINDOW_MS = 5 * 60_000;
export const HISTORY_MINUTES = 30;

const OP = /^[a-z][a-zA-Z0-9._/[\]()-]{0,79}$/;
const DEVICE = /^[0-9a-fA-F-]{8,64}$/;
const KINDS = new Set(['request', 'view', 'presence']);
const FIELDS = ['op', 'kind', 'ok', 'ms', 't', 'device'];

/** Checks one incoming event. Anything with extra fields or free text is refused. */
export function validEvent(e, now = Date.now()) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
  const keys = Object.keys(e);
  if (keys.length !== FIELDS.length || !FIELDS.every((k) => keys.includes(k))) return false;
  return (
    typeof e.op === 'string' && OP.test(e.op) &&
    KINDS.has(e.kind) &&
    typeof e.ok === 'boolean' &&
    typeof e.ms === 'number' && Number.isFinite(e.ms) && e.ms >= 0 && e.ms < 600_000 &&
    typeof e.t === 'number' && Math.abs(e.t - now) < 24 * 3_600_000 &&
    typeof e.device === 'string' && DEVICE.test(e.device)
  );
}

/** Nearest-rank percentile of an ascending array. */
export function percentile(sorted, p) {
  if (!sorted.length) return null;
  const i = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, i))];
}

const round = (x) => (x === null ? null : Math.round(x * 10) / 10);
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * The dashboard's numbers at time `now`.
 * Requests are operations and screen opens; presence heartbeats only count toward active devices.
 */
export function snapshot(events, now = Date.now()) {
  const requests = events.filter((e) => e.kind !== 'presence');
  const timed = requests.filter((e) => e.kind === 'request');
  const lastMinute = requests.filter((e) => e.t > now - 60_000);
  const errWindow = requests.filter((e) => e.t > now - ERROR_WINDOW_MS);
  const latWindow = timed.filter((e) => e.t > now - LATENCY_WINDOW_MS).map((e) => e.ms).sort((a, b) => a - b);
  const failedWindow = errWindow.filter((e) => !e.ok).length;
  const active = new Set(events.filter((e) => e.t > now - ACTIVE_MS).map((e) => e.device));

  const first = Math.floor(now / 60_000) - HISTORY_MINUTES + 1;
  const perMinute = Array.from({ length: HISTORY_MINUTES }, (_, i) => ({ minute: (first + i) * 60_000, ok: 0, failed: 0 }));
  for (const e of requests) {
    const slot = perMinute[Math.floor(e.t / 60_000) - first];
    if (!slot) continue;
    if (e.ok) slot.ok++;
    else slot.failed++;
  }

  const byOp = new Map();
  for (const e of requests) {
    if (e.t <= now - LATENCY_WINDOW_MS) continue;
    const o = byOp.get(e.op) ?? { op: e.op, kind: e.kind, count: 0, failed: 0, ms: [] };
    o.count++;
    if (!e.ok) o.failed++;
    if (e.kind === 'request') o.ms.push(e.ms);
    byOp.set(e.op, o);
  }
  const ops = [...byOp.values()]
    .map((o) => {
      const s = o.ms.sort((a, b) => a - b);
      return { op: o.op, kind: o.kind, count: o.count, failed: o.failed, avgMs: round(mean(s)), p95Ms: round(percentile(s, 95)) };
    })
    .sort((a, b) => b.count - a.count);

  return {
    now,
    requestsLastMinute: lastMinute.length,
    totalRequests: requests.length,
    totalFailed: requests.filter((e) => !e.ok).length,
    failedWindow,
    requestsWindow: errWindow.length,
    errorRate: errWindow.length ? failedWindow / errWindow.length : 0,
    avgMs: round(mean(latWindow)),
    p95Ms: round(percentile(latWindow, 95)),
    timedWindow: latWindow.length,
    activeDevices: active.size,
    devicesSeen: new Set(events.map((e) => e.device)).size,
    perMinute,
    ops,
    recent: requests.slice(-40).reverse().map((e) => ({ op: e.op, kind: e.kind, ok: e.ok, ms: e.ms, t: e.t, device: e.device.slice(0, 6) })),
  };
}
