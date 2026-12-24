import { expect, it } from 'vitest';

import type { LimitSchema } from './board';
import { isResting } from './isResting';

it('rests at your level and when all is used, not before or past it', () => {
  const rests = (state: LimitSchema['state']) =>
    isResting({ used: 80, until: 0, state });
  expect(rests('resting') && rests('full')).toBe(true);
  expect(rests('near') || rests('past') || isResting(null)).toBe(false);
});
