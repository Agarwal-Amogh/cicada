// Cicada observability server: receives the app's telemetry and serves the live dashboard.
//   npm run dashboard        (or: node observability/server.mjs)
// Phone -> POST /events (JSON array). Browser -> GET / (dashboard), GET /stream (live, SSE), GET /api/metrics.
// No dependencies. Events are kept in memory and appended to observability/data/events.jsonl.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { snapshot, validEvent } from './metrics.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 8090);
const DATA = process.env.DATA_DIR ?? join(here, 'data');
const LOG = join(DATA, 'events.jsonl');
const KEEP = 50_000;

mkdirSync(DATA, { recursive: true });
const parse = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
};
let events = existsSync(LOG)
  ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map(parse).filter((e) => e && validEvent(e, e.t))
  : [];
events = events.slice(-KEEP);

const clients = new Set();
const push = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
const broadcast = () => {
  if (!clients.size) return;
  const s = snapshot(events);
  for (const c of clients) push(c, s);
};
// Once a second, so windows slide forward even when nothing new arrives.
setInterval(broadcast, 1000);

function receive(req, res) {
  let body = '';
  req.on('data', (c) => {
    body += c;
    if (body.length > 512_000) req.destroy();
  });
  req.on('end', () => {
    const batch = parse(body);
    if (!Array.isArray(batch)) return res.writeHead(400).end('expected a JSON array');
    const now = Date.now();
    // Copy only the six known fields; validEvent already refuses anything else.
    const good = batch.filter((e) => validEvent(e, now)).map(({ op, kind, ok, ms, t, device }) => ({ op, kind, ok, ms, t, device }));
    if (good.length) {
      events.push(...good);
      events.sort((a, b) => a.t - b.t);
      if (events.length > KEEP) events = events.slice(-KEEP);
      appendFileSync(LOG, good.map((e) => JSON.stringify(e)).join('\n') + '\n');
      broadcast();
    }
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ accepted: good.length, rejected: batch.length - good.length }));
  });
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  if (req.method === 'POST' && url.pathname === '/events') return receive(req, res);
  if (req.method === 'GET' && url.pathname === '/stream') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    clients.add(res);
    push(res, snapshot(events));
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/api/metrics') {
    return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(snapshot(events)));
  }
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }).end(readFileSync(join(here, 'dashboard.html')));
  }
  res.writeHead(404).end('not found');
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`Cicada observability dashboard: http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  also at http://${ip}:${PORT}  (phone posts to /events)`);
  console.log(`${events.length} earlier events loaded from ${LOG}`);
});
