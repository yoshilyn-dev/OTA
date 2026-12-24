import { describe, expect, it } from 'vitest';

import { joinWords } from './joinWords';

describe('joinWords', () => {
  it('puts "and" before the last one only', () => {
    expect(joinWords([])).toBe('');
    expect(joinWords(['Backend'])).toBe('Backend');
    expect(joinWords(['Backend', 'Frontend'])).toBe('Backend and Frontend');
    expect(joinWords([12, 13, 14])).toBe('12, 13 and 14');
  });
});
