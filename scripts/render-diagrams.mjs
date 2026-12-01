// Преобразует SVG-диаграммы из docs/diagrams в PNG (для пояснительной записки).
// Запуск: node scripts/render-diagrams.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'diagrams');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ deviceScaleFactor: 2 });

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.svg'))) {
  const svg = fs.readFileSync(path.join(dir, file), 'utf8');
  const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  await page.setViewportSize({ width: Number(w), height: Number(h) });
  await page.goto(pathToFileURL(path.join(dir, file)).href);
  await page.screenshot({ path: path.join(dir, file.replace('.svg', '.png')) });
  console.log(`✔ ${file} → png`);
}
await browser.close();
