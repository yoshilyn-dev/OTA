import { expect, it } from 'vitest';

import { formatTokens } from './formatTokens';

it('is short, and as exact as you need', () => {
  expect(formatTokens(0)).toBe('0');
  expect(formatTokens(820)).toBe('820');
  expect(formatTokens(48_300)).toBe('48k');
  expect(formatTokens(750_000)).toBe('750k');
  expect(formatTokens(999_800)).toBe('1M');
  expect(formatTokens(1_250_000)).toBe('1.25M');
  expect(formatTokens(20_000_000)).toBe('20M');
});
