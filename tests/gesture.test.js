import test from 'node:test';
import assert from 'node:assert/strict';
import { findGestureFrame, getLCorner } from '../src/tracking/frame-gesture.ts';

function hand() {
  const points = Array.from({ length: 21 }, () => ({ x: 100, y: 40 }));
  points[0] = { x: 100, y: 20 };
  points[2] = points[5] = { x: 100, y: 100 };
  points[4] = { x: 170, y: 100 };
  points[6] = { x: 100, y: 130 };
  points[8] = { x: 100, y: 170 };
  for (const base of [9, 13, 17]) {
    points[base] = { x: 100, y: 80 };
    points[base + 1] = { x: 100, y: 70 };
    points[base + 3] = { x: 100, y: 30 };
  }
  return points.map(({ x, y }) => ({ x: x / 640, y: y / 480 }));
}

const opposite = (points) => points.map(({ x, y }) => ({ x: 1 - x, y: 1 - y }));

test('two inward L gestures define opposite corners in video pixels', () => {
  const a = hand();
  assert.deepEqual(findGestureFrame([a, opposite(a)], 640, 480), {
    x: 100, y: 100, width: 440, height: 280,
  });
});

test('a single hand and outward pointing L shapes do not trigger', () => {
  const a = hand();
  assert.equal(findGestureFrame([a], 640, 480), null);
  const outward = a.map(({ x, y }) => ({ x: x + 0.5, y: y + 0.5 }));
  assert.equal(findGestureFrame([outward, opposite(outward)], 640, 480), null);
});

test('folded index and open palm are rejected', () => {
  const folded = hand();
  folded[8] = { ...folded[0] };
  assert.equal(getLCorner(folded, 640, 480), null);
  const open = hand();
  for (const base of [9, 13, 17]) {
    open[base + 1] = { x: open[base].x, y: 130 / 480 };
    open[base + 3] = { x: open[base].x, y: 170 / 480 };
  }
  assert.equal(getLCorner(open, 640, 480), null);
});

test('overlapping corners do not produce a tiny filter window', () => {
  const a = hand();
  assert.equal(findGestureFrame([a, a], 640, 480), null);
});

test('perspective-narrowed L and partly extended spare fingers remain usable', () => {
  const a = hand();
  a[4] = { x: 150 / 640, y: 150 / 480 };
  for (const base of [9, 13]) {
    a[base + 1] = { x: a[base].x, y: 130 / 480 };
    a[base + 3] = { x: a[base].x, y: 170 / 480 };
  }
  assert.ok(findGestureFrame([a, opposite(a)], 640, 480));
});
