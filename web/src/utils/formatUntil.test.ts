import { expect, it } from 'vitest';

import { formatUntil } from './formatUntil';

it('names the day only when it is not today', () => {
  const now = new Date(2026, 11, 24, 12, 0).getTime();
  expect(formatUntil(new Date(2026, 11, 24, 15, 0).getTime(), now)).toBe(
    '15:00'
  );
  expect(formatUntil(new Date(2026, 11, 28, 11, 0).getTime(), now)).toBe(
    'Monday 11:00'
  );
});
