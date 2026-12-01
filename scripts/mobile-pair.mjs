// Склеивает два мобильных скриншота в одно изображение для отчёта.
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'screenshots');
const url = (f) => pathToFileURL(path.join(dir, f)).href;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 860, height: 884 } });
const html = path.join(dir, '_pair.html');
fs.writeFileSync(html, `<body style="margin:0;background:#fff;display:flex;gap:40px;padding:20px 20px;">
  <img src="${url('15-mobile-gallery.png')}" style="width:390px;border:1px solid #ccc">
  <img src="${url('16-mobile-editor.png')}" style="width:390px;border:1px solid #ccc"></body>`);
await page.goto(pathToFileURL(html).href);
await page.waitForLoadState('load');
await page.screenshot({ path: path.join(dir, '_mobile-pair.png') });
fs.unlinkSync(html);
await browser.close();
console.log('✔ _mobile-pair.png');
