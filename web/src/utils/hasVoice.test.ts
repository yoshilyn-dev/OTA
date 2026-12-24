import { describe, expect, it } from 'vitest';

import { hasVoice } from './hasVoice';

describe('hasVoice', () => {
  it('ignores a quiet room', () => {
    expect(hasVoice(new Float32Array(16_000).fill(0.002))).toBe(false);
  });
  it('hears one short word in a long silence', () => {
    const samples = new Float32Array(16_000);
    samples.fill(0.1, 8000, 10_000);
    expect(hasVoice(samples)).toBe(true);
  });
});
