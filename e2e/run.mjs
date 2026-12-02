// E2E-тесты ключевых сценариев RasterLab + снятие скриншотов для отчёта.
// Запуск: приложение должно работать на BASE_URL (по умолчанию http://localhost:3000),
// затем: node e2e/run.mjs
// Используется playwright-core с установленным в системе браузером Microsoft Edge.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || 'http://localhost:3000';
// E2E_OUT — каталог для скриншотов и результатов (по умолчанию docs/ проекта)
const OUT = process.env.E2E_OUT ? path.resolve(process.env.E2E_OUT) : path.resolve(__dirname, '..', 'docs');
const SHOTS = path.join(OUT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
async function step(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`  ✔ ${name} (${Date.now() - t0} мс)`);
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - t0, error: e.message });
    console.log(`  ✖ ${name}: ${e.message}`);
  }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'ru-RU', deviceScaleFactor: 1 });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(e.message));

const stamp = Date.now().toString(36);
const newUser = { email: `e2e_${stamp}@test.local`, username: `e2e_${stamp}`, password: 'e2epass123' };

async function login(email, password) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', password);
  await page.click('button:has-text("Войти")');
}

async function drag(box, from, to, steps = 12) {
  await page.mouse.move(box.x + from[0] * box.width, box.y + from[1] * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + to[0] * box.width, box.y + to[1] * box.height, { steps });
  await page.mouse.up();
}

console.log(`E2E: ${BASE}`);

await step('Гость открывает галерею', async () => {
  await page.goto(BASE);
  await page.waitForSelector('.card');
  const n = await page.locator('.card').count();
  assert(n >= 6, `ожидалось ≥ 6 карточек, найдено ${n}`);
  await shot(page, '01-gallery');
});

await step('Набросок на главной открывается в редакторе', async () => {
  const box = await page.locator('.sketch canvas').boundingBox();
  await page.click('.sketch-swatch[aria-label="Краплак"]');
  await drag(box, [0.1, 0.2], [0.4, 0.3]);
  await page.click('button:has-text("Продолжить в редакторе")');
  await page.waitForURL('**/editor');
  await page.waitForSelector('.toast-info:has-text("черновик")');
  assert((await page.locator('.toast-error').count()) === 0, 'ошибка при восстановлении черновика');
  // красный штрих из наброска должен оказаться на холсте редактора
  const red = await page.evaluate(() => {
    const c = document.querySelector('.canvas-holder canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 80 && d[i + 2] < 80) return true;
    return false;
  });
  assert(red, 'набросок не перенесён в редактор');
  await page.evaluate(() => localStorage.removeItem('rasterlab.draft'));
  await page.goto(BASE);
  await page.waitForSelector('.card');
});

await step('Поиск и фильтр по тегу', async () => {
  await page.fill('.search', 'закат');
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 1);
  await shot(page, '02-search');
  await page.goto(`${BASE}/?tag=узор`);
  await page.waitForSelector('.chip-active');
  const n = await page.locator('.card').count();
  assert(n === 2, `по тегу «узор» ожидалось 2 работы, найдено ${n}`);
});

await step('Гость не видит приватную работу и не попадает в админку', async () => {
  const res = await page.request.get(`${BASE}/api/images/4`);
  assert(res.status() === 404, `приватная работа вернула ${res.status()}`);
  await page.goto(`${BASE}/admin`);
  await page.waitForURL('**/login');
});

await step('Вход: страница авторизации', async () => {
  await page.goto(`${BASE}/login`);
  await page.locator('details.demo-hint').evaluate((d) => { d.open = true; });
  await shot(page, '03-login');
});

await step('Регистрация: клиентская валидация', async () => {
  await page.goto(`${BASE}/register`);
  await page.fill('input[type=email]', 'not-an-email');
  await page.fill('input[autocomplete=username]', 'ab');
  await page.locator('input[type=password]').nth(0).fill('123');
  await page.locator('input[type=password]').nth(1).fill('321');
  await page.click('button:has-text("Зарегистрироваться")');
  const errors = await page.locator('.field-error').count();
  assert(errors === 4, `ожидалось 4 ошибки, найдено ${errors}`);
  await shot(page, '04-register-validation');
});

await step('Регистрация нового пользователя', async () => {
  await page.fill('input[type=email]', newUser.email);
  await page.fill('input[autocomplete=username]', newUser.username);
  await page.locator('input[type=password]').nth(0).fill(newUser.password);
  await page.locator('input[type=password]').nth(1).fill(newUser.password);
  const left = await page.locator('.field-error').count();
  assert(left === 0, `после исправления полей осталось ${left} сообщений об ошибках`);
  await shot(page, '04a-register-filled');
  await page.click('button:has-text("Зарегистрироваться")');
  await page.waitForURL('**/editor');
  await page.waitForSelector('.user-name');
});

