import { expect, it } from 'vitest';

import { judgeLimit } from './judgeLimit';

const NOW = 1000;
const until = 5000;
const judge = (used: number, pastUntil = 0, pauseAt = 80) =>
  judgeLimit({ used, until }, pauseAt, pastUntil, NOW)?.state ?? null;

it('says how close you are to the level where work stops', () => {
  expect(judge(0.69)).toBeNull();
  expect(judge(0.7)).toBe('near');
  expect(judge(0.79)).toBe('near');
  expect(judge(0.8)).toBe('resting');
  expect(judge(0.99)).toBe('resting');
  expect(judge(1)).toBe('full');
});

it('goes on past your level when you said so, but not when all is used', () => {
  expect(judge(0.86, until)).toBe('past');
  expect(judge(0.75, until)).toBe('near');
  expect(judge(1, until)).toBe('full');
  expect(judge(0.86, NOW - 1)).toBe('resting');
});

it('leaves room for the last percent', () => {
  expect(judge(0.99, 0, 100)).toBe('near');
  expect(judge(1, 0, 100)).toBe('full');
});

it('counts for nothing once the limit has started over', () => {
  expect(judgeLimit({ used: 1, until: 999 }, 80, 0, NOW)).toBeNull();
  expect(judgeLimit(null, 80, 0, NOW)).toBeNull();
  expect(judgeLimit({ used: 0.864, until }, 80, 0, NOW)).toEqual({
    used: 86,
    until,
    state: 'resting',
  });
});
