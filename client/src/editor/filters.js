// Фильтры растровых изображений. Все функции чистые: принимают объект
// { data: Uint8ClampedArray (RGBA), width, height } и возвращают новый объект того же вида,
// не изменяя исходный. Это позволяет покрыть их unit-тестами без браузера.

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

export function createImage(width, height, data) {
  return { width, height, data: data ?? new Uint8ClampedArray(width * height * 4) };
}

export function cloneImage(img) {
  return createImage(img.width, img.height, new Uint8ClampedArray(img.data));
}

/** Применяет функцию к каждому пикселю (r, g, b) → [r, g, b]; альфа сохраняется. */
function mapPixels(img, fn) {
  const out = cloneImage(img);
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = fn(d[i], d[i + 1], d[i + 2]);
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  return out;
}

/** Яркость по формуле ITU-R BT.601. */
export const luminance = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

export function grayscale(img) {
  return mapPixels(img, (r, g, b) => {
    const y = luminance(r, g, b);
    return [y, y, y];
  });
}

export function sepia(img) {
  return mapPixels(img, (r, g, b) => [
    0.393 * r + 0.769 * g + 0.189 * b,
    0.349 * r + 0.686 * g + 0.168 * b,
    0.272 * r + 0.534 * g + 0.131 * b,
  ]);
}

export function invert(img) {
  return mapPixels(img, (r, g, b) => [255 - r, 255 - g, 255 - b]);
}

/** amount ∈ [-100; 100] — сдвиг яркости в процентах. */
export function brightness(img, amount) {
  const delta = (amount / 100) * 255;
  return mapPixels(img, (r, g, b) => [r + delta, g + delta, b + delta]);
}

/** amount ∈ [-100; 100]. Стандартная формула контраста относительно середины (128). */
export function contrast(img, amount) {
  const c = (amount / 100) * 255;
  const f = (259 * (c + 255)) / (255 * (259 - c));
  return mapPixels(img, (r, g, b) => [f * (r - 128) + 128, f * (g - 128) + 128, f * (b - 128) + 128]);
}

/** amount ∈ [-100; 100]: -100 — оттенки серого, 100 — двойная насыщенность. */
export function saturation(img, amount) {
  const s = 1 + amount / 100;
  return mapPixels(img, (r, g, b) => {
    const y = luminance(r, g, b);
    return [y + (r - y) * s, y + (g - y) * s, y + (b - y) * s];
  });
}

/** Бинаризация: пиксели ярче порога становятся белыми, остальные — чёрными. */
export function threshold(img, level = 128) {
  return mapPixels(img, (r, g, b) => {
    const v = luminance(r, g, b) >= level ? 255 : 0;
    return [v, v, v];
  });
}

/**
 * Размытие по прямоугольнику (box blur) радиуса radius.
 * Сепарабельная реализация: горизонтальный и вертикальный проход, O(w·h) на проход.
 */
export function blur(img, radius = 2) {
  const r = Math.max(0, Math.round(radius));
  if (r === 0) return cloneImage(img);
  const { width: w, height: h } = img;
  const tmp = new Float32Array(w * h * 4);
  const out = createImage(w, h);
  const src = img.data;

  // Горизонтальный проход: скользящее окно по строке
  for (let y = 0; y < h; y++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      let count = 0;
      for (let x = -r; x <= r; x++) {
        if (x >= 0 && x < w) { sum += src[(y * w + x) * 4 + c]; count++; }
      }
      for (let x = 0; x < w; x++) {
        tmp[(y * w + x) * 4 + c] = sum / count;
        const outX = x - r;
        const inX = x + r + 1;
        if (outX >= 0) { sum -= src[(y * w + outX) * 4 + c]; count--; }
        if (inX < w) { sum += src[(y * w + inX) * 4 + c]; count++; }
      }
    }
  }
  // Вертикальный проход
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      let count = 0;
      for (let y = -r; y <= r; y++) {
        if (y >= 0 && y < h) { sum += tmp[(y * w + x) * 4 + c]; count++; }
      }
      for (let y = 0; y < h; y++) {
        out.data[(y * w + x) * 4 + c] = sum / count;
        const outY = y - r;
        const inY = y + r + 1;
        if (outY >= 0) { sum -= tmp[(outY * w + x) * 4 + c]; count--; }
        if (inY < h) { sum += tmp[(inY * w + x) * 4 + c]; count++; }
      }
    }
  }
  return out;
}

