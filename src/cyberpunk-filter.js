import { createShaderFilter } from './shader-filter.js';

const fragmentSource = `
precision mediump float;
uniform sampler2D camera;
uniform vec2 resolution;
uniform vec4 frame;
uniform float time;
uniform float motion;
varying vec2 uv;

float luminance(vec3 color) { return dot(color, vec3(0.299, 0.587, 0.114)); }
float hash(float seed) { return fract(sin(seed * 127.1) * 43758.5453); }

void main() {
  vec2 pixel = uv * resolution;
  if (pixel.x < frame.x || pixel.y < frame.y ||
      pixel.x > frame.x + frame.z || pixel.y > frame.y + frame.w) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 local = (pixel - frame.xy) / frame.zw;
  float clock = time * motion;
  float tick = floor(clock * 9.0);
  float strip = floor(pixel.y / 18.0);
  // Short, sparse horizontal glitches instead of full-screen flashing.
  float glitch = step(0.92, hash(strip + tick * 17.0)) * motion;
  float shift = (hash(strip + tick * 5.0) - 0.5) * 0.022 * glitch;
  vec2 sampleUV = clamp(uv + vec2(shift, 0.0), vec2(0.0), vec2(1.0));
  vec2 texel = 1.5 / resolution;
  vec3 source = texture2D(camera, sampleUV).rgb;
  float split = 1.5 + glitch * 4.0;
  source.r = texture2D(camera, clamp(sampleUV + vec2(split / resolution.x, 0.0), 0.0, 1.0)).r;
  source.b = texture2D(camera, clamp(sampleUV - vec2(split / resolution.x, 0.0), 0.0, 1.0)).b;
  float light = luminance(source);
  vec3 cyan = vec3(0.025, 0.95, 1.0);
  vec3 magenta = vec3(1.0, 0.055, 0.61);
  vec3 shadows = vec3(0.035, 0.02, 0.13);
  vec3 color = mix(shadows, cyan * 0.75, smoothstep(0.04, 0.52, light));
  color = mix(color, magenta, smoothstep(0.45, 0.88, light) * 0.65);
  color = mix(color, vec3(0.80, 0.98, 1.0), smoothstep(0.80, 1.0, light) * 0.75);
  color = mix(color, source, 0.24);

  float dx = luminance(texture2D(camera, sampleUV + vec2(texel.x, 0.0)).rgb)
    - luminance(texture2D(camera, sampleUV - vec2(texel.x, 0.0)).rgb);
  float dy = luminance(texture2D(camera, sampleUV + vec2(0.0, texel.y)).rgb)
    - luminance(texture2D(camera, sampleUV - vec2(0.0, texel.y)).rgb);
  float outline = smoothstep(0.06, 0.30, length(vec2(dx, dy)));
  vec3 neon = mix(cyan, magenta, smoothstep(0.15, 0.85, local.x));
  color += neon * outline * 0.65;

  float scanline = 0.94 + 0.06 * sin(pixel.y * 2.1 - clock * 3.0);
  color *= scanline;
  float sweepY = fract(clock * 0.17);
  float sweep = 1.0 - smoothstep(0.0, 0.035, abs(local.y - sweepY));
  color += cyan * sweep * 0.17;

  // Holographic grid fades toward the subject at the center.
  vec2 grid = abs(fract(local * vec2(16.0, 12.0)) - 0.5);
  float gridLine = smoothstep(0.46, 0.50, max(grid.x, grid.y));
  float edge = smoothstep(0.20, 0.62, length(local - 0.5));
  color += cyan * gridLine * edge * 0.12;
  float noise = hash(floor(pixel.x / 2.0) + floor(pixel.y / 2.0) * 37.0 + tick) - 0.5;
  color += noise * 0.035;
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

export function createCyberpunkFilter(canvas) {
  return createShaderFilter(canvas, fragmentSource);
}
