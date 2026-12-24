import { expect, it } from 'vitest';

import { readUsage } from './readUsage';

const SOON = '2026-12-24T07:00:00.123456+00:00';
const MONDAY = '2026-12-28T03:00:00+00:00';
const read = (five_hour: unknown, seven_day: unknown = null) =>
  readUsage({ rate_limits: { five_hour, seven_day, other: null } });

it('reads the 5-hour limit from the usage', () => {
  const week = { utilization: 71, resets_at: MONDAY };
  expect(read({ utilization: 86, resets_at: SOON }, week)).toEqual({
    used: 0.86,
    until: Date.parse(SOON),
  });
});

it('takes the weekly limit once that is used up', () => {
  const week = { utilization: 100, resets_at: MONDAY };
  expect(read({ utilization: 12, resets_at: SOON }, week)).toEqual({
    used: 1,
    until: Date.parse(MONDAY),
  });
});

it('knows nothing when there is nothing to read', () => {
  expect(read({ utilization: 0, resets_at: null })).toBeNull();
  expect(read(undefined)).toBeNull();
  expect(readUsage({ rate_limits: null })).toBeNull();
  expect(readUsage(null)).toBeNull();
});
