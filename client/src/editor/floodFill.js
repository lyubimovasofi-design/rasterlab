// Заливка замкнутой области («ведро») построчным алгоритмом (scanline flood fill).
// Изменяет img.data на месте и возвращает количество закрашенных пикселей.

/** Расстояние между цветами — максимум модулей разности по каналам RGBA. */
export function colorDistance(d, i, target) {
  return Math.max(
    Math.abs(d[i] - target[0]),
    Math.abs(d[i + 1] - target[1]),
    Math.abs(d[i + 2] - target[2]),
    Math.abs(d[i + 3] - target[3]),
  );
}

/**
 * @param img   { data, width, height }
 * @param x, y  начальная точка
 * @param color [r, g, b, a] цвет заливки
 * @param tolerance допуск 0..255: насколько цвет соседа может отличаться от исходного
 */
export function floodFill(img, x, y, color, tolerance = 0) {
  const { width: w, height: h, data: d } = img;
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return 0;

  const start = (y * w + x) * 4;
  const target = [d[start], d[start + 1], d[start + 2], d[start + 3]];
  // Цвет уже совпадает с заливкой — делать нечего (иначе бесконечный цикл при tolerance = 0)
  if (colorDistance(color, 0, target) === 0 && tolerance === 0) return 0;

  const visited = new Uint8Array(w * h);
  const matches = (px) => !visited[px] && colorDistance(d, px * 4, target) <= tolerance;

  let filled = 0;
  const stack = [[x, y]];
  while (stack.length) {
    const [sx, sy] = stack.pop();
    let lx = sx;
    // Идём влево до границы области
    while (lx > 0 && matches(sy * w + lx - 1)) lx--;
    let spanAbove = false;
    let spanBelow = false;
    for (let cx = lx; cx < w && matches(sy * w + cx); cx++) {
      const px = sy * w + cx;
      visited[px] = 1;
      const i = px * 4;
      d[i] = color[0]; d[i + 1] = color[1]; d[i + 2] = color[2]; d[i + 3] = color[3];
      filled++;
      // Добавляем в стек начало каждого нового отрезка в строке выше и ниже
      if (sy > 0) {
        const up = matches(px - w);
        if (up && !spanAbove) stack.push([cx, sy - 1]);
        spanAbove = up;
      }
      if (sy < h - 1) {
        const down = matches(px + w);
        if (down && !spanBelow) stack.push([cx, sy + 1]);
        spanBelow = down;
      }
    }
  }
  return filled;
}
