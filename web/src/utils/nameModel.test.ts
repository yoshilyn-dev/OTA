import { describe, expect, it } from 'vitest';

import { nameModel } from './nameModel';

describe('nameModel', () => {
  it.each([
    ['claude-haiku-5-5', 'Haiku 5.5'],
    ['claude-opus-5', 'Opus 5'],
    ['claude-haiku-4-5-20251001', 'Haiku 4.5'],
    ['something', 'Something'],
  ])('turns %s into %s', (id, name) => {
    expect(nameModel(id)).toBe(name);
  });
});
