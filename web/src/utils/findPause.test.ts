import { describe, expect, it } from 'vitest';

import { findPause } from './findPause';

const RATE = 16_000;

describe('findPause', () => {
  it('leaves a short recording whole', () => {
    expect(findPause(new Float32Array(11 * RATE).fill(0.1))).toBe(0);
  });
  it('cuts inside the quiet moment', () => {
    const samples = new Float32Array(14 * RATE).fill(0.1);
    samples.fill(0, 8 * RATE, 9 * RATE);
    const cut = findPause(samples);
    expect(cut).toBeGreaterThan(8 * RATE);
    expect(cut).toBeLessThan(9 * RATE);
  });
});
