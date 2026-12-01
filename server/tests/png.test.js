import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodePng, readPngSize } from '../src/utils/png.js';

test('encodePng создаёт PNG, размеры которого читает readPngSize', () => {
  const buf = encodePng(37, 11, () => [1, 2, 3, 255]);
  assert.deepEqual(readPngSize(buf), { width: 37, height: 11 });
});

test('readPngSize отклоняет не-PNG данные', () => {
  assert.equal(readPngSize(Buffer.from('GIF89a........................................')), null);
  assert.equal(readPngSize(Buffer.alloc(5)), null);
  assert.equal(readPngSize('not a buffer'), null);
});
