import type { Point, HandLandmarks } from "./types.ts";

interface HandTrack {
  wrist: Point;
  seenAt: number;
  contactSince?: number;
  contact?: { time: number; index: Point };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Lenient visual snap: observe thumb-index contact, then a clear release.
// One contact frame is enough; no fixed release direction or microphone needed.
export function createSnapDetector() {
  let tracks: HandTrack[] = [];
  let lastTime = -Infinity;
  let cooldownUntil = 0;

  return {
    reset() {
      tracks = [];
      lastTime = -Infinity;
      cooldownUntil = 0;
    },
    isReady(now: number) {
      return (
        now >= cooldownUntil &&
        tracks.some((track) => track.contact && now - track.contact.time <= 350)
      );
    },
    update(
      hands: readonly HandLandmarks[],
      width: number,
      height: number,
      now: number,
    ) {
      if (now <= lastTime || now - lastTime > 300) tracks = [];
      lastTime = now;
      const available = new Set(tracks);
      let snapped = false;
      tracks = hands
        .map((landmarks) => {
          const points = landmarks.map(({ x, y }) => ({
            x: x * width,
            y: y * height,
          }));
          const wrist = points[0];
          const palm = distance(wrist, points[9]);
          if (palm < 12) return null;
          // Match by wrist position so swapping MediaPipe result order cannot fire a snap.
          const previous = [...available].sort(
            (a, b) => distance(a.wrist, wrist) - distance(b.wrist, wrist),
          )[0];
          const track =
            previous && distance(previous.wrist, wrist) < palm * 2
              ? previous
              : { wrist, seenAt: now };
          available.delete(track);
          track.wrist = wrist;
          track.seenAt = now;
          const index = {
            x: (points[8].x - wrist.x) / palm,
            y: (points[8].y - wrist.y) / palm,
          };
          const gap = distance(points[4], points[8]) / palm;
          if (now < cooldownUntil) {
            track.contactSince = undefined;
            track.contact = undefined;
            return track;
          }
          if (gap < 0.42) {
            track.contactSince ??= now;
            track.contact = { time: now, index };
          } else if (gap > 0.65 && track.contact) {
            const { time, index: contactIndex } = track.contact;
            const travel = distance(index, contactIndex);
            if (
              now - time <= 350 &&
              now - (track.contactSince ?? now) < 2500 &&
              travel > 0.12
            ) {
              snapped = true;
              cooldownUntil = now + 850;
            }
            track.contact = undefined;
            track.contactSince = undefined;
          } else if (track.contact && now - track.contact.time > 350) {
            track.contact = undefined;
            track.contactSince = undefined;
          }
          return track;
        })
        .filter((track): track is HandTrack => track !== null)
        .concat([...available].filter((track) => now - track.seenAt <= 120));
      return snapped;
    },
  };
}
