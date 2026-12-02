// Замер покрытия кода тестами: сервер (node --test) и алгоритмические модули редактора (Vitest).
// Запуск: node scripts/coverage-report.mjs  →  docs/coverage-results.json
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cwd) => execSync('npm run coverage', {
  cwd, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'],
});

// Сервер: строка «all files | line % | branch % | funcs %» из отчёта node --test
const srv = run(path.join(root, 'server'));
const all = srv.match(/all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/);
if (!all) throw new Error('не найден итог покрытия сервера');
const srvPass = Number(srv.match(/ℹ pass (\d+)/)?.[1]);

// Клиент: сводка text-summary из Vitest
const cli = run(path.join(root, 'client'));
const pick = (name) => Number(cli.match(new RegExp(`${name}\\s*:\\s*([\\d.]+)%`))?.[1]);
const cliPass = Number(cli.match(/Tests\s+(\d+) passed/)?.[1]);

const result = {
  measuredAt: new Date().toISOString(),
  server: { scope: 'server/src (все модули сервера)', tests: srvPass, lines: +all[1], branches: +all[2], functions: +all[3] },
  editor: { scope: 'client/src/editor: filters, floodFill, transform, history, color', tests: cliPass, lines: pick('Lines'), branches: pick('Branches'), functions: pick('Functions'), statements: pick('Statements') },
};
for (const [k, v] of Object.entries(result)) {
  if (k === 'measuredAt') continue;
  for (const m of ['tests', 'lines', 'branches', 'functions']) if (!Number.isFinite(v[m])) throw new Error(`нет значения ${k}.${m}`);
}
fs.writeFileSync(path.join(root, 'docs', 'coverage-results.json'), JSON.stringify(result, null, 2));
console.log(`сервер: строки ${result.server.lines}%, ветвления ${result.server.branches}%, функции ${result.server.functions}%`);
console.log(`редактор: строки ${result.editor.lines}%, ветвления ${result.editor.branches}%, функции ${result.editor.functions}%`);
