import { describe, expect, it } from 'vitest';

import { toSlug } from './toSlug';

describe('toSlug', () => {
  it('makes an id nobody has', () => {
    expect(toSlug('Quick fix!', [])).toBe('quick-fix');
    expect(toSlug('Quick fix', ['quick-fix', 'quick-fix-2'])).toBe(
      'quick-fix-3'
    );
    expect(toSlug('Done', [])).toBe('done-2');
    expect(toSlug('日本', [])).toBe('new');
    expect(toSlug('a'.repeat(80), [])).toHaveLength(36);
  });
});
