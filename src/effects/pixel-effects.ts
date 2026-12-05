// Funky's negative is a legacy prefixed CSS invert. Apply the same RGB inversion
// to the pixels so it also works when that CSS property is not supported.
export function applyNegative<T extends { data: Uint8ClampedArray }>(
  image: T,
): T {
  for (let i = 0; i < image.data.length; i += 4) {
    image.data[i] = 255 - image.data[i];
    image.data[i + 1] = 255 - image.data[i + 1];
    image.data[i + 2] = 255 - image.data[i + 2];
  }
  return image;
}

// Funky's midpoint quantization, with four bands instead of its subtle eight.
export function applyPosterize<T extends { data: Uint8ClampedArray }>(
  image: T,
  levels = 4,
): T {
  const step = 256 / levels;
  for (let i = 0; i < image.data.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) {
      image.data[i + channel] =
        Math.floor(image.data[i + channel] / step) * step + step / 2 - 1;
    }
  }
  return image;
}
