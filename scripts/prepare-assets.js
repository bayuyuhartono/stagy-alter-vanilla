import { cp, mkdir } from 'node:fs/promises';

// Serve WASM locally so it always matches the installed MediaPipe package.
await mkdir(new URL('../public/wasm/', import.meta.url), { recursive: true });
await cp(
  new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url),
  new URL('../public/wasm/', import.meta.url),
  { recursive: true },
);
