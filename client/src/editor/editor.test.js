import { describe, test, expect } from 'vitest';
import * as F from './filters.js';
import { floodFill } from './floodFill.js';
import { rotate90, flipHorizontal, flipVertical, crop, resizeNearest, fitSize, normalizeRect } from './transform.js';
import { History } from './history.js';
import { hexToRgba, rgbToHex } from './color.js';

/** Изображение из массива пикселей [[r,g,b,a], ...] по строкам. */
function img(width, height, pixels) {
  const data = new Uint8ClampedArray(width * height * 4);
  pixels.forEach((p, i) => data.set(p, i * 4));
  return F.createImage(width, height, data);
}
const px = (image, x, y) => Array.from(image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 4));

describe('Фильтры', () => {
  const sample = img(2, 1, [[200, 100, 50, 255], [0, 0, 0, 128]]);

  test('не изменяют исходное изображение', () => {
    const before = Array.from(sample.data);
    F.invert(sample); F.blur(sample, 2); F.sepia(sample);
    expect(Array.from(sample.data)).toEqual(before);
  });

  test('негатив и сохранение альфа-канала', () => {
    const out = F.invert(sample);
    expect(px(out, 0, 0)).toEqual([55, 155, 205, 255]);
    expect(px(out, 1, 0)).toEqual([255, 255, 255, 128]);
  });

  test('оттенки серого: R = G = B = яркость BT.601', () => {
    const [r, g, b] = px(F.grayscale(sample), 0, 0);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(r).toBe(Math.round(0.299 * 200 + 0.587 * 100 + 0.114 * 50));
  });

  test('яркость ограничивается диапазоном 0..255', () => {
    expect(px(F.brightness(sample, 100), 0, 0).slice(0, 3)).toEqual([255, 255, 255]);
    expect(px(F.brightness(sample, -100), 0, 0).slice(0, 3)).toEqual([0, 0, 0]);
  });

  test('контраст 0 не меняет изображение', () => {
    expect(px(F.contrast(sample, 0), 0, 0)).toEqual(px(sample, 0, 0));
  });

  test('порог даёт только чёрный и белый', () => {
    const out = F.threshold(img(2, 1, [[250, 250, 250, 255], [10, 10, 10, 255]]), 128);
    expect(px(out, 0, 0).slice(0, 3)).toEqual([255, 255, 255]);
    expect(px(out, 1, 0).slice(0, 3)).toEqual([0, 0, 0]);
  });

  test('размытие однородной заливки не меняет цвет', () => {
    const flat = img(5, 5, Array(25).fill([40, 80, 120, 255]));
    expect(px(F.blur(flat, 3), 2, 2)).toEqual([40, 80, 120, 255]);
  });

  test('размытие усредняет соседей', () => {
    const line = img(3, 1, [[0, 0, 0, 255], [255, 255, 255, 255], [0, 0, 0, 255]]);
    expect(px(F.blur(line, 1), 1, 0)[0]).toBe(85);
  });

  test('пикселизация закрашивает блок средним цветом', () => {
    const out = F.pixelate(img(2, 1, [[0, 0, 0, 255], [100, 200, 50, 255]]), 2);
    expect(px(out, 0, 0)).toEqual([50, 100, 25, 255]);
    expect(px(out, 1, 0)).toEqual([50, 100, 25, 255]);
  });

  test('каталог FILTERS: у каждого фильтра есть функция', () => {
    for (const f of F.FILTERS) expect(typeof f.fn).toBe('function');
  });
});

describe('Заливка (flood fill)', () => {
  const W = [255, 255, 255, 255];
  const K = [0, 0, 0, 255];
  const R = [255, 0, 0, 255];

  test('заливает только связную область, не переходя через границу', () => {
    // 5×3, вертикальная чёрная стена в столбце 2
    const image = img(5, 3, [W, W, K, W, W, W, W, K, W, W, W, W, K, W, W]);
    const n = floodFill(image, 0, 0, R, 0);
    expect(n).toBe(6);
    expect(px(image, 1, 2)).toEqual(R);
    expect(px(image, 2, 1)).toEqual(K);
    expect(px(image, 4, 0)).toEqual(W);
  });

  test('допуск позволяет захватить близкие цвета', () => {
    const image = img(3, 1, [W, [250, 250, 250, 255], K]);
    expect(floodFill(img(3, 1, [W, [250, 250, 250, 255], K]), 0, 0, R, 0)).toBe(1);
    expect(floodFill(image, 0, 0, R, 10)).toBe(2);
  });

  test('повторная заливка тем же цветом и точка вне холста ничего не делают', () => {
    const image = img(2, 2, [R, R, R, R]);
    expect(floodFill(image, 0, 0, R, 0)).toBe(0);
    expect(floodFill(image, 5, 5, W, 0)).toBe(0);
  });
});

