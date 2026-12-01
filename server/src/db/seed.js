// Заполнение БД тестовыми данными: npm run seed
// ВНИМАНИЕ: очищает существующие данные.
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { getDb, closeDb, transaction } from './index.js';
import { config } from '../config.js';
import { encodePng } from '../utils/png.js';
import { storageService } from '../services/storageService.js';
import { userRepository } from '../repositories/userRepository.js';
import { imageRepository } from '../repositories/imageRepository.js';
import { tagRepository } from '../repositories/tagRepository.js';

const db = getDb();
db.exec('DELETE FROM likes; DELETE FROM image_tags; DELETE FROM tags; DELETE FROM images; DELETE FROM categories; DELETE FROM users;');
db.exec("DELETE FROM sqlite_sequence WHERE name IN ('users','images','categories','tags')");
fs.rmSync(config.storageDir, { recursive: true, force: true });

// --- Пользователи ---
const hash = (p) => bcrypt.hashSync(p, config.bcryptRounds);
const admin = userRepository.create({ email: 'admin@rasterlab.local', username: 'admin', passwordHash: hash('admin123'), role: 'admin' });
const sofia = userRepository.create({ email: 'sofia@rasterlab.local', username: 'sofia', passwordHash: hash('user123') });
const ivan = userRepository.create({ email: 'ivan@rasterlab.local', username: 'ivan', passwordHash: hash('user123') });
const blocked = userRepository.create({ email: 'blocked@rasterlab.local', username: 'blocked', passwordHash: hash('user123') });
userRepository.update(blocked.id, { isBlocked: true });

// --- Категории ---
const cat = {};
for (const name of ['Абстракция', 'Пейзаж', 'Пиксель-арт', 'Узоры', 'Фото']) {
  cat[name] = Number(db.prepare('INSERT INTO categories (name) VALUES (?)').run(name).lastInsertRowid);
}

// --- Генераторы картинок (процедурные, без внешних файлов) ---
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const generators = {
  sunset: (x, y, w, h) => {
    const t = y / h;
    const sun = Math.hypot(x - w * 0.5, y - h * 0.62) < h * 0.16;
    if (y > h * 0.7) return [20 + 30 * t, 40 + 40 * t, 90 + 60 * (1 - t)];
    if (sun) return [255, 220, 120];
    return [clamp(255 - 60 * t), clamp(120 + 60 * t), clamp(80 + 120 * t)];
  },
  waves: (x, y, w, h) => {
    const v = Math.sin(x / 12) + Math.sin(y / 9) + Math.sin((x + y) / 15);
    return [clamp(80 + 50 * v), clamp(140 + 40 * v), clamp(200 + 25 * v)];
  },
  checker: (x, y) => (((x >> 4) + (y >> 4)) % 2 ? [40, 40, 60] : [240, 200, 80]),
  rings: (x, y, w, h) => {
    const d = Math.hypot(x - w / 2, y - h / 2);
    return [clamp(128 + 127 * Math.sin(d / 6)), clamp(60 + 40 * Math.cos(d / 10)), clamp(160 + 90 * Math.sin(d / 14))];
  },
  pixelHeart: (x, y) => {
    const map = [
      '..........', '.##....##.', '####..####', '##########', '##########',
      '.########.', '..######..', '...####...', '....##....', '..........',
    ];
    const ch = map[Math.floor(y / 16)]?.[Math.floor(x / 16)];
    return ch === '#' ? [220, 40, 70] : [250, 240, 230];
  },
  noise: (x, y) => {
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    const v = (n - Math.floor(n)) * 255;
    return [clamp(v * 0.6 + 60), clamp(v * 0.8 + 30), clamp(v)];
  },
  mountains: (x, y, w, h) => {
    const ridge1 = h * 0.55 + Math.sin(x / 25) * 25 + Math.sin(x / 9) * 8;
    const ridge2 = h * 0.7 + Math.sin(x / 40 + 1) * 20;
    if (y > ridge2) return [40, 90, 60];
    if (y > ridge1) return [90, 100, 120];
    return [clamp(150 + y / 3), clamp(190 + y / 5), 240];
  },
  stripes: (x, y) => {
    const palette = [[230, 57, 70], [241, 250, 238], [168, 218, 220], [69, 123, 157], [29, 53, 87]];
    return palette[Math.floor((x + y) / 20) % palette.length];
  },
};

