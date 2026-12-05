import type { FrameRect } from "../tracking/types.ts";
import type { PixiFilterName } from "./catalog.ts";
import type { Filter } from "pixi.js";

import {
  Application,
  ColorMatrixFilter,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Texture,
  VideoSource,
} from "pixi.js";
import {
  AdjustmentFilter,
  AdvancedBloomFilter,
  CRTFilter,
  GlitchFilter,
  OldFilmFilter,
  PixelateFilter,
  RGBSplitFilter,
} from "pixi-filters";

export async function createPixiFilter(
  canvas: HTMLCanvasElement,
  initialFilter: PixiFilterName = "cyberpunk",
) {
  const app = new Application();
  await app.init({
    canvas,
    width: 640,
    height: 480,
    backgroundAlpha: 0,
    autoStart: false,
    sharedTicker: false,
    preference: "webgl",
    resolution: 1,
    antialias: false,
  });
  const layer = new Container();
  const mask = new Graphics();
  app.stage.addChild(layer, mask);
  layer.mask = mask;
  const adjustment = new AdjustmentFilter({
    contrast: 1.35,
    saturation: 1.6,
    red: 1.12,
    green: 0.9,
    blue: 1.4,
  });
  const rgb = new RGBSplitFilter({
    red: { x: -2, y: 0 },
    green: { x: 0, y: 0 },
    blue: { x: 2, y: 0 },
  });
  const glitch = new GlitchFilter({
    slices: 7,
    offset: 0,
    red: { x: 0, y: 0 },
    green: { x: 0, y: 0 },
    blue: { x: 0, y: 0 },
  });
  const bloom = new AdvancedBloomFilter({
    threshold: 0.55,
    bloomScale: 0.7,
    brightness: 1.05,
    blur: 3,
    quality: 3,
  });
  const crt = new CRTFilter({
    curvature: 0,
    lineWidth: 1.2,
    lineContrast: 0.18,
    noise: 0.025,
    vignetting: 0.12,
  });
  const filmTone = new ColorMatrixFilter();
  // Lift blacks and soften highlights for a faded print, rather than full sepia.
  filmTone.matrix = [
    0.9, 0.03, 0, 0, 0.055, 0.02, 0.86, 0.02, 0, 0.045, 0, 0.04, 0.8, 0, 0.055,
    0, 0, 0, 1, 0,
  ];
  const filmGrain = new OldFilmFilter({
    sepia: 0.14,
    noise: 0.12,
    noiseSize: 1,
    scratch: 0.06,
    scratchDensity: 0.08,
    scratchWidth: 1,
    vignetting: 0.25,
    vignettingAlpha: 0.35,
    vignettingBlur: 0.6,
  });
  const digicamTone = new AdjustmentFilter({
    contrast: 1.38,
    saturation: 1.22,
    brightness: 1.15,
    gamma: 0.9,
    red: 0.95,
    green: 1.02,
    blue: 1.12,
  });
  const digicamBloom = new AdvancedBloomFilter({
    threshold: 0.78,
    bloomScale: 0.3,
    brightness: 1,
    blur: 2,
    quality: 2,
  });
  const presets: Record<PixiFilterName, Filter[]> = {
    pixel: [new PixelateFilter(12)],
    cyberpunk: [adjustment, rgb, glitch, bloom, crt],
    analog: [filmTone, filmGrain],
    digicam: [new PixelateFilter(2), digicamTone, digicamBloom],
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let selected = initialFilter;
  let source: VideoSource | undefined;
  let sprite: Sprite | undefined;
  let texture: Texture | undefined;
  let glitchTick = -1;

  return {
    setFilter(name: PixiFilterName) {
      if (!presets[name]) throw new Error(`Unknown filter: ${name}`);
      selected = name;
      if (sprite) sprite.filters = presets[selected];
    },
    clear() {
      layer.visible = false;
      app.render();
    },
    draw(video: HTMLVideoElement, rect: FrameRect, timestamp: number) {
      if (!source) {
        source = new VideoSource({ resource: video, autoPlay: false });
        source.autoUpdate = false;
        texture = new Texture({ source });
        sprite = new Sprite(texture);
        sprite.filters = presets[selected];
        layer.addChild(sprite);
      }
      if (!sprite) return;
      if (
        app.screen.width !== video.videoWidth ||
        app.screen.height !== video.videoHeight
      ) {
        app.renderer.resize(video.videoWidth, video.videoHeight);
        source.resize(video.videoWidth, video.videoHeight);
      }
      sprite.width = video.videoWidth;
      sprite.height = video.videoHeight;
      sprite.filterArea = new Rectangle(
        0,
        0,
        video.videoWidth,
        video.videoHeight,
      );
      source.update();
      mask.clear().rect(rect.x, rect.y, rect.width, rect.height).fill(0xffffff);
      const seconds = reducedMotion.matches ? 0 : timestamp / 1000;
      if (selected === "cyberpunk") {
        const tick = Math.floor(seconds * 9);
        if (tick !== glitchTick) {
          glitchTick = tick;
          glitch.seed = Math.abs((Math.sin(tick * 12.9898) * 43758.5453) % 1);
          glitch.refresh();
        }
        glitch.offset =
          !reducedMotion.matches && Math.sin(seconds * 3.1) > 0.93 ? 7 : 0;
        rgb.redX = -2 - Math.sin(seconds * 1.5) * 0.8;
        rgb.blueX = 2 + Math.sin(seconds * 1.5) * 0.8;
        crt.time = seconds;
        crt.seed = reducedMotion.matches
          ? 0.5
          : (Math.sin(seconds * 2) + 1) / 2;
      } else if (selected === "analog") {
        filmGrain.seed = reducedMotion.matches
          ? 0.5
          : Math.abs(Math.sin(Math.floor(seconds * 12) * 12.9898));
      }
      layer.visible = true;
      app.render();
    },
    dispose() {
      if (sprite) sprite.filters = [];
      Object.values(presets)
        .flat()
        .forEach((filter) => filter.destroy());
      app.destroy(
        { removeView: false },
        { children: true, texture: false, textureSource: false },
      );
      texture?.destroy(true);
    },
  };
}
