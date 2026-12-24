import { describe, expect, it } from 'vitest';

import { describeRounds } from './describeRounds';

describe('describeRounds', () => {
  it('counts in plain words', () => {
    expect(describeRounds(0)).toBe('');
    expect(describeRounds(1)).toBe('Sent back once');
    expect(describeRounds(2)).toBe('Sent back twice');
    expect(describeRounds(3)).toBe('Sent back 3 times');
  });
});
