import { describe, expect, it } from 'vitest';

import { isNearEnd } from './isNearEnd';

const box = { scrollHeight: 10_000, clientHeight: 800 };

describe('isNearEnd', () => {
  it('says so a little before the end', () => {
    expect(isNearEnd({ ...box, scrollTop: 0 })).toBe(false);
    expect(isNearEnd({ ...box, scrollTop: 8500 })).toBe(true);
  });
  it('counts from the bottom when the list starts there', () => {
    expect(isNearEnd({ ...box, scrollTop: -100 })).toBe(false);
    expect(isNearEnd({ ...box, scrollTop: -8500 })).toBe(true);
  });
});
