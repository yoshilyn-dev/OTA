import { describe, expect, it } from 'vitest';

import { measureLoudness } from './measureLoudness';

describe('measureLoudness', () => {
  it('is zero for nothing and for silence', () => {
    expect(measureLoudness(new Float32Array())).toBe(0);
    expect(measureLoudness(new Float32Array(10))).toBe(0);
  });
  it('counts both halves of a wave', () => {
    expect(measureLoudness(new Float32Array([0.5, -0.5]))).toBeCloseTo(0.5);
  });
});
