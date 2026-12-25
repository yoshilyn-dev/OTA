import { expect, it } from 'vitest';

import { describeDays } from './describeDays';

const NOW = new Date(2026, 11, 25, 12).getTime();
const days = [
  { day: '2026-12-23', tokens: 2_000_000, projects: {} },
  { day: '2026-12-24', tokens: 0, projects: {} },
  { day: '2026-12-25', tokens: 500_000, projects: {} },
];

it('says how much it was and when the most', () => {
  expect(describeDays(days, NOW)).toBe('2.5M tokens, busiest on 23 Dec');
});

it('says how much of it one project took', () => {
  const shop = { path: 'D:\\shop', name: 'shop', tokens: 750_000 };
  expect(describeDays(days, NOW, shop)).toBe('shop: 750k of 2.5M tokens');
});

it('says so when there is nothing', () => {
  expect(describeDays(days.slice(1, 2), NOW)).toBe('No tokens in these days.');
});
