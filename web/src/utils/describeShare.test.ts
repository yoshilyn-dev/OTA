import { expect, it } from 'vitest';

import { describeShare } from './describeShare';

it('rounds a share', () => {
  expect(describeShare(1, 3)).toBe('33%');
  expect(describeShare(5, 5)).toBe('100%');
});

it('does not call something small nothing', () => {
  expect(describeShare(1, 1000)).toBe('Under 1%');
});
