import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

const env = process.env;

export const config = {
  env: env.NODE_ENV || 'development',
  port: Number(env.PORT) || 3000,
  // Адрес, на котором слушает сервер; за обратным прокси (nginx) — 127.0.0.1
  host: env.HOST || undefined,
  // Число доверенных прокси перед приложением (nginx на сервере — 1)
  trustProxy: Number(env.TRUST_PROXY) || 0,
  // Путь к файлу SQLite. ":memory:" используется в тестах.
  dbFile: env.DB_FILE || path.join(ROOT_DIR, 'data', 'rasterlab.db'),
  // Каталог, где лежат PNG-файлы изображений и миниатюр
  storageDir: env.STORAGE_DIR || path.join(ROOT_DIR, 'storage'),
  jwtSecret: env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: Number(env.BCRYPT_ROUNDS) || 10,
  // Максимальный размер тела запроса (изображение передаётся в base64)
  maxBodySize: env.MAX_BODY_SIZE || '15mb',
  corsOrigin: env.CORS_ORIGIN || 'http://localhost:5173',
  clientDist: path.resolve(ROOT_DIR, '..', 'client', 'dist'),
};

if (config.env === 'production' && config.jwtSecret === 'dev-only-secret-change-me') {
  throw new Error('В production необходимо задать переменную окружения JWT_SECRET');
}
