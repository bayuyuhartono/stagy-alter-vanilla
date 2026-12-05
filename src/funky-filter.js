import './vendor/funky.js';
import { applyNegative, applyPosterize } from './pixel-effects.js';

export const funkyWindowFilters = new Set(['negative', 'posterize']);

// Reuse Funky's original effects without starting its legacy webcam/timer loop.
function effectInstance(canvas) {
  const effect = Object.create(window.funky.prototype);
  effect.events = {};
  effect.videoBound = { width: 0, height: 0 };
  effect.frontCanvas = canvas;
  return effect;
}

export function createFunkyFilter(background, overlay) {
  // Clear any prefixed invert left behind by the previous renderer during HMR.
  overlay.style.filter = 'none';
  overlay.style.webkitFilter = 'none';
  const backgroundContext = background.getContext('2d');
  const overlayContext = overlay.getContext('2d');
  const working = document.createElement('canvas');
  const workingContext = working.getContext('2d', { willReadFrequently: true });
  const processed = document.createElement('canvas');
  const processedContext = processed.getContext('2d');
  const scramble = effectInstance(background);
  scramble.effectRandomOffset(true);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastScramble = -Infinity;
  let lastVideoTime = -1;

  return {
    clear() {
      backgroundContext.clearRect(0, 0, background.width, background.height);
      overlayContext.clearRect(0, 0, overlay.width, overlay.height);
      lastVideoTime = -1;
      lastScramble = -Infinity;
    },
    draw(video, rect, name, now) {
      const width = video.videoWidth;
      const height = video.videoHeight;
      for (const canvas of [background, overlay, working, processed]) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
      }
      scramble.videoBound = { width, height };
      if (video.currentTime !== lastVideoTime) {
        workingContext.drawImage(video, 0, 0, width, height);
        lastVideoTime = video.currentTime;
      }
      // Funky's CPU scramble is capped at 24fps; tracking remains on camera frames.
      if (now - lastScramble >= 1000 / 24) {
        const image = workingContext.getImageData(0, 0, width, height);
        if (reducedMotion.matches) {
          // Avoid random pixel jitter when reduced motion is requested.
          backgroundContext.drawImage(working, 0, 0);
        } else {
          scramble.emit('draw', image, () => {});
          backgroundContext.putImageData(image, 0, 0);
        }
        lastScramble = now;
      }
      overlayContext.clearRect(0, 0, width, height);
      if (!rect || !funkyWindowFilters.has(name)) return;
      const image = workingContext.getImageData(0, 0, width, height);
      if (name === 'negative') applyNegative(image);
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
