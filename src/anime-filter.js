import { createShaderFilter } from './shader-filter.js';

export const animeFragmentSource = `
precision mediump float;
uniform sampler2D camera;
uniform vec2 resolution;
uniform vec4 frame;
uniform float time;
uniform float motion;
varying vec2 uv;

float luminance(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

void main() {
  vec2 pixel = uv * resolution;
  if (pixel.x < frame.x || pixel.y < frame.y ||
      pixel.x > frame.x + frame.z || pixel.y > frame.y + frame.w) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 texel = 1.8 / resolution;
  vec3 center = texture2D(camera, uv).rgb;
  vec3 left = texture2D(camera, uv - vec2(texel.x, 0.0)).rgb;
  vec3 right = texture2D(camera, uv + vec2(texel.x, 0.0)).rgb;
  vec3 top = texture2D(camera, uv - vec2(0.0, texel.y)).rgb;
  vec3 bottom = texture2D(camera, uv + vec2(0.0, texel.y)).rgb;
  // Edge-preserving smoothing removes camera texture without blurring silhouettes.
  vec4 weights = exp(-vec4(length(center-left), length(center-right),
    length(center-top), length(center-bottom)) * 12.0);
  vec3 source = (center * 2.0 + left * weights.x + right * weights.y
    + top * weights.z + bottom * weights.w) / (2.0 + dot(weights, vec4(1.0)));
  float light = luminance(source);
  float band = 0.16 + step(0.20, light) * 0.24
    + step(0.43, light) * 0.27 + step(0.70, light) * 0.27;
  vec3 pigment = source / max(light, 0.12);
  vec3 color = pigment * band;
  color = mix(vec3(luminance(color)), color, 1.45);
  color = floor(clamp(color, 0.0, 1.0) * 5.0 + 0.5) / 5.0;
  // Cool indigo shadows and warm paper highlights replace photographic lighting.
  color = mix(color * vec3(0.65, 0.68, 1.0), color * vec3(1.10, 1.02, 0.86),
    smoothstep(0.15, 0.65, light));
  float tl = luminance(texture2D(camera, uv - texel).rgb);
  float tr = luminance(texture2D(camera, uv + vec2(texel.x, -texel.y)).rgb);
  float bl = luminance(texture2D(camera, uv + vec2(-texel.x, texel.y)).rgb);
  float br = luminance(texture2D(camera, uv + texel).rgb);
  float dx = tr + 2.0 * luminance(right) + br - tl - 2.0 * luminance(left) - bl;
  float dy = bl + 2.0 * luminance(bottom) + br - tl - 2.0 * luminance(top) - tr;
  float ink = smoothstep(0.18, 0.65, length(vec2(dx, dy)));
  color = mix(color, vec3(0.025, 0.02, 0.055), ink * 0.96);
  // Fine manga hatch marks are restricted to shadows.
  float hatch = 1.0 - smoothstep(0.8, 1.5, mod(pixel.x + pixel.y * 0.72, 7.0));
  color *= 1.0 - hatch * (1.0 - smoothstep(0.16, 0.44, light)) * 0.32;

  vec2 local = (pixel - frame.xy) / frame.zw;
  vec2 centered = local - 0.5;
  float radius = length(centered);
  float angle = atan(centered.y, centered.x);
  float clock = floor(time * 12.0) / 12.0 * motion;
  // Flowing amber chakra at the edges, keeping the subject visible in the center.
  float edge = 1.0 - smoothstep(0.0, 0.22,
    min(min(local.x, 1.0 - local.x), min(local.y, 1.0 - local.y)));
  float flow = 0.5 + 0.5 * sin(angle * 12.0 + radius * 22.0 - clock * 6.0);
  float flame = sin(local.x * 39.0 + sin(local.x * 17.0 - clock * 4.0) * 3.0 + clock * 7.0);
  float flameHeight = 0.10 + 0.055 * flame + 0.025 * sin(local.x * 75.0 + clock * 9.0);
  float fire = smoothstep(1.0 - flameHeight - 0.025, 1.0 - flameHeight, local.y);
  float aura = edge * (0.24 + 0.24 * flow);
  color = mix(color, vec3(1.0, 0.36, 0.025), aura);
  color = mix(color, vec3(1.0, 0.65, 0.08), fire * 0.75);

  // Short held poses give these accents the cadence of hand-drawn animation.
  float streak = pow(max(0.0, sin(angle * 53.0 + sin(angle * 9.0) * 3.0 + clock * 1.8)), 18.0);
  float travel = 0.5 + 0.5 * sin(radius * 55.0 - clock * 20.0 + angle * 3.0);
  float strokes = streak * smoothstep(0.22, 0.66, radius) * (0.45 + travel * 0.55);
  color = mix(color, vec3(1.0, 0.88, 0.53), strokes * 0.72);
  float darkStroke = pow(max(0.0, cos(angle * 37.0 - clock * 0.8)), 36.0);
  color = mix(color, vec3(0.12, 0.045, 0.10), darkStroke * smoothstep(0.40, 0.72, radius) * 0.55);
  vec2 aspect = vec2(frame.z / max(frame.w, 1.0), 1.0);
  for (int i = 0; i < 20; i++) {
    float seed = float(i) + 1.0;
    vec2 spark = vec2(hash(seed), fract(hash(seed + 19.0) - clock * (0.08 + hash(seed + 7.0) * 0.12)));
    float d = length((local - spark) * aspect);
    float glow = exp(-d * 120.0) * (0.5 + 0.5 * sin(clock * 3.0 + seed));
    color += vec3(1.0, 0.48, 0.08) * glow * 0.8;
  }
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

export function createAnimeFilter(canvas) {
  return createShaderFilter(canvas, animeFragmentSource);
}
