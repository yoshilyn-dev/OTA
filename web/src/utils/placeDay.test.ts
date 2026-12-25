import { expect, it } from 'vitest';

import { placeDay } from './placeDay';

const NOW = new Date(2026, 11, 25, 12).getTime();

it('fits a day into a sentence', () => {
  expect(placeDay('2026-12-25', NOW)).toBe('today');
  expect(placeDay('2026-12-24', NOW)).toBe('yesterday');
  expect(placeDay('2026-12-23', NOW)).toBe('on 23 Dec');
});
