import { describe, expect, it } from 'vitest';

import { describeMood } from './describeMood';

const mood = { project: 'D:\\shop', working: 2, yours: 0 };

describe('describeMood', () => {
  it('puts what needs you first', () => {
    expect(describeMood({ ...mood, yours: 1 })).toBe('Needs you');
    expect(describeMood(mood)).toBe('2 working');
    expect(describeMood({ ...mood, working: 0 })).toBe('Nobody is working');
    expect(describeMood(undefined)).toBe('Nobody is working');
  });
});
