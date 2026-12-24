import { describe, expect, it } from 'vitest';

import { fitEffort } from './fitEffort';

describe('fitEffort', () => {
  it('keeps a supported level', () => {
    expect(fitEffort('high', ['low', 'medium', 'high'])).toBe('high');
  });
  it('steps down to the nearest supported level', () => {
    expect(fitEffort('xhigh', ['low', 'medium', 'high', 'max'])).toBe('high');
  });
});
