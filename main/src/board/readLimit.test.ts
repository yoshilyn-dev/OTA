import { expect, it } from 'vitest';

import { readLimit } from './readLimit';

it('reads the 5-hour limit from what Claude Code reports', () => {
  const five_hour = { utilization: 0.4, resetsAt: 100, status: 'allowed' };
  const info = { status: 'allowed', rateLimitType: 'seven_day', resetsAt: 9 };
  const unifiedWindows = { five_hour, seven_day: five_hour };
  expect(readLimit({ ...info, unifiedWindows })).toEqual({
    used: 0.4,
    until: 100_000,
  });
  expect(readLimit({ ...info, utilization: 0.9 })).toBeNull();
  expect(
    readLimit({ ...info, rateLimitType: 'five_hour', utilization: 0.9 })
  ).toEqual({ used: 0.9, until: 9000 });
  expect(readLimit({ ...info, status: 'rejected' })).toEqual({
    used: 1,
    until: 9000,
  });
  expect(
    readLimit({
      ...info,
      status: 'rejected',
      rateLimitType: 'seven_day_opus',
    })
  ).toBeNull();
  expect(readLimit(null)).toBeNull();
});
