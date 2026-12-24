import { describe, expect, it } from 'vitest';

import { findFreeName } from './findFreeName';

describe('findFreeName', () => {
  it('counts up until the name is free', () => {
    expect(findFreeName('new-agent', [])).toBe('new-agent');
    expect(findFreeName('new-agent', ['new-agent', 'new-agent-2'])).toBe(
      'new-agent-3'
    );
  });
});
