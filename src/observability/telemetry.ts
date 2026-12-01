import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';

// Operational telemetry for the observability dashboard (wHACKiest Brownie Challenge 3).
//
// What leaves the phone, and nothing else: an operation name chosen in code (e.g.
// `store.addEntry`, `mindmap.whatIf`), whether it worked, how long it took in ms, when,
// and a random device id made on this phone. Never journal text, titles, tags, people,
// error messages or anything the user typed. The server rejects any other field.
//
// It only runs when there is somewhere to send to: a dev build (the laptop that serves
// the JS bundle also runs the dashboard) or EXPO_PUBLIC_TELEMETRY_URL. Release builds
// without that variable send nothing.

/** `request` is an operation with a duration; `view` is a screen opening; `presence` says the app is open. */
export type EventKind = 'request' | 'view' | 'presence';

export type TelemetryEvent = {
  op: string;
  kind: EventKind;
  ok: boolean;
  /** Duration in milliseconds, rounded to 0.1. Zero for views and presence. */
  ms: number;
  /** Epoch milliseconds when it finished. */
  t: number;
  device: string;
};

const DEVICE_KEY = 'telemetry.device';
const DASHBOARD_PORT = 8090;
const FLUSH_MS = 1000;
const PRESENCE_MS = 15_000;
/** Kept while the dashboard can't be reached; the oldest go first. */
const MAX_QUEUE = 500;
const OP = /^[a-z][a-zA-Z0-9._/[\]()-]{0,79}$/;

let queue: TelemetryEvent[] = [];
let device: string | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let presence: ReturnType<typeof setInterval> | null = null;
let sending = false;
let url: string | null | undefined;

/** Where events go, or null to send nothing. */
export function telemetryUrl(): string | null {
  if (url !== undefined) return url;
  const env = process.env.EXPO_PUBLIC_TELEMETRY_URL;
  if (env) return (url = env.replace(/\/$/, '') + '/events');
  // In a dev build, the bundle comes from Metro on the laptop (e.g. 192.168.137.1:8083);
  // the dashboard server runs on the same laptop.
  const host = __DEV__ ? Constants.expoConfig?.hostUri?.split(':')[0] : undefined;
  return (url = host ? `http://${host}:${DASHBOARD_PORT}/events` : null);
}

/** For tests. */
export function _resetTelemetry(opts: { url?: string | null; device?: string | null } = {}) {
  queue = [];
  device = opts.device ?? null;
  url = opts.url;
  sending = false;
  if (timer) clearInterval(timer);
  if (presence) clearInterval(presence);
  timer = presence = null;
}

export function pendingEvents(): readonly TelemetryEvent[] {
  return queue;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Records one finished operation. Never throws. */
export function record(op: string, ok: boolean, ms = 0, kind: EventKind = 'request') {
  if (!telemetryUrl() || !OP.test(op)) return;
  queue.push({ op, kind, ok, ms: Math.round(Math.max(0, ms) * 10) / 10, t: Date.now(), device: device ?? '' });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  start();
}

/** Times an async operation and records it; the result or error passes through unchanged. */
export async function track<T>(op: string, work: () => Promise<T>, isOk: (value: T) => boolean = () => true): Promise<T> {
  const t0 = now();
  try {
    const value = await work();
    record(op, safe(isOk, value), now() - t0);
    return value;
  } catch (e) {
    record(op, false, now() - t0);
    throw e;
  }
}

/** Times a synchronous operation and records it. */
export function trackSync<T>(op: string, work: () => T): T {
  const t0 = now();
  try {
    const value = work();
    record(op, true, now() - t0);
    return value;
  } catch (e) {
    record(op, false, now() - t0);
    throw e;
  }
}

function safe<T>(isOk: (v: T) => boolean, v: T) {
  try {
    return isOk(v);
  } catch {
    return false;
  }
}

/** Wraps every method of an object so each call is recorded as `<prefix>.<method>`. */
export function instrument<T extends object>(target: T, prefix: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      const value = Reflect.get(obj, key, receiver);
      if (typeof value !== 'function' || typeof key !== 'string') return value;
      return (...args: unknown[]) => {
        const t0 = now();
        try {
          const out = value.apply(obj, args);
          if (out && typeof (out as Promise<unknown>).then === 'function') {
            return (out as Promise<unknown>).then(
              (v) => {
                record(`${prefix}.${key}`, true, now() - t0);
                return v;
              },
              (e) => {
                record(`${prefix}.${key}`, false, now() - t0);
                throw e;
              },
            );
          }
          record(`${prefix}.${key}`, true, now() - t0);
          return out;
        } catch (e) {
          record(`${prefix}.${key}`, false, now() - t0);
          throw e;
        }
      };
    },
  });
}

async function deviceId(): Promise<string> {
  if (device) return device;
  try {
    let id = await SecureStore.getItemAsync(DEVICE_KEY);
    if (!id) {
      id = Crypto.randomUUID();
      await SecureStore.setItemAsync(DEVICE_KEY, id);
    }
    device = id;
  } catch {
    device = Crypto.randomUUID();
  }
  return device;
}

/** Sends what is queued. Events that can't be delivered stay queued for the next try. */
export async function flush(send: typeof fetch = fetch): Promise<void> {
  const target = telemetryUrl();
  if (!target || sending || !queue.length) return;
  sending = true;
  const id = await deviceId();
  const batch = queue.map((e) => ({ ...e, device: e.device || id }));
  queue = [];
  try {
    const res = await send(target, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(batch) });
    if (!res.ok) throw new Error(String(res.status));
  } catch {
    queue = [...batch, ...queue].slice(-MAX_QUEUE);
  } finally {
    sending = false;
  }
}

function start() {
  if (timer) return;
  timer = setInterval(() => void flush(), FLUSH_MS);
  // While the app is in the foreground, a heartbeat lets the dashboard count it as active.
  const beat = () => AppState.currentState === 'active' && record('app.presence', true, 0, 'presence');
  presence = setInterval(beat, PRESENCE_MS);
  beat();
}
