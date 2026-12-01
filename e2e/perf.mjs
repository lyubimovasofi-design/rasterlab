// Замер времени отклика API: среднее, медиана и 95-й перцентиль.
// Запуск при работающем сервере: node e2e/perf.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const N = Number(process.env.N) || 200;

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];

async function measure(name, fn, n = N) {
  await fn(); // прогрев
  const times = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    const res = await fn();
    times.push(performance.now() - t0);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    await res.arrayBuffer();
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((s, t) => s + t, 0) / times.length;
  const r = { name, n, avg: +avg.toFixed(2), p50: +percentile(times, 50).toFixed(2), p95: +percentile(times, 95).toFixed(2), max: +times.at(-1).toFixed(2) };
  console.log(`${name.padEnd(48)} avg ${r.avg} мс | p50 ${r.p50} | p95 ${r.p95} | max ${r.max}`);
  return r;
}

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'sofia@rasterlab.local', password: 'user123' }),
}).then((r) => r.json());
const auth = { Authorization: `Bearer ${login.token}` };

const results = [
  await measure('GET /api/images (галерея, 12 шт.)', () => fetch(`${BASE}/api/images`)),
  await measure('GET /api/images?search=…&sort=popular', () => fetch(`${BASE}/api/images?search=${encodeURIComponent('а')}&sort=popular`)),
  await measure('GET /api/images/1 (карточка)', () => fetch(`${BASE}/api/images/1`)),
  await measure('GET /api/images/1/thumb (PNG)', () => fetch(`${BASE}/api/images/1/thumb`)),
  await measure('GET /api/images/mine (JWT)', () => fetch(`${BASE}/api/images/mine`, { headers: auth })),
  await measure('GET /api/categories', () => fetch(`${BASE}/api/categories`)),
  await measure('POST /api/auth/login (bcrypt)', () => fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'sofia@rasterlab.local', password: 'user123' }),
  }), 10), // не более 30 попыток входа за 15 минут — срабатывает rate limiter
];

fs.writeFileSync(path.resolve(__dirname, '..', 'docs', 'perf-results.json'), JSON.stringify(results, null, 2));
