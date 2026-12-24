import { describe, expect, it } from 'vitest';

import { isNewlyDone } from './isNewlyDone';

const review = { id: 1, step: 'review' } as const;
const done = { id: 1, step: 'done' } as const;

describe('isNewlyDone', () => {
  it('sees a ticket that was finished', () => {
    expect(isNewlyDone([review], [done])).toBe(true);
  });
  it('is quiet for old ones, and for ones that were thrown away', () => {
    expect(isNewlyDone([done], [done])).toBe(false);
    expect(isNewlyDone([], [done])).toBe(false);
    expect(isNewlyDone([review], [])).toBe(false);
  });
});
