import { expect, it } from 'vitest';

import { readSpans } from './readSpans';

const SOON = '2026-12-24T07:00:00.123456+00:00';
const MONDAY = '2026-12-28T03:00:00+00:00';

it('reads both limits', () => {
  const five_hour = { utilization: 31, resets_at: SOON };
  const seven_day = { utilization: 37.5, resets_at: MONDAY };
  expect(readSpans({ rate_limits: { five_hour, seven_day } })).toEqual({
    five: { used: 31, until: Date.parse(SOON) },
    week: { used: 37.5, until: Date.parse(MONDAY) },
  });
});

it('keeps one limit when the other is not there', () => {
  const five_hour = { utilization: 0, resets_at: null };
  const seven_day = { utilization: 37, resets_at: MONDAY };
  expect(readSpans({ rate_limits: { five_hour, seven_day } })).toEqual({
    five: null,
    week: { used: 37, until: Date.parse(MONDAY) },
  });
});

it('knows nothing when there is nothing to read', () => {
  const nothing = { five: null, week: null };
  expect(readSpans({ rate_limits: null })).toEqual(nothing);
  expect(readSpans(null)).toEqual(nothing);
});