let savedId;
await step('Редактор: рисование кистью, фигурами, заливка, текст', async () => {
  await page.evaluate(() => localStorage.removeItem('rasterlab.draft'));
  await page.goto(`${BASE}/editor`);
  await page.waitForSelector('.editor .overlay');
  await page.waitForSelector('.stage-loading', { state: 'detached' });
  const box = await page.locator('.overlay').boundingBox();
  // фон-градиент из прямоугольника и заливки
  await page.keyboard.press('r');
  await page.click('.seg button:has-text("Заливка")');
  await page.locator('.swatch-main input').fill('#ffd27a');
  await drag(box, [0, 0.62], [1, 1]);
  await page.locator('.swatch-main input').fill('#9ad0ff');
  await page.keyboard.press('g');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.2);
  // солнце
  await page.keyboard.press('o');
  await page.click('.seg button:has-text("Оба")');
  await page.locator('.swatch-main input').fill('#ff8c42');
  await page.locator('.swatch-second input').fill('#ffcf56');
  await drag(box, [0.62, 0.12], [0.82, 0.39]);
  // горы линиями
  await page.keyboard.press('b');
  await page.locator('.swatch-main input').fill('#3d5a80');
  await page.locator('.range input').first().fill('14');
  await page.mouse.move(box.x + box.width * 0.02, box.y + box.height * 0.62);
  await page.mouse.down();
  for (const [x, y] of [[0.18, 0.4], [0.3, 0.55], [0.45, 0.33], [0.6, 0.6], [0.75, 0.45], [0.98, 0.62]]) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 10 });
  }
  await page.mouse.up();
  // надпись
  await page.keyboard.press('t');
  await page.locator('.swatch-main input').fill('#1e2321');
  await page.mouse.click(box.x + box.width * 0.05, box.y + box.height * 0.08);
  await page.waitForSelector('.text-input');
  await page.waitForFunction(() => document.activeElement?.classList.contains('text-input'));
  await page.keyboard.type('RasterLab');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.text-input', { state: 'detached' });
  const undoEnabled = await page.locator('button[aria-label="Отменить"]').isEnabled();
  assert(undoEnabled, 'кнопка «Отменить» должна быть активна');
  await shot(page, '05-editor');
});

await step('Редактор: отмена и повтор (Ctrl+Z / Ctrl+Y)', async () => {
  const before = await page.evaluate(() => document.querySelector('canvas').toDataURL());
  await page.keyboard.press('Control+z');
  const undone = await page.evaluate(() => document.querySelector('canvas').toDataURL());
  await page.keyboard.press('Control+y');
  const redone = await page.evaluate(() => document.querySelector('canvas').toDataURL());
  assert(before !== undone && before === redone, 'undo/redo работают некорректно');
});

await step('Редактор: выделение и фильтр с предпросмотром', async () => {
  const box = await page.locator('.overlay').boundingBox();
  await page.keyboard.press('m');
  await drag(box, [0.55, 0.05], [0.95, 0.5]);
  await page.click('button:has-text("Пикселизация…")');
  await page.waitForSelector('.filter-box');
  await page.locator('.filter-box input[type=range]').fill('14');
  await page.waitForTimeout(150);
  await shot(page, '06-editor-filter');
  await page.click('.filter-box button:has-text("Применить")');
  await page.keyboard.press('Escape');
});

await step('Сохранение работы в облако (Create)', async () => {
  await page.keyboard.press('Control+s');
  await page.waitForSelector('.modal');
  await page.fill('.modal input:not([type=checkbox])', 'Закат в горах');
  await page.fill('.modal textarea', 'Работа создана автоматическим E2E-тестом.');
  await page.selectOption('.modal select', { label: 'Пейзаж' });
  await page.fill('.modal input[placeholder="пейзаж, закат"]', 'горы, закат, e2e');
  await shot(page, '07-save-dialog');
  await page.click('.modal-foot button:has-text("Сохранить")');
  await page.waitForURL(/\/editor\/\d+$/);
  savedId = Number(page.url().split('/').pop());
  assert(savedId > 0, 'не получен id работы');
});

await step('Карточка работы (Read) и отметка «нравится»', async () => {
  await page.goto(`${BASE}/images/${savedId}`);
  await page.waitForSelector('.image-info h1');
  assert((await page.textContent('.image-info h1')) === 'Закат в горах', 'неверное название');
  await page.click('button:has-text("Нравится")');
  await page.waitForSelector('.btn-like-on');
  await page.waitForTimeout(250);
  await shot(page, '08-image-page');
});

await step('Изменение свойств работы (Update)', async () => {
  await page.click('button:has-text("Свойства")');
  await page.fill('.modal input:not([type=checkbox])', 'Закат в горах (ред.)');
  await page.fill('.modal input[placeholder="пейзаж, закат"]', 'горы, закат, e2e, редактирование');
  await shot(page, '08a-update-dialog');
  await page.click('.modal-foot button:has-text("Сохранить")');
  await page.waitForFunction(() => document.querySelector('.image-info h1')?.textContent === 'Закат в горах (ред.)');
});

