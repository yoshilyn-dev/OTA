import { describe, expect, it } from 'vitest';

import { explainError } from './explainError';

describe('explainError', () => {
  it('gives the plain message', () => {
    expect(explainError(new Error('No room.'))).toBe('No room.');
    expect(explainError('No room.')).toBe('No room.');
  });
});
