import { describe, expect, it } from 'vitest';

import { describeRest } from './describeRest';

const until = new Date(2026, 11, 24, 20, 20).getTime();

describe('describeRest', () => {
  it('says until when it rests, and why', () => {
    expect(
      describeRest({ paused: false, resting: { used: 84.2, until } })
    ).toBe('Resting until 20:20. 84% of your 5-hour limit is used.');
  });
  it('puts your own pause first', () => {
    expect(describeRest({ paused: true, resting: { used: 84, until } })).toBe(
      'Paused. Nothing new starts until you resume.'
    );
  });
  it('is quiet otherwise', () => {
    expect(describeRest({ paused: false, resting: null })).toBe('');
  });
});
