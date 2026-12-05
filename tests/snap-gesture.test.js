import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnapDetector } from '../src/tracking/snap-gesture.ts';

function hand(pose, x = 200) {
  const points = Array.from({ length: 21 }, () => ({ x, y: 170 }));
  points[0] = { x, y: 240 };
  points[9] = { x, y: 180 };
  points[4] = { x: x + 30, y: 150 };
  points[8] = pose === 'contact' ? { x: x + 33, y: 150 }
    : pose === 'inward' ? { x: x + 5, y: 210 }
      : { x: x + 20, y: 80 };
  return points.map(({ x, y }) => ({ x: x / 640, y: y / 480 }));
}

const update = (detector, poses, time) => detector.update(poses, 640, 480, time);

test('thumb-middle contact no longer switches when the index stays open', () => {
  const detector = createSnapDetector();
  const contact = hand('open');
  contact[12] = { ...contact[4] };
  update(detector, [contact], 0);
  assert.equal(detector.isReady(0), false);
  const release = hand('open');
  release[12] = { x: 205 / 640, y: 210 / 480 };
  assert.equal(update(detector, [release], 60), false);
});

test('held thumb-index contact followed by rapid inward release fires once', () => {
  const detector = createSnapDetector();
  assert.equal(update(detector, [hand('contact')], 0), false);
  assert.equal(update(detector, [hand('contact')], 70), false);
  assert.equal(update(detector, [hand('inward')], 110), true);
  assert.equal(update(detector, [hand('inward')], 150), false);
  update(detector, [hand('contact')], 200);
  update(detector, [hand('contact')], 270);
  assert.equal(update(detector, [hand('inward')], 310), false);
});

test('one contact frame followed by release in either direction switches', () => {
  const detector = createSnapDetector();
  update(detector, [hand('contact')], 0);
  update(detector, [hand('contact')], 70);
  assert.equal(update(detector, [hand('open')], 100), true);
  detector.reset();
  update(detector, [hand('contact')], 0);
  assert.equal(update(detector, [hand('inward')], 30), true);
});

test('slow separation and opening without prior contact do not switch', () => {
  const detector = createSnapDetector();
  assert.equal(update(detector, [hand('open')], 0), false);
  detector.reset();
  update(detector, [hand('contact')], 0);
  update(detector, [hand('contact')], 70);
  const intermediate = hand('contact');
  intermediate[8] = { x: 260 / 640, y: 150 / 480 };
  update(detector, [intermediate], 170);
  update(detector, [intermediate], 300);
  update(detector, [intermediate], 420);
  assert.equal(update(detector, [hand('inward')], 470), false);
});

test('result order changes do not mix two hands', () => {
  const detector = createSnapDetector();
  update(detector, [hand('contact', 150), hand('open', 470)], 0);
  update(detector, [hand('open', 470), hand('contact', 150)], 70);
  assert.equal(update(detector, [hand('open', 470), hand('inward', 150)], 110), true);
});

test('brief tracking occlusion is tolerated; long loss and reset discard contacts', () => {
  const detector = createSnapDetector();
  update(detector, [hand('contact')], 0);
  update(detector, [hand('contact')], 70);
  update(detector, [], 100);
  assert.equal(update(detector, [hand('inward')], 130), true);
  detector.reset();
  update(detector, [hand('contact')], 170);
  update(detector, [hand('contact')], 240);
  update(detector, [], 400);
  assert.equal(update(detector, [hand('inward')], 470), false);
  update(detector, [hand('contact')], 500);
  detector.reset();
  assert.equal(update(detector, [hand('inward')], 540), false);
});

test('near-contact and modest index finger motion are sufficient', () => {
  const detector = createSnapDetector();
  const contact = hand('contact');
  contact[8] = { x: 248 / 640, y: 150 / 480 };
  const release = hand('contact');
  release[8] = { x: 272 / 640, y: 150 / 480 };
  update(detector, [contact], 0);
  assert.equal(detector.isReady(0), true);
  assert.equal(update(detector, [release], 180), true);
  assert.equal(detector.isReady(181), false);
});
