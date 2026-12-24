import { describe, expect, it } from 'vitest';

import { ditherLight } from './ditherLight';

const scene = { width: 80, height: 100, floor: 88 };
const average = (glow: number, from: number, to: number) => {
  const pixels = ditherLight({
    ...scene,
    lights: [{ x: 20, width: 20, glow }],
  });
  let sum = 0;
  for (let y = 40; y < 60; y += 1) {
    for (let x = from; x < to; x += 1) sum += pixels[(y * 80 + x) * 4] ?? 0;
  }
  return sum / (20 * (to - from));
};

describe('ditherLight', () => {
  it('fills every pixel', () => {
    const pixels = ditherLight({ ...scene, lights: [] });
    expect(pixels).toHaveLength(80 * 100 * 4);
    expect(pixels.filter((_, index) => index % 4 === 3)).not.toContain(0);
  });
  it('is as black as the board without light', () => {
    expect(average(0, 0, 80)).toBe(11);
  });
  it('lights up its own column only', () => {
    expect(average(1, 12, 28)).toBeGreaterThan(20);
    expect(average(1, 50, 80)).toBe(11);
    expect(average(0.5, 12, 28)).toBeLessThan(average(1, 12, 28));
  });
  it('draws the floor as one line', () => {
    const pixels = ditherLight({ ...scene, lights: [] });
    const row = pixels.slice(88 * 80 * 4, 89 * 80 * 4);
    expect(
      row.filter((_, index) => index % 4 === 0).every((v) => v === 58)
    ).toBe(true);
  });
});
