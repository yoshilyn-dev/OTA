import { expect, it } from 'vitest';

import { nameUsageDay } from './nameUsageDay';

const NOW = new Date(2026, 11, 25, 0, 30).getTime();

it('names a day from the usage', () => {
  expect(nameUsageDay('2026-12-25', NOW)).toBe('Today');
  expect(nameUsageDay('2026-12-24', NOW)).toBe('Yesterday');
  expect(nameUsageDay('2026-11-26', NOW)).toBe('26 Nov');
});
