import type { Point, FrameRect, HandLandmarks } from "./types.ts";

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const subtract = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

function extended(points: Point[], base: number, joint: number, tip: number) {
  const first = subtract(points[joint], points[base]);
  const second = subtract(points[tip], points[joint]);
  return (
    dot(first, second) >
      0.4 * Math.hypot(first.x, first.y) * Math.hypot(second.x, second.y) &&
    distance(points[base], points[tip]) >
      distance(points[base], points[joint]) * 1.25 &&
    distance(points[0], points[tip]) > distance(points[0], points[joint]) * 1.02
  );
}

// Work in video pixels so angles remain correct for non-square camera frames.
export function getLCorner(
  landmarks: HandLandmarks,
  width: number,
  height: number,
) {
  const p = landmarks.map(({ x, y }) => ({ x: x * width, y: y * height }));
  const palm = distance(p[0], p[9]);
  if (palm < 12 || !extended(p, 5, 6, 8)) return null;
  const index = subtract(p[8], p[5]);
  const thumb = subtract(p[4], p[2]);
  const indexLength = Math.hypot(index.x, index.y);
  const thumbLength = Math.hypot(thumb.x, thumb.y);
  if (thumbLength < palm * 0.45) return null;
  // Perspective can make a real L appear much narrower than ninety degrees.
  if (Math.abs(dot(index, thumb) / (indexLength * thumbLength)) > 0.85)
    return null;
  if (distance(p[4], p[5]) < palm * 0.45) return null;
  const otherFingers = [
    [9, 10, 12],
    [13, 14, 16],
    [17, 18, 20],
  ];
  if (otherFingers.every(([base, joint, tip]) => extended(p, base, joint, tip)))
    return null;

  // Intersect the index and thumb axes to estimate the elbow of the L.
  const offset = subtract(p[2], p[5]);
  const rawT = cross(offset, thumb) / cross(index, thumb);
  // Limit the intersection shift when perspective makes the axes unstable.
  const limit = (palm * 0.5) / indexLength;
  const t = Math.max(-limit, Math.min(limit, rawT));
  const corner = { x: p[5].x + t * index.x, y: p[5].y + t * index.y };
  return { ...corner, index, thumb };
}

export function findGestureFrame(
  hands: readonly HandLandmarks[],
  width: number,
  height: number,
): FrameRect | null {
  if (hands.length !== 2) return null;
  const [a, b] = hands.map((hand) => getLCorner(hand, width, height));
  if (!a || !b) return null;
  if (Math.abs(a.x - b.x) < width * 0.06 || Math.abs(a.y - b.y) < height * 0.06)
    return null;
  // Both L shapes should point into the rectangle, not away from each other.
  for (const [corner, opposite] of [
    [a, b],
    [b, a],
  ]) {
    const inward = subtract(opposite, corner);
    for (const axis of [corner.index, corner.thumb]) {
      if (
        dot(axis, inward) <
        -0.2 * Math.hypot(axis.x, axis.y) * Math.hypot(inward.x, inward.y)
      )
        return null;
    }
  }
  const x = Math.max(0, Math.min(a.x, b.x));
  const y = Math.max(0, Math.min(a.y, b.y));
  return {
    x,
    y,
    width: Math.min(width, Math.max(a.x, b.x)) - x,
    height: Math.min(height, Math.max(a.y, b.y)) - y,
  };
}

// Keep following a closing pinch after it stops looking like an L.
export function createGestureFrameTracker() {
  let reference: {
    frame: FrameRect;
    wrists: Point[];
    gaps: number[];
  } | null = null;

  return {
    reset() {
      reference = null;
    },
    update(hands: readonly HandLandmarks[], width: number, height: number) {
      const frame = findGestureFrame(hands, width, height);
      if (hands.length !== 2) return null;
      const measurements = hands.map((hand) => {
        const points = hand.map(({ x, y }) => ({ x: x * width, y: y * height }));
        const palm = distance(points[0], points[9]);
        return {
          wrist: points[0],
          palm,
          gap: distance(points[4], points[8]) / palm,
        };
      });
      if (measurements.some(({ palm }) => palm < 12)) return null;
      if (!reference) {
        if (!frame) return null;
        reference = {
          frame,
          wrists: measurements.map(({ wrist }) => wrist),
          gaps: measurements.map(({ gap }) => gap),
        };
      }
      const baseline = reference;
      const matchCost = (reversed: boolean) => measurements.reduce(
        (sum, measurement, index) => sum + distance(
          measurement.wrist, baseline.wrists[reversed ? 1 - index : index],
        ), 0,
      );
      if (matchCost(true) < matchCost(false)) measurements.reverse();
      if (measurements.some(({ wrist, palm }, index) =>
        distance(wrist, baseline.wrists[index]) > palm * 2,
      )) {
        reference = null;
        return null;
      }
      // Use the same contact threshold as snap detection, so no sliver remains.
      const scale = Math.min(1, ...measurements.map(({ gap }, index) =>
        Math.max(0, (gap - 0.42) / Math.max(0.01, baseline.gaps[index] - 0.42)),
      ));
      if (!frame && scale >= 0.9) return null;
      if (frame) {
        baseline.frame = frame;
        baseline.wrists = measurements.map(({ wrist }) => wrist);
      }
      const center = {
        x: baseline.frame.x + baseline.frame.width / 2,
        y: baseline.frame.y + baseline.frame.height / 2,
      };
      const frameWidth = baseline.frame.width * scale;
      const frameHeight = baseline.frame.height * scale;
      return {
        x: center.x - frameWidth / 2,
        y: center.y - frameHeight / 2,
        width: frameWidth,
        height: frameHeight,
      };
    },
  };
}
