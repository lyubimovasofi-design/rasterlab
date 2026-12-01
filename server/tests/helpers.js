// Общая подготовка тестового окружения: БД в памяти и временное хранилище файлов.
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.NODE_ENV = 'test';
process.env.DB_FILE = ':memory:';
process.env.STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rasterlab-test-'));
process.env.BCRYPT_ROUNDS = '4';

const { createApp } = await import('../src/app.js');
const { getDb } = await import('../src/db/index.js');
const { encodePng } = await import('../src/utils/png.js');
const bcrypt = (await import('bcryptjs')).default;
const request = (await import('supertest')).default;

getDb();
export const app = createApp();
export const api = () => request(app);
export const storageDir = process.env.STORAGE_DIR;

/** PNG заданного размера в виде data URL. */
export function pngDataUrl(w = 8, h = 8, color = [255, 0, 0]) {
  return `data:image/png;base64,${encodePng(w, h, () => color).toString('base64')}`;
}

let counter = 0;
/** Регистрирует пользователя и возвращает { user, token }. */
export async function registerUser(prefix = 'user') {
  counter += 1;
  const res = await api()
    .post('/api/auth/register')
    .send({ email: `${prefix}${counter}@test.local`, username: `${prefix}${counter}`, password: 'secret123' });
  return res.body;
}

/** Создаёт администратора напрямую в БД и логинится им. */
export async function createAdmin() {
  counter += 1;
  const email = `admin${counter}@test.local`;
  getDb()
    .prepare("INSERT INTO users (email, username, password_hash, role_id) VALUES (?, ?, ?, 2)")
    .run(email, `admin${counter}`, bcrypt.hashSync('admin123', 4));
  const res = await api().post('/api/auth/login').send({ email, password: 'admin123' });
  return res.body;
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });

export async function createImage(token, overrides = {}) {
  const res = await api()
    .post('/api/images')
    .set(auth(token))
    .send({
      title: 'Тестовая работа',
      imageData: pngDataUrl(20, 10),
      thumbData: pngDataUrl(4, 2),
      isPublic: true,
      ...overrides,
    });
  return res;
}
