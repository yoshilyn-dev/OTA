import { describe, expect, it } from 'vitest';

import { fitToScreen } from './fitToScreen';

describe('fitToScreen', () => {
  it('leaves a normal screen alone', () => {
    expect(fitToScreen(2, 1)).toBe(2);
    expect(fitToScreen(3, 2)).toBe(3);
  });
  it('fills whole pixels on an enlarged one', () => {
    expect(fitToScreen(2, 1.25) * 1.25).toBeCloseTo(3);
    expect(fitToScreen(1, 1.5) * 1.5).toBeCloseTo(2);
  });
});
