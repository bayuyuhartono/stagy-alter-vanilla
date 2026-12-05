import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { applyNegative, applyPosterize } from '../src/effects/pixel-effects.ts';

const source = await readFile(new URL('../src/vendor/funky.js', import.meta.url), 'utf8');
function effect() {
  const window = { document: {} };
  const math = Object.create(Math);
  math.random = () => 0.4;
  vm.runInNewContext(source, { window, navigator: {}, Math: math });
  const instance = Object.create(window.funky.prototype);
  instance.events = {};
  instance.videoBound = { width: 3, height: 1 };
  instance.frontCanvas = { style: { '-webkit-filter': '' } };
  return instance;
}

test('original Funky posterize uses eight midpoint bins and preserves alpha', () => {
  const filter = effect();
  filter.effectPosterize(true);
  const image = { data: new Uint8ClampedArray([0, 31, 32, 255, 127, 128, 255, 128]) };
  filter.emit('draw', image, () => {});
  assert.deepEqual([...image.data], [15, 15, 47, 255, 111, 143, 239, 128]);
});

test('original Funky scramble swaps pixel colors without changing alpha or color inventory', () => {
  const filter = effect();
  filter.effectRandomOffset(true);
  const image = { data: new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255]) };
  const before = [...image.data];
  filter.emit('draw', image, () => {});
  assert.notDeepEqual([...image.data], before);
  assert.deepEqual([...image.data].sort((a, b) => a - b), before.sort((a, b) => a - b));
  assert.deepEqual([image.data[3], image.data[7], image.data[11]], [255, 255, 255]);
});

test('Funky negative can be enabled then cleared when switching filters', () => {
  const filter = effect();
  filter.effectNegative(true);
  assert.match(filter.frontCanvas.style['-webkit-filter'], /invert\(100%\)/);
  filter.effectNegative(false);
  assert.equal(filter.frontCanvas.style['-webkit-filter'], '');
});

test('negative fallback inverts actual frame pixels and preserves transparency', () => {
  const image = { data: new Uint8ClampedArray([0, 128, 255, 255, 30, 60, 90, 0, 10, 20, 30, 128]) };
  applyNegative(image);
  assert.deepEqual([...image.data], [255, 127, 0, 255, 225, 195, 165, 0, 245, 235, 225, 128]);
});

test('negative never carries state from one camera frame to the next', () => {
  const raw = new Uint8ClampedArray([20, 40, 80, 255]);
  const first = applyNegative({ data: raw.slice() });
  const second = applyNegative({ data: raw.slice() });
  assert.deepEqual([...first.data], [...second.data]);
  assert.deepEqual([...raw], [20, 40, 80, 255]);
});

test('visible Posterize uses four distinct bands and preserves alpha', () => {
  const image = { data: new Uint8ClampedArray([0, 63, 64, 255, 127, 128, 191, 128, 192, 239, 255, 0]) };
  applyPosterize(image);
  assert.deepEqual([...image.data], [31, 31, 95, 255, 95, 159, 159, 128, 223, 223, 223, 0]);
});

test('Posterize covers every input byte and can reproduce the original Funky bins', () => {
  const image = { data: new Uint8ClampedArray(256 * 4) };
  for (let i = 0; i < 256; i++) image.data.set([i, i, i, 255], i * 4);
  applyPosterize(image);
  assert.deepEqual([...new Set(image.data.filter((_, i) => i % 4 === 0))], [31, 95, 159, 223]);
  const original = effect();
  original.effectPosterize(true);
  const frame = { data: new Uint8ClampedArray([0, 31, 32, 255, 127, 128, 255, 128]) };
  const copy = { data: frame.data.slice() };
  original.emit('draw', frame, () => {});
  applyPosterize(copy, 8);
  assert.deepEqual([...copy.data], [...frame.data]);
});