function makeImage(kind, width, height) {
  const gen = generators[kind];
  const full = encodePng(width, height, (x, y) => gen(x, y, width, height));
  const s = Math.min(1, 240 / Math.max(width, height));
  const tw = Math.max(1, Math.round(width * s));
  const th = Math.max(1, Math.round(height * s));
  const thumb = encodePng(tw, th, (x, y) => gen(Math.floor(x / s), Math.floor(y / s), width, height));
  return { full, thumb };
}

const works = [
  { user: sofia, kind: 'sunset', w: 320, h: 220, title: 'Закат над морем', cat: 'Пейзаж', tags: ['закат', 'море'], pub: true, desc: 'Градиентное небо и солнце, нарисованные кистью и заливкой.' },
  { user: sofia, kind: 'pixelHeart', w: 160, h: 160, title: 'Пиксельное сердце', cat: 'Пиксель-арт', tags: ['пиксели', 'сердце'], pub: true, desc: 'Пиксель-арт 10×10, увеличенный в 16 раз.' },
  { user: sofia, kind: 'rings', w: 256, h: 256, title: 'Кольца', cat: 'Абстракция', tags: ['абстракция', 'круги'], pub: true, desc: '' },
  { user: sofia, kind: 'noise', w: 200, h: 200, title: 'Черновик текстуры', cat: 'Узоры', tags: ['текстура'], pub: false, desc: 'Приватная работа — видна только автору и администратору.' },
  { user: ivan, kind: 'waves', w: 300, h: 200, title: 'Волны', cat: 'Абстракция', tags: ['абстракция', 'море'], pub: true, desc: 'Интерференция синусоид.' },
  { user: ivan, kind: 'checker', w: 256, h: 256, title: 'Шахматка', cat: 'Узоры', tags: ['узор'], pub: true, desc: '' },
  { user: ivan, kind: 'mountains', w: 360, h: 220, title: 'Горы', cat: 'Пейзаж', tags: ['горы', 'природа'], pub: true, desc: 'Силуэты горных хребтов.' },
  { user: admin, kind: 'stripes', w: 240, h: 240, title: 'Полосы', cat: 'Узоры', tags: ['узор', 'полосы'], pub: true, desc: 'Демонстрационная работа администратора.' },
];

const ids = [];
for (const [i, wk] of works.entries()) {
  const { full, thumb } = makeImage(wk.kind, wk.w, wk.h);
  const id = transaction((tx) => {
    const newId = imageRepository.insert(tx, {
      userId: wk.user.id, categoryId: cat[wk.cat], title: wk.title, description: wk.desc,
      width: wk.w, height: wk.h, fileName: storageService.save(full), thumbName: storageService.save(thumb),
      fileSize: full.length, isPublic: wk.pub,
    });
    tagRepository.setImageTags(tx, newId, wk.tags);
    // Разносим даты создания, чтобы сортировка и статистика выглядели естественно
    tx.prepare("UPDATE images SET created_at = datetime('now', ?), updated_at = datetime('now', ?) WHERE id = ?")
      .run(`-${works.length - i} days`, `-${works.length - i} days`, newId);
    return newId;
  });
  ids.push(id);
}

// --- Лайки ---
const likes = [[ivan, 0], [ivan, 1], [admin, 0], [admin, 4], [sofia, 4], [sofia, 6], [ivan, 2]];
for (const [u, idx] of likes) imageRepository.like(u.id, ids[idx]);

closeDb();
console.log('Тестовые данные созданы:');
console.log('  admin@rasterlab.local / admin123  (администратор)');
console.log('  sofia@rasterlab.local / user123   (пользователь)');
console.log('  ivan@rasterlab.local  / user123   (пользователь)');
console.log('  blocked@rasterlab.local / user123 (заблокирован)');
