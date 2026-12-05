import test from 'node:test';
import assert from 'node:assert/strict';
import { findGestureFrame, getLCorner, createGestureFrameTracker } from '../src/tracking/frame-gesture.ts';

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


test('pinching shrinks the active frame through contact without an empty gap', () => {
  const tracker = createGestureFrameTracker();
  const a = hand();
  const b = opposite(a);
  const initial = tracker.update([a, b], 640, 480);
  const closing = a.map((point) => ({ ...point }));
  closing[4] = { x: 120 / 640, y: 150 / 480 };
  const smaller = tracker.update([closing, b], 640, 480);
  assert.ok(smaller.width > 0 && smaller.width < initial.width);
  assert.ok(smaller.height > 0 && smaller.height < initial.height);
  closing[4] = { ...closing[8] };
  const closed = tracker.update([b, closing], 640, 480);
  assert.equal(closed.width, 0);
  assert.equal(closed.height, 0);
  const reopened = tracker.update([a, b], 640, 480);
  assert.deepEqual(reopened, initial);
});

test('pinch continuation requires an existing frame and resets with the camera', () => {
  const tracker = createGestureFrameTracker();
  const a = hand();
  const closed = a.map((point) => ({ ...point }));
  closed[4] = { ...closed[8] };
  assert.equal(tracker.update([closed, opposite(a)], 640, 480), null);
  assert.ok(tracker.update([a, opposite(a)], 640, 480));
  tracker.reset();
  assert.equal(tracker.update([closed, opposite(a)], 640, 480), null);
});
