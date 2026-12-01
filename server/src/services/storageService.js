import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { readPngSize } from '../utils/png.js';
import { HttpError } from '../utils/httpError.js';

const MAX_SIDE = 4096;
const SAFE_NAME = /^[a-f0-9-]+\.png$/;

function ensureDir() {
  fs.mkdirSync(config.storageDir, { recursive: true });
}

/** Декодирует data URL и проверяет, что это действительно PNG (по сигнатуре, а не по MIME). */
export function decodePngDataUrl(dataUrl) {
  const buf = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  const size = readPngSize(buf);
  if (!size) throw HttpError.badRequest('Файл не является корректным PNG-изображением');
  if (size.width < 1 || size.height < 1 || size.width > MAX_SIDE || size.height > MAX_SIDE) {
    throw HttpError.badRequest(`Размер изображения должен быть от 1×1 до ${MAX_SIDE}×${MAX_SIDE} пикселей`);
  }
  return { buffer: buf, ...size };
}

export const storageService = {
  /** Сохраняет буфер в хранилище под случайным именем и возвращает имя файла. */
  save(buffer) {
    ensureDir();
    const name = `${crypto.randomUUID()}.png`;
    fs.writeFileSync(path.join(config.storageDir, name), buffer);
    return name;
  },

  /** Абсолютный путь к файлу. Имя проверяется — защита от path traversal. */
  pathOf(name) {
    if (!SAFE_NAME.test(name)) throw HttpError.badRequest('Некорректное имя файла');
    return path.join(config.storageDir, name);
  },

  remove(...names) {
    for (const name of names) {
      if (!name) continue;
      try {
        fs.unlinkSync(this.pathOf(name));
      } catch {
        /* файл уже удалён — не ошибка */
      }
    }
  },
};