/** Свёртка с ядром 3×3 (края обрабатываются повторением крайних пикселей). */
export function convolve3x3(img, kernel) {
  const { width: w, height: h, data: src } = img;
  const out = cloneImage(img);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let acc = 0;
        for (let ky = -1; ky <= 1; ky++) {
          const yy = Math.min(h - 1, Math.max(0, y + ky));
          for (let kx = -1; kx <= 1; kx++) {
            const xx = Math.min(w - 1, Math.max(0, x + kx));
            acc += src[(yy * w + xx) * 4 + c] * kernel[(ky + 1) * 3 + (kx + 1)];
          }
        }
        out.data[(y * w + x) * 4 + c] = clamp(acc);
      }
    }
  }
  return out;
}

export function sharpen(img) {
  return convolve3x3(img, [0, -1, 0, -1, 5, -1, 0, -1, 0]);
}

export function emboss(img) {
  const g = grayscale(img);
  const k = [-2, -1, 0, -1, 1, 1, 0, 1, 2];
  return convolve3x3(g, k);
}

/** Пикселизация блоками size×size (цвет блока — среднее значение). */
export function pixelate(img, size = 8) {
  const s = Math.max(1, Math.round(size));
  const { width: w, height: h, data: src } = img;
  const out = createImage(w, h);
  for (let by = 0; by < h; by += s) {
    for (let bx = 0; bx < w; bx += s) {
      const acc = [0, 0, 0, 0];
      let n = 0;
      const maxY = Math.min(by + s, h);
      const maxX = Math.min(bx + s, w);
      for (let y = by; y < maxY; y++) {
        for (let x = bx; x < maxX; x++) {
          const i = (y * w + x) * 4;
          acc[0] += src[i]; acc[1] += src[i + 1]; acc[2] += src[i + 2]; acc[3] += src[i + 3];
          n++;
        }
      }
      for (let y = by; y < maxY; y++) {
        for (let x = bx; x < maxX; x++) {
          const i = (y * w + x) * 4;
          out.data[i] = acc[0] / n; out.data[i + 1] = acc[1] / n;
          out.data[i + 2] = acc[2] / n; out.data[i + 3] = acc[3] / n;
        }
      }
    }
  }
  return out;
}

/** Описание фильтров для интерфейса: параметр, диапазон, значение по умолчанию. */
export const FILTERS = [
  { id: 'brightness', name: 'Яркость', fn: brightness, param: { min: -100, max: 100, default: 20, unit: '%' } },
  { id: 'contrast', name: 'Контраст', fn: contrast, param: { min: -100, max: 100, default: 20, unit: '%' } },
  { id: 'saturation', name: 'Насыщенность', fn: saturation, param: { min: -100, max: 100, default: 30, unit: '%' } },
  { id: 'blur', name: 'Размытие', fn: blur, param: { min: 1, max: 20, default: 3, unit: 'px' } },
  { id: 'pixelate', name: 'Пикселизация', fn: pixelate, param: { min: 2, max: 50, default: 8, unit: 'px' } },
  { id: 'threshold', name: 'Порог', fn: threshold, param: { min: 0, max: 255, default: 128, unit: '' } },
  { id: 'grayscale', name: 'Оттенки серого', fn: grayscale },
  { id: 'sepia', name: 'Сепия', fn: sepia },
  { id: 'invert', name: 'Негатив', fn: invert },
  { id: 'sharpen', name: 'Резкость', fn: sharpen },
  { id: 'emboss', name: 'Тиснение', fn: emboss },
];
