// Выгружает текущие данные БД в виде SQL-скрипта INSERT (docs/sql/seed.sql).
// Запуск после npm run seed: node scripts/export-seed-sql.mjs
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(path.join(root, 'server', 'data', 'rasterlab.db'), { readOnly: true });
const tables = ['categories', 'users', 'images', 'tags', 'image_tags', 'likes'];

const q = (v) => (v === null ? 'NULL' : typeof v === 'number' || typeof v === 'bigint' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
let out = '-- Тестовые (seed) данные RasterLab. Сгенерировано scripts/export-seed-sql.mjs\n';
out += '-- Пароли: admin123 (admin), user123 (остальные); хранятся только bcrypt-хеши.\n';
out += '-- PNG-файлы изображений создаются скриптом npm run seed в каталоге server/storage.\n\nBEGIN;\n';
for (const t of tables) {
  const rows = db.prepare(`SELECT * FROM ${t}`).all();
  if (!rows.length) continue;
  out += `\n-- ${t}\n`;
  const cols = Object.keys(rows[0]);
  for (const r of rows) out += `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map((c) => q(r[c])).join(', ')});\n`;
}
out += '\nCOMMIT;\n';
fs.mkdirSync(path.join(root, 'docs', 'sql'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'sql', 'seed.sql'), out);
fs.copyFileSync(path.join(root, 'server', 'src', 'db', 'schema.sql'), path.join(root, 'docs', 'sql', 'schema.sql'));
console.log('docs/sql/schema.sql и docs/sql/seed.sql обновлены');