describe('Геометрические преобразования', () => {
  // 2×1: [A, B]
  const A = [1, 1, 1, 255];
  const B = [2, 2, 2, 255];
  const base = img(2, 1, [A, B]);

  test('поворот на 90° меняет размеры и расположение пикселей', () => {
    const cw = rotate90(base, true);
    expect([cw.width, cw.height]).toEqual([1, 2]);
    expect(px(cw, 0, 0)).toEqual(A);
    expect(px(cw, 0, 1)).toEqual(B);
    const ccw = rotate90(base, false);
    expect(px(ccw, 0, 0)).toEqual(B);
  });

  test('четыре поворота возвращают исходное изображение', () => {
    const image = img(3, 2, [[1, 0, 0, 255], [2, 0, 0, 255], [3, 0, 0, 255], [4, 0, 0, 255], [5, 0, 0, 255], [6, 0, 0, 255]]);
    let r = image;
    for (let i = 0; i < 4; i++) r = rotate90(r);
    expect(Array.from(r.data)).toEqual(Array.from(image.data));
  });

  test('отражения', () => {
    expect(px(flipHorizontal(base), 0, 0)).toEqual(B);
    const tall = img(1, 2, [A, B]);
    expect(px(flipVertical(tall), 0, 0)).toEqual(B);
  });

  test('кадрирование с отрицательной шириной и выходом за границы', () => {
    const image = img(3, 3, Array.from({ length: 9 }, (_, i) => [i, 0, 0, 255]));
    const c = crop(image, { x: 3, y: 3, w: -2, h: -2 });
    expect([c.width, c.height]).toEqual([2, 2]);
    expect(px(c, 0, 0)[0]).toBe(4);
    expect(normalizeRect({ x: 10, y: 10, w: 5, h: 5 }, 3, 3)).toBeNull();
  });

  test('масштабирование ближайшим соседом', () => {
    const r = resizeNearest(base, 4, 2);
    expect([r.width, r.height]).toEqual([4, 2]);
    expect(px(r, 1, 1)).toEqual(A);
    expect(px(r, 2, 0)).toEqual(B);
  });

  test('fitSize сохраняет пропорции', () => {
    expect(fitSize(1000, 500, 240)).toEqual({ width: 240, height: 120 });
    expect(fitSize(100, 50, 240)).toEqual({ width: 100, height: 50 });
  });
});

describe('История (undo/redo)', () => {
  test('отмена и повтор', () => {
    const h = new History();
    h.push('s0');
    h.push('s1');
    expect(h.undo('s2')).toBe('s1');
    expect(h.undo('s1')).toBe('s0');
    expect(h.canUndo).toBe(false);
    expect(h.redo('s0')).toBe('s1');
  });

  test('новое действие очищает стек повтора', () => {
    const h = new History();
    h.push('a');
    h.undo('b');
    h.push('c');
    expect(h.canRedo).toBe(false);
  });

  test('ограничение глубины истории', () => {
    const h = new History(3);
    for (let i = 0; i < 10; i++) h.push(i);
    expect(h.size).toBe(3);
    expect(h.undo('x')).toBe(9);
  });
});

describe('Цвета', () => {
  test('hex ↔ rgb', () => {
    expect(hexToRgba('#ff8000')).toEqual([255, 128, 0, 255]);
    expect(hexToRgba('#fff', 10)).toEqual([255, 255, 255, 10]);
    expect(rgbToHex(255, 128, 0)).toBe('#ff8000');
    expect(() => hexToRgba('zzz')).toThrow();
  });
});
