import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let db = null;

/** Открывает (или возвращает уже открытое) соединение с БД и применяет схему. */
export function getDb() {
  if (db) return db;
  if (config.dbFile !== ':memory:') {
    fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
  }
  db = new DatabaseSync(config.dbFile);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  // Встроенные lower()/LIKE/NOCASE в SQLite не учитывают регистр только для латиницы,
  // поэтому для регистронезависимого поиска по кириллице регистрируем свою функцию.
  db.function('ulower', { deterministic: true }, (s) => (s == null ? null : String(s).toLowerCase()));
  migrate(db);
  return db;
}

/** Применяет SQL-схему (идемпотентно: все операторы с IF NOT EXISTS). */
export function migrate(database) {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  database.exec(schema);
}

/** Выполняет функцию в транзакции; при ошибке изменения откатываются. */
export function transaction(fn) {
  const database = getDb();
  database.exec('BEGIN');
  try {
    const result = fn(database);
    database.exec('COMMIT');
    return result;
  } catch (err) {
    database.exec('ROLLBACK');
    throw err;
  }
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}
