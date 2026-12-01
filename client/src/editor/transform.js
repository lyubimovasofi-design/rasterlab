// Геометрические преобразования изображения (чистые функции).
import { createImage } from './filters.js';

function copyPixel(src, si, dst, di) {
  dst[di] = src[si]; dst[di + 1] = src[si + 1]; dst[di + 2] = src[si + 2]; dst[di + 3] = src[si + 3];
}

/** Поворот на 90° по часовой (clockwise = true) или против часовой стрелки. */
export function rotate90(img, clockwise = true) {
  const { width: w, height: h, data } = img;
  const out = createImage(h, w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = clockwise ? h - 1 - y : y;
      const ny = clockwise ? x : w - 1 - x;
      copyPixel(data, (y * w + x) * 4, out.data, (ny * h + nx) * 4);
    }
  }
  return out;
}

export function flipHorizontal(img) {
  const { width: w, height: h, data } = img;
  const out = createImage(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) copyPixel(data, (y * w + x) * 4, out.data, (y * w + (w - 1 - x)) * 4);
  }
  return out;
}

export function flipVertical(img) {
  const { width: w, height: h, data } = img;
  const out = createImage(w, h);
  for (let y = 0; y < h; y++) {
    out.data.set(data.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
  }
  return out;
}

/** Нормализует прямоугольник (ширина/высота могут быть отрицательными) и обрезает по границам. */
export function normalizeRect(rect, width, height) {
  let { x, y, w, h } = rect;
  if (w < 0) { x += w; w = -w; }
  if (h < 0) { y += h; h = -h; }
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(width, Math.ceil(x + w));
  const y1 = Math.min(height, Math.ceil(y + h));
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Кадрирование по прямоугольнику. */
export function crop(img, rect) {
  const r = normalizeRect(rect, img.width, img.height);
  if (!r) return null;
  const out = createImage(r.w, r.h);
  for (let y = 0; y < r.h; y++) {
    const start = ((r.y + y) * img.width + r.x) * 4;
    out.data.set(img.data.subarray(start, start + r.w * 4), y * r.w * 4);
  }
  return out;
}

/** Масштабирование методом ближайшего соседа (для пиксель-арта). */
export function resizeNearest(img, newW, newH) {
  const out = createImage(newW, newH);
  for (let y = 0; y < newH; y++) {
    const sy = Math.min(img.height - 1, Math.floor((y * img.height) / newH));
    for (let x = 0; x < newW; x++) {
      const sx = Math.min(img.width - 1, Math.floor((x * img.width) / newW));
      copyPixel(img.data, (sy * img.width + sx) * 4, out.data, (y * newW + x) * 4);
    }
  }
  return out;
}

/** Размер, вписанный в квадрат maxSide с сохранением пропорций (для миниатюр). */
export function fitSize(width, height, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
