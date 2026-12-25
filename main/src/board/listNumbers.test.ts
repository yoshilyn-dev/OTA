import { expect, it } from 'vitest';

import { listNumbers } from './listNumbers';

it('writes numbers the way you say them', () => {
  expect(listNumbers([4])).toBe('4');
  expect(listNumbers([4, 5])).toBe('4 and 5');
  expect(listNumbers([4, 5, 6])).toBe('4, 5 and 6');
});
