// Формирует Postman-коллекцию (формат v2.1) из спецификации OpenAPI.
// Запуск: node scripts/openapi-to-postman.mjs  →  docs/RasterLab.postman_collection.json
// Запрос «Вход» автоматически сохраняет JWT в переменную коллекции {{token}}.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from '../server/node_modules/yaml/dist/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = YAML.parse(fs.readFileSync(path.join(root, 'server', 'openapi.yaml'), 'utf8'));

// Примеры тел запросов (PNG 1×1 в формате data URL)
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const bodies = {
  'POST /auth/register': { email: 'new.user@rasterlab.local', username: 'newuser', password: 'secret123' },
  'POST /auth/login': { email: 'admin@rasterlab.local', password: 'admin123' },
  'POST /images': { title: 'Моя работа', description: 'Создано через Postman', categoryId: 1, tags: ['тест'], isPublic: true, imageData: PNG, thumbData: PNG },
  'PUT /images/{id}': { title: 'Новое название', isPublic: false },
  'POST /categories': { name: 'Портрет' },
  'PUT /categories/{id}': { name: 'Портреты' },
  'PATCH /admin/users/{id}': { isBlocked: true },
};
const queryExamples = { search: '', categoryId: '', tag: '', sort: 'new', page: '1', limit: '12' };

const folders = new Map();
for (const [p, ops] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(ops)) {
    if (method === 'parameters') continue;
    const key = `${method.toUpperCase()} ${p}`;
    // Изменение/удаление — над созданными в этой же коллекции записями, чтение — над seed-данными
    const idFor = {
      'PUT /images/{id}': '{{imageId}}', 'DELETE /images/{id}': '{{imageId}}',
      'PUT /categories/{id}': '{{categoryId}}', 'DELETE /categories/{id}': '{{categoryId}}',
      'PATCH /admin/users/{id}': '{{newUserId}}', 'DELETE /admin/users/{id}': '{{newUserId}}',
    };
    const urlPath = p.replace(/\{(\w+)\}/g, () => idFor[key] || '1');
    const query = (op.parameters || []).filter((x) => x.in === 'query')
      .map((x) => ({ key: x.name, value: queryExamples[x.name] ?? '', disabled: !queryExamples[x.name] }));
    const item = {
      name: op.summary,
      request: {
        method: method.toUpperCase(),
        header: [],
        url: {
          raw: `{{baseUrl}}${urlPath}${query.length ? `?${query.filter((q) => !q.disabled).map((q) => `${q.key}=${q.value}`).join('&')}` : ''}`,
          host: ['{{baseUrl}}'],
          path: urlPath.split('/').filter(Boolean),
          ...(query.length ? { query } : {}),
        },
        description: `${key}${op.description ? `\n\n${op.description}` : ''}`,
        ...(op.security ? { auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] } } : { auth: { type: 'noauth' } }),
      },
    };
    if (bodies[key]) {
      item.request.header.push({ key: 'Content-Type', value: 'application/json' });
      item.request.body = { mode: 'raw', raw: JSON.stringify(bodies[key], null, 2), options: { raw: { language: 'json' } } };
    }
    const expected = p.endsWith('/like') ? 200 : ({ POST: 201, DELETE: 204 }[method.toUpperCase()] ?? 200);
    const save = {
      'POST /auth/register': 'pm.collectionVariables.set("newUserId", body.user.id);',
      'POST /auth/login': 'pm.collectionVariables.set("token", body.token);',
      'POST /images': 'pm.collectionVariables.set("imageId", body.id);',
      'POST /categories': 'pm.collectionVariables.set("categoryId", body.id);',
    }[key];
    const exec = [`pm.test("Статус ${key === 'POST /auth/login' || key === 'POST /images/{id}/like' ? 200 : expected}", () => pm.response.to.have.status(${key === 'POST /auth/login' || key === 'POST /images/{id}/like' ? 200 : expected}));`];
    if (save) exec.push('const body = pm.response.json();', save);
    item.event = [{ listen: 'test', script: { type: 'text/javascript', exec } }];
    const tag = op.tags?.[0] || 'Other';
    if (!folders.has(tag)) folders.set(tag, []);
    folders.get(tag).push(item);
  }
}

const tagNames = Object.fromEntries((spec.tags || []).map((t) => [t.name, t.description]));
const collection = {
  info: {
    name: 'RasterLab API',
    description: `${spec.info.description}\n\nПорядок работы: запустите коллекцию целиком (Run collection) на тестовых данных (npm run seed). «Регистрация» создаёт нового пользователя, «Вход» сохраняет JWT администратора в {{token}}; созданные работа, категория и пользователь затем изменяются и удаляются. В каждом запросе проверяется код ответа.`,
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000/api' },
    { key: 'token', value: '' },
    { key: 'imageId', value: '' },
    { key: 'categoryId', value: '' },
    { key: 'newUserId', value: '' },
  ],
  item: [...folders].map(([tag, items]) => ({
    name: `${tag} — ${tagNames[tag] || ''}`,
    // Удаление — в конце папки, после остальных операций
    item: [...items.filter((i) => i.request.method !== 'DELETE' || i.request.url.raw.endsWith('/like')),
      ...items.filter((i) => i.request.method === 'DELETE' && !i.request.url.raw.endsWith('/like'))],
  })),
};

const out = path.join(root, 'docs', 'RasterLab.postman_collection.json');
fs.writeFileSync(out, JSON.stringify(collection, null, 2));
console.log(`Postman-коллекция: ${out} (${[...folders.values()].flat().length} запросов)`);
