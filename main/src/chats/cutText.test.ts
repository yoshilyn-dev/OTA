import { describe, expect, it } from 'vitest';

import { cutText } from './cutText';

describe('cutText', () => {
  it('leaves short text alone', () => {
    expect(cutText('short', 5)).toBe('short');
  });
  it('says how much is missing', () => {
    expect(cutText('a'.repeat(1500), 10)).toBe(
      `${'a'.repeat(10)}\n… 1,490 more characters`
    );
  });
});
