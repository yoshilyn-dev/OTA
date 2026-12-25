import { expect, it } from 'vitest';

import { chooseStep } from './chooseStep';

it('takes a round step', () => {
  expect(chooseStep(15_326_073)).toBe(5_000_000);
  expect(chooseStep(5_300_000)).toBe(2_000_000);
  expect(chooseStep(1_000_000)).toBe(500_000);
  expect(chooseStep(9_900)).toBe(5000);
});

it('leaves one to four lines', () => {
  for (let most = 1; most < 1e9; most = Math.ceil(most * 1.1)) {
    const lines = Math.floor(most / chooseStep(most));
    expect(lines).toBeGreaterThanOrEqual(1);
    expect(lines).toBeLessThanOrEqual(4);
  }
});
