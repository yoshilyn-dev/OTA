import { describe, expect, it } from 'vitest';

import { countOpenFiles } from './countOpenFiles';

describe('countOpenFiles', () => {
  it('opens everything that is short', () => {
    expect(countOpenFiles(['a', 'b', ''])).toBe(3);
    expect(countOpenFiles([])).toBe(0);
  });
  it('stops before it gets long, but always opens the first', () => {
    const long = 'x'.repeat(9000);
    expect(countOpenFiles([long, long, 'a'])).toBe(1);
    expect(countOpenFiles(['x'.repeat(90_000), 'a'])).toBe(1);
  });
});
