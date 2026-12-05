import type { FrameRect } from "../tracking/types.ts";
import type { FilterName } from "./catalog.ts";

import { applyNegative, applyPosterize } from "./pixel-effects.ts";

export const funkyWindowFilters = new Set<FilterName>([
  "negative",
  "posterize",
]);

export function createFunkyFilter(
  background: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
) {
  // Clear any prefixed invert left behind by the previous renderer during HMR.
  overlay.style.filter = "none";
  overlay.style.webkitFilter = "none";
  const backgroundContext = background.getContext("2d")!;
  const overlayContext = overlay.getContext("2d")!;
  const working = document.createElement("canvas");
  const workingContext = working.getContext("2d", {
    willReadFrequently: true,
  })!;
  const processed = document.createElement("canvas");
  const processedContext = processed.getContext("2d")!;
  let lastVideoTime = -1;

  return {
    clear() {
      backgroundContext.clearRect(0, 0, background.width, background.height);
      overlayContext.clearRect(0, 0, overlay.width, overlay.height);
      lastVideoTime = -1;
    },
    draw(
      video: HTMLVideoElement,
      rect: FrameRect | null,
      name: FilterName,
      _now: number,
    ) {
      const width = video.videoWidth;
      const height = video.videoHeight;
      for (const canvas of [background, overlay, working, processed]) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
      }
      if (video.currentTime !== lastVideoTime) {
        workingContext.drawImage(video, 0, 0, width, height);
        lastVideoTime = video.currentTime;
      }
      backgroundContext.drawImage(working, 0, 0);
      overlayContext.clearRect(0, 0, width, height);
      if (!rect || !funkyWindowFilters.has(name)) return;
      const image = workingContext.getImageData(0, 0, width, height);
      if (name === "negative") applyNegative(image);
      else applyPosterize(image);
      processedContext.putImageData(image, 0, 0);
      overlayContext.save();
      overlayContext.beginPath();
      overlayContext.rect(rect.x, rect.y, rect.width, rect.height);
      overlayContext.clip();
      overlayContext.drawImage(processed, 0, 0);
      overlayContext.restore();
    },
  };
}
