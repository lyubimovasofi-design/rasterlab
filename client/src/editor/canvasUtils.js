// Вспомогательные функции для работы с <canvas> в браузере.
import { fitSize } from './transform.js';

export const MAX_SIDE = 4096;

/** Создаёт canvas с изображением ImageData-подобного объекта. */
export function imageToCanvas(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d').putImageData(toImageData(img), 0, 0);
  return c;
}

export function toImageData(img) {
  return img instanceof ImageData ? img : new ImageData(img.data, img.width, img.height);
}

/** Миниатюра (PNG data URL), вписанная в квадрат maxSide. */
export function makeThumbnail(canvas, maxSide = 240) {
  const { width, height } = fitSize(canvas.width, canvas.height, maxSide);
  const t = document.createElement('canvas');
  t.width = width;
  t.height = height;
  const ctx = t.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, width, height);
  return t.toDataURL('image/png');
}

/** Загружает Blob/File в ImageBitmap, уменьшая слишком большие изображения. */
export async function blobToBitmap(blob) {
  const bmp = await createImageBitmap(blob);
  if (bmp.width <= MAX_SIDE && bmp.height <= MAX_SIDE) return bmp;
  const { width, height } = fitSize(bmp.width, bmp.height, MAX_SIDE);
  const scaled = await createImageBitmap(bmp, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
  bmp.close();
  return scaled;
}

/**
 * Загружает data URL в ImageBitmap через элемент <img>.
 * fetch() для data: запрещён политикой CSP (connect-src 'self'), а img-src data: разрешён.
 */
export async function dataUrlToBitmap(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  return createImageBitmap(img);
}

/** Экспорт холста в файл заданного формата и скачивание. */
export function downloadCanvas(canvas, format, fileName, quality = 0.92) {
  let source = canvas;
  if (format === 'image/jpeg') {
    // JPEG не поддерживает прозрачность — подкладываем белый фон
    source = document.createElement('canvas');
    source.width = canvas.width;
    source.height = canvas.height;
    const ctx = source.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, source.width, source.height);
    ctx.drawImage(canvas, 0, 0);
  }
  source.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, format, quality);
}

/** Привязка конечной точки к углу, кратному 45° (для линий с Shift). */
export function snapAngle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  const len = Math.hypot(dx, dy);
  return { x: a.x + Math.cos(angle) * len, y: a.y + Math.sin(angle) * len };
}

/** Квадрат/круг при нажатом Shift. */
export function snapSquare(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const s = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: a.x + Math.sign(dx || 1) * s, y: a.y + Math.sign(dy || 1) * s };
}

/** Рисует фигуру (линия, прямоугольник, эллипс) на контексте. */
export function drawShape(ctx, tool, a, b, { stroke, fill, lineWidth, mode }) {
  ctx.save();
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.fillStyle = mode === 'fill' ? stroke : fill;
  ctx.beginPath();
  if (tool === 'line') {
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  } else {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const w = Math.abs(b.x - a.x);
    const h = Math.abs(b.y - a.y);
    if (tool === 'rect') ctx.rect(x, y, w, h);
    else ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    if (mode !== 'stroke') ctx.fill();
    if (mode !== 'fill') ctx.stroke();
  }
  ctx.restore();
}
