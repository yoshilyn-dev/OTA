const PATTERN = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36,
  14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
  61, 29, 53, 21,
];
const GREYS = [11, 22, 36, 58];
const NEAR_FLOOR = 26;

type Scene = {
  width: number;
  height: number;
  floor: number;
  lights: { x: number; width: number; glow: number }[];
};

export const ditherLight = ({
  width,
  height,
  floor,
  lights,
}: Scene): Uint8ClampedArray<ArrayBuffer> => {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const lit = lights.filter(({ glow }) => glow > 0.01);
  for (let y = 0; y < height; y += 1) {
    const above = floor - y;
    for (let x = 0; x < width; x += 1) {
      let light = Math.max(0, 1 - above / NEAR_FLOOR) * 0.7;
      if (above === 0) light = 3;
      else if (above < 0) light = 1.6 + above * 0.05;
      else {
        for (const one of lit) {
          const across = (x - one.x) / (one.width * 0.72);
          const up = above / (floor * 0.78);
          const inside = 1 - across * across - up * up;
          if (inside > 0) light += inside * 2.1 * one.glow;
        }
      }
      const step = Math.floor(light);
      const order = ((PATTERN[(y % 8) * 8 + (x % 8)] ?? 0) + 0.5) / 64;
      const level = Math.min(GREYS.length - 1, step + +(light - step > order));
      const at = (y * width + x) * 4;
      const grey = GREYS[level] ?? 0;
      pixels[at] = grey;
      pixels[at + 1] = grey;
      pixels[at + 2] = grey;
      pixels[at + 3] = 255;
    }
  }
  return pixels;
};
