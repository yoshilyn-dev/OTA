import { expect, it } from 'vitest';

import { describeUsed } from './describeUsed';

it('says what a ticket has cost', () => {
  expect(describeUsed(1, 48_000)).toBe('1 agent run and 48k new tokens');
  expect(describeUsed(10, 640_000)).toBe('10 agent runs and 640k new tokens');
});
