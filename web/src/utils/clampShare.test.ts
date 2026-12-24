import { describe, expect, it } from 'vitest';

import { clampShare } from './clampShare';

describe('clampShare', () => {
  it('leaves a normal share alone', () => {
    expect(clampShare(46, 1400)).toBe(46);
  });
  it('stops before one of the sides gets too narrow', () => {
    expect(clampShare(5, 1000)).toBe(40);
    expect(clampShare(95, 1000)).toBe(58);
  });
  it('splits evenly when there is no room for both', () => {
    expect(clampShare(20, 700)).toBe(50);
  });
});