await step('Защита от XSS: HTML в названии выводится как текст', async () => {
  const payload = '<img src=x onerror="window.__xss=1">Пейзаж';
  const token = await page.evaluate(() => localStorage.getItem('rasterlab.token'));
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const res = await page.request.post(`${BASE}/api/images`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { title: payload, isPublic: true, imageData: png, thumbData: png },
  });
  assert(res.status() === 201, `работа не создана: ${res.status()}`);
  const { id } = await res.json();
  await page.goto(`${BASE}/images/${id}`);
  await page.waitForSelector('.image-info h1');
  const shown = await page.textContent('.image-info h1');
  const injected = await page.locator('.image-info img[src="x"]').count();
  const executed = await page.evaluate(() => window.__xss === 1);
  await page.request.delete(`${BASE}/api/images/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  assert(shown === payload, `название искажено: ${shown}`);
  assert(injected === 0 && !executed, 'HTML из названия попал в разметку страницы');
});

await step('Мои работы', async () => {
  await page.goto(`${BASE}/my`);
  await page.waitForSelector('.card');
  await shot(page, '09-my-works');
});

await step('Администратор: статистика', async () => {
  await page.click('button:has-text("Выйти")');
  await login('admin@rasterlab.local', 'admin123');
  await page.waitForURL(`${BASE}/`);
  await page.goto(`${BASE}/admin`);
  await page.waitForSelector('.stat');
  await shot(page, '10-admin-stats');
});

await step('Администратор: блокировка пользователя', async () => {
  await page.click('.tab:has-text("Пользователи")');
  await page.waitForSelector('.table tbody tr');
  await page.fill('.search', newUser.username);
  await page.waitForFunction((u) => {
    const rows = document.querySelectorAll('.table tbody tr');
    return rows.length === 1 && rows[0].textContent.includes(u);
  }, newUser.username);
  await page.click('.table tbody tr button:has-text("Заблокировать")');
  await page.waitForSelector('.table tbody tr .badge-red');
  await page.fill('.search', '');
  await page.waitForFunction(() => document.querySelectorAll('.table tbody tr').length > 2);
  await shot(page, '11-admin-users');
});

await step('Администратор: CRUD категорий', async () => {
  await page.click('.tab:has-text("Категории")');
  await page.fill('.inline-form input', 'Портрет');
  await page.click('.inline-form button');
  await page.waitForSelector('td:has-text("Портрет")');
  await shot(page, '12-admin-categories');
  page.once('dialog', (d) => d.accept());
  await page.locator('tr:has(td:has-text("Портрет")) .btn-danger').click();
  await page.waitForSelector('td:has-text("Портрет")', { state: 'detached' });
});

await step('Администратор удаляет чужую работу (Delete)', async () => {
  await page.goto(`${BASE}/images/${savedId}`);
  page.once('dialog', (d) => d.accept());
  await page.click('.image-info button:has-text("Удалить")');
  await page.waitForURL(`${BASE}/`);
  await page.waitForSelector('.toast-success');
  // Доказательство удаления: карточка работы больше не открывается
  await page.goto(`${BASE}/images/${savedId}`);
  await page.waitForSelector('h1:has-text("Работа не найдена")');
  await shot(page, '12a-delete-result');
  const res = await page.request.get(`${BASE}/api/images/${savedId}`);
  assert(res.status() === 404, 'работа не удалена');
});

await step('Заблокированный пользователь не может войти', async () => {
  await page.click('button:has-text("Выйти")');
  await login(newUser.email, newUser.password);
  await page.waitForSelector('.alert-error');
  const text = await page.textContent('.alert-error');
  assert(text.includes('заблокирована'), `неожиданное сообщение: ${text}`);
  await shot(page, '13-blocked-login');
});

await step('Документация API (Swagger UI)', async () => {
  await page.goto(`${BASE}/api/docs/`);
  await page.waitForSelector('.opblock', { timeout: 15000 });
  await shot(page, '14-swagger');
});

await step('Мобильная версия', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE);
  await page.waitForSelector('.card');
  await shot(page, '15-mobile-gallery');
  await page.goto(`${BASE}/editor`);
  await page.waitForSelector('.editor .overlay');
  await page.waitForSelector('.stage-loading', { state: 'detached' });
  await page.waitForTimeout(300);
  await shot(page, '16-mobile-editor');
});

await step('Нет необработанных ошибок JavaScript', async () => {
  assert(consoleErrors.length === 0, consoleErrors.join('; '));
});

await browser.close();

const passed = results.filter((r) => r.ok).length;
console.log(`\nИтого: ${passed}/${results.length} сценариев пройдено`);
fs.writeFileSync(path.join(OUT, 'e2e-results.json'), JSON.stringify(results, null, 2));
process.exit(passed === results.length ? 0 : 1);
